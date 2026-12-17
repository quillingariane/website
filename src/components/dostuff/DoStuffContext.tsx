"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Moon,
  Sun,
  Undo2,
  X,
} from "lucide-react";
import HomeButton from "@/components/homeButton";
import { UI_TEXT, UILang } from "@/lib/dostuff/i18n";
import {
  BankAnalysis,
  computeBankAnalysis,
  getBuildTeamConflict,
} from "@/lib/dostuff/logic";
import {
  loadBuilds,
  loadPrefs,
  loadProfile,
  putSingleBuild,
  removeSingleBuild,
  saveBuilds,
  savePrefs,
  saveProfile,
} from "@/lib/dostuff/storage";
import {
  BuildRecord,
  createEmptyProfile,
  ProfileV1,
  SlotItem,
} from "@/lib/dostuff/types";

export type HubTab = "teams" | "bank" | "builds" | "io";
export type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface UndoToast {
  message: string;
  restore: () => void;
}

interface DoStuffContextValue {
  hydrated: boolean;
  lang: UILang;
  setLang: (l: UILang) => void;
  itemLang: "fr" | "en";
  setItemLang: (l: "fr" | "en") => void;
  t: (typeof UI_TEXT)[UILang];
  darkMode: boolean;
  setDarkMode: (d: boolean) => void;

  activeTab: HubTab;
  setActiveTab: (tab: HubTab) => void;
  selectedTeamId: string | null;
  setSelectedTeamId: (id: string | null) => void;

  profile: ProfileV1;
  setProfile: React.Dispatch<React.SetStateAction<ProfileV1>>;
  replaceProfileRaw: (next: ProfileV1) => void;
  builds: BuildRecord[];
  buildById: Map<string, BuildRecord>;
  analysis: BankAnalysis;

  statusMsg: string | null;
  setStatusMsg: (m: string | null) => void;
  notify: (message: string, kind?: ToastKind) => void;
  showUndo: (message: string, restore: () => void) => void;

  dirty: boolean;
  markExported: () => ProfileV1;
  adjustBank: (item: SlotItem, delta: number) => void;
  upsertBuild: (build: BuildRecord) => Promise<void>;
  deleteBuild: (buildId: string) => Promise<void>;
  importBuildsList: (
    incoming: BuildRecord[],
    mode: "merge" | "replace-source" | "replace-all",
    source?: string
  ) => Promise<BuildRecord[]>;
  linkBuildToMember: (buildId: string, teamId: string, memberId: string) => boolean;
  unlinkBuildFromMember: (buildId: string, teamId: string, memberId: string) => void;
  toggleBuildMuted: (teamId: string, memberId: string, buildId: string) => void;
  getBuildOwners: (buildId: string) => {
    teamId: string;
    teamName: string;
    memberId: string;
    memberName: string;
  }[];
}

const DoStuffContext = createContext<DoStuffContextValue | null>(null);

const TOAST_STYLE: Record<ToastKind, string> = {
  success: "bg-emerald-600 text-white border-emerald-800",
  error: "bg-rose-600 text-white border-rose-800",
  info: "bg-sky-600 text-white border-sky-800",
};

const TOAST_ICON: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-white shrink-0 mt-0.5" />,
  error: <AlertCircle size={18} className="text-white shrink-0 mt-0.5" />,
  info: <Info size={18} className="text-white shrink-0 mt-0.5" />,
};

interface UndoToast {
  message: string;
  restore: () => void;
}

type TimerMap = Map<string, ReturnType<typeof setTimeout>>;

export function DoStuffProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [lang, setLang] = useState<UILang>("en");
  const [itemLang, setItemLang] = useState<"fr" | "en">("fr");
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTabState] = useState<HubTab>("teams");
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileV1>(createEmptyProfile);
  const [builds, setBuilds] = useState<BuildRecord[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimers = useRef<TimerMap>(new Map());
  const [undo, setUndo] = useState<UndoToast | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const prefs = loadPrefs();
    setLang(prefs.lang);
    setItemLang(prefs.itemLang);
    setDarkMode(prefs.darkMode);

    const p = loadProfile();
    setProfile(p);
    setSelectedTeamId(p.teams[0]?.id ?? null);

    void loadBuilds().then((list) => {
      setBuilds(list);
      setHydrated(true);
    });

    const timersMap = toastTimers.current;
    return () => {
      timersMap.forEach((timer) => clearTimeout(timer));
      timersMap.clear();
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", darkMode);
    savePrefs({ lang, itemLang, darkMode });
  }, [lang, itemLang, darkMode, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveProfile(profile);
  }, [profile, hydrated]);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      const duration = kind === "error" ? 7000 : 4000;
      const timer = setTimeout(() => dismissToast(id), duration);
      toastTimers.current.set(id, timer);
    },
    [dismissToast]
  );

  // Backwards-compatible wrapper for existing pages calling setStatusMsg
  const setStatusMsg = useCallback(
    (m: string | null) => {
      if (m) notify(m, "info");
    },
    [notify]
  );

  const setActiveTab = useCallback(
    (tab: HubTab) => {
      setActiveTabState(tab);
      if (pathname !== "/dostuff") {
        router.push("/dostuff");
      }
    },
    [pathname, router]
  );

  const showUndo = useCallback((message: string, restore: () => void) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ message, restore });
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  }, []);

  const buildById = useMemo(
    () => new Map(builds.map((b) => [b.id, b])),
    [builds]
  );

  const analysis = useMemo(
    () => computeBankAnalysis(profile, builds),
    [profile, builds]
  );

  const dirty =
    hydrated &&
    profile.lastExportedAt !== null &&
    profile.exportedAt > (profile.lastExportedAt ?? "");

  const updateProfile = useCallback(
    (updater: (prev: ProfileV1) => ProfileV1) => {
      setProfile((prev) => ({
        ...updater(prev),
        exportedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const replaceProfileRaw = useCallback((next: ProfileV1) => {
    setProfile(next);
  }, []);

  const markExported = useCallback(() => {
    const now = new Date().toISOString();
    const stamped: ProfileV1 = {
      ...profile,
      exportedAt: now,
      lastExportedAt: now,
    };
    setProfile(stamped);
    return stamped;
  }, [profile]);

  const t = UI_TEXT[lang];

  const adjustBank = useCallback(
    (item: SlotItem, delta: number) => {
      const prevItems = profile.bank.items;
      const key = analysis.getBankKeyForItem(item);
      const cur = prevItems[key];
      const nextQty = Math.max(0, (cur?.qty ?? 0) + delta);

      updateProfile((p) => {
        const items = { ...p.bank.items };
        if (nextQty === 0) {
          delete items[key];
        } else {
          items[key] = {
            qty: nextQty,
            displayName: cur?.displayName ?? item.name,
            ankamaId: item.ankamaId ?? cur?.ankamaId,
            iconUrl: item.iconUrl ?? cur?.iconUrl,
          };
        }
        return { ...p, bank: { items } };
      });

      if (delta < 0) {
        showUndo(`${t.bank.updatedUndo} (${cur?.displayName ?? item.name})`, () =>
          updateProfile((p) => ({ ...p, bank: { items: prevItems } }))
        );
      }
    },
    [analysis, profile.bank.items, showUndo, t.bank.updatedUndo, updateProfile]
  );

  const upsertBuild = useCallback(async (build: BuildRecord) => {
    await putSingleBuild(build);
    setBuilds((prev) => {
      const idx = prev.findIndex((b) => b.id === build.id);
      if (idx === -1) return [build, ...prev];
      const next = [...prev];
      next[idx] = build;
      return next;
    });
  }, []);

  const deleteBuild = useCallback(
    async (buildId: string) => {
      const prevBuild = buildById.get(buildId);
      const prevProfile = profile;
      await removeSingleBuild(buildId);
      setBuilds((prev) => prev.filter((b) => b.id !== buildId));
      updateProfile((p) => ({
        ...p,
        teams: p.teams.map((team) => ({
          ...team,
          members: team.members.map((m) => ({
            ...m,
            buildIds: m.buildIds.filter((id) => id !== buildId),
            disabledBuildIds: m.disabledBuildIds.filter((id) => id !== buildId),
          })),
        })),
      }));
      if (prevBuild) {
        showUndo(`${t.build.deleted} (${prevBuild.title})`, () => {
          void putSingleBuild(prevBuild).then(() => {
            setBuilds((list) => [prevBuild, ...list]);
            setProfile(prevProfile);
          });
        });
      }
    },
    [buildById, profile, showUndo, t.build.deleted, updateProfile]
  );

  const importBuildsList = useCallback(
    async (
      incoming: BuildRecord[],
      mode: "merge" | "replace-source" | "replace-all",
      source?: string
    ) => {
      const next = await saveBuilds(incoming, mode, source);
      setBuilds(next);
      return next;
    },
    []
  );

  const linkBuildToMember = useCallback(
    (buildId: string, teamId: string, memberId: string): boolean => {
      const team = profile.teams.find((x) => x.id === teamId);
      const conflict = getBuildTeamConflict(buildId, teamId, profile, memberId);
      if (conflict && team) {
        notify(
          t.catalogue.teamConflict
            .replace("{member}", conflict.name)
            .replace("{team}", team.name),
          "error"
        );
        return false;
      }

      updateProfile((p) => ({
        ...p,
        teams: p.teams.map((tm) =>
          tm.id !== teamId
            ? tm
            : {
                ...tm,
                members: tm.members.map((m) =>
                  m.id !== memberId || m.buildIds.includes(buildId)
                    ? m
                    : { ...m, buildIds: [...m.buildIds, buildId] }
                ),
              }
        ),
      }));
      return true;
    },
    [profile, notify, t.catalogue.teamConflict, updateProfile]
  );

  const unlinkBuildFromMember = useCallback(
    (buildId: string, teamId: string, memberId: string) => {
      updateProfile((p) => ({
        ...p,
        teams: p.teams.map((team) =>
          team.id !== teamId
            ? team
            : {
                ...team,
                members: team.members.map((m) =>
                  m.id !== memberId
                    ? m
                    : {
                        ...m,
                        buildIds: m.buildIds.filter((id) => id !== buildId),
                        disabledBuildIds: m.disabledBuildIds.filter(
                          (id) => id !== buildId
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [updateProfile]
  );

  const toggleBuildMuted = useCallback(
    (teamId: string, memberId: string, buildId: string) => {
      updateProfile((p) => ({
        ...p,
        teams: p.teams.map((team) =>
          team.id !== teamId
            ? team
            : {
                ...team,
                members: team.members.map((m) => {
                  if (m.id !== memberId) return m;
                  const muted = m.disabledBuildIds.includes(buildId);
                  return {
                    ...m,
                    disabledBuildIds: muted
                      ? m.disabledBuildIds.filter((id) => id !== buildId)
                      : [...m.disabledBuildIds, buildId],
                  };
                }),
              }
        ),
      }));
    },
    [updateProfile]
  );

  const getBuildOwners = useCallback(
    (buildId: string) => {
      const owners: {
        teamId: string;
        teamName: string;
        memberId: string;
        memberName: string;
      }[] = [];
      for (const team of profile.teams) {
        for (const m of team.members) {
          if (m.buildIds.includes(buildId)) {
            owners.push({
              teamId: team.id,
              teamName: team.name,
              memberId: m.id,
              memberName: m.name,
            });
          }
        }
      }
      return owners;
    },
    [profile.teams]
  );

  const setProfileWrapped: React.Dispatch<React.SetStateAction<ProfileV1>> =
    useCallback((value) => {
      setProfile((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        return { ...next, exportedAt: new Date().toISOString() };
      });
    }, []);

  const value: DoStuffContextValue = {
    hydrated,
    lang,
    setLang,
    itemLang,
    setItemLang,
    t,
    darkMode,
    setDarkMode,
    activeTab,
    setActiveTab,
    selectedTeamId,
    setSelectedTeamId,
    profile,
    setProfile: setProfileWrapped,
    replaceProfileRaw,
    builds,
    buildById,
    analysis,
    statusMsg: null,
    setStatusMsg,
    notify,
    showUndo,
    dirty,
    markExported,
    adjustBank,
    upsertBuild,
    deleteBuild,
    importBuildsList,
    linkBuildToMember,
    unlinkBuildFromMember,
    toggleBuildMuted,
    getBuildOwners,
  };

  return (
    <DoStuffContext.Provider value={value}>
      <div className="min-h-screen font-sans bg-background text-foreground selection:bg-primary selection:text-white flex flex-col">
        <nav className="sticky top-0 z-50 w-full backdrop-blur-md border-b border-border bg-background/80">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
            <div className="font-bold text-xl flex items-center gap-2 text-primary shrink-0">
              <HomeButton />
              <button
                type="button"
                onClick={() => setActiveTab("teams")}
                className="hover:opacity-80 transition-opacity"
              >
                DoStuff
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 text-sm font-medium overflow-x-auto">
              {(
                [
                  ["teams", t.nav.teams],
                  ["bank", t.nav.bank],
                  ["builds", t.nav.catalogue],
                  ["io", dirty ? `${t.nav.io} •` : t.nav.io],
                ] as [HubTab, string][]
              ).map(([id, label]) => {
                const isSelected = pathname === "/dostuff" && activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "fr" : "en")}
                className="ml-1 px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted text-xs font-bold uppercase transition-colors"
                aria-label="Switch language"
              >
                {lang === "en" ? "EN" : "FR"}
              </button>

              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-full hover:bg-muted text-foreground transition-colors"
                aria-label="Toggle Theme"
              >
                {darkMode ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </nav>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
          {children}
        </main>

        <footer className="border-t border-border py-6 mt-8 text-center text-xs text-muted-foreground px-4">
          {t.footer}
        </footer>

        {/* Floating notification toasts */}
        {toasts.length > 0 && (
          <div
            aria-live="polite"
            className="fixed top-20 right-4 sm:right-6 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-[calc(100vw-3rem)] pointer-events-none"
          >
            {toasts.map((toast) => (
              <div
                key={toast.id}
                role={toast.kind === "error" ? "alert" : "status"}
                className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-xl border-2 shadow-2xl text-sm font-semibold ${TOAST_STYLE[toast.kind]}`}
              >
                {TOAST_ICON[toast.kind]}
                <span className="flex-1 min-w-0 leading-snug">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="text-white/80 hover:text-white shrink-0"
                  aria-label="Dismiss"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Undo toast */}
        {undo && (
          <div className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-card border border-border shadow-xl text-sm">
            <span>{undo.message}</span>
            <button
              type="button"
              onClick={() => {
                undo.restore();
                setUndo(null);
              }}
              className="text-primary font-semibold flex items-center gap-1"
            >
              <Undo2 size={14} /> {t.common.undo}
            </button>
          </div>
        )}
      </div>
    </DoStuffContext.Provider>
  );
}

export function useDoStuff() {
  const ctx = useContext(DoStuffContext);
  if (!ctx) {
    throw new Error("useDoStuff must be used inside <DoStuffProvider>");
  }
  return ctx;
}