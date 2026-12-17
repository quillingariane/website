"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Moon,
  Plus,
  Search,
  Trash2,
  Sun,
  Upload,
  Undo2,
  X,
} from "lucide-react";
import HomeButton from "@/components/homeButton";
import ItemAutocomplete from "@/components/dostuff/ItemAutocomplete";
import {
  BuildRecord,
  createEmptyProfile,
  getSlotMeta,
  getSlotName,
  normalizeItemName,
  ProfileV1,
  SLOT_DEFS,
  SlotItem,
  SlotKey,
  Team,
} from "@/lib/dostuff/types";
import {
  downloadJsonFile,
  isValidBuildsCatalog,
  isValidProfile,
  loadBuilds,
  loadProfile,
  saveBuilds,
  saveProfile,
} from "@/lib/dostuff/storage";

type Tab = "teams" | "bank" | "builds" | "io";

interface UndoToast {
  message: string;
  restore: () => void;
}

export default function DoStuffPage() {
  const [darkMode, setDarkMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<Tab>("teams");

  const [profile, setProfile] = useState<ProfileV1>(createEmptyProfile);
  const [builds, setBuilds] = useState<BuildRecord[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [buildSearch, setBuildSearch] = useState("");
  const [bankFilter, setBankFilter] = useState<"all" | "missing" | "unused">("all");
  const [importMode, setImportMode] = useState<"merge" | "replace-source" | "replace-all">(
    "replace-source"
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [undo, setUndo] = useState<UndoToast | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // New team / member form state
  const [newTeamName, setNewTeamName] = useState("");
  const [newMember, setNewMember] = useState({
    name: "",
    className: "Iop",
    minLvl: 60,
    maxLvl: 199,
    spec: "Terre",
  });

  // Quick manual build state
  const [manualTitle, setManualTitle] = useState("");
  const [manualClass, setManualClass] = useState("Iop");
  const [manualLevel, setManualLevel] = useState(110);
  const [manualSlots, setManualSlots] = useState<Partial<Record<SlotKey, SlotItem>>>({});

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const p = loadProfile();
    setProfile(p);
    setSelectedTeamId(p.teams[0]?.id ?? null);
    void loadBuilds().then((list) => {
      setBuilds(list);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveProfile(profile);
  }, [profile, hydrated]);

  const showUndo = (message: string, restore: () => void) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndo({ message, restore });
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };

  const copyName = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  // Compute all item usage across teams based on pinned builds + slotOverrides
  const usageMap = useMemo(() => {
    const counts = new Map<string, { name: string; count: number; iconUrl?: string }>();
    const buildById = new Map(builds.map((b) => [b.id, b]));

    for (const team of profile.teams) {
      for (const m of team.members) {
        const matchingPins = Object.entries(profile.pins).filter(([k]) =>
          k.startsWith(`${team.id}:${m.id}:`)
        );
        for (const [key, buildId] of matchingPins) {
          const build = buildById.get(buildId);
          if (!build) continue;
          const overrides = profile.slotOverrides[key] ?? {};
          for (const { key: slotKey } of SLOT_DEFS) {
            const meta = overrides[slotKey] ?? getSlotMeta(build.slots[slotKey]);
            if (!meta?.name) continue;
            const norm = normalizeItemName(meta.name);
            const cur = counts.get(norm) ?? {
              name: meta.name,
              count: 0,
              iconUrl: meta.iconUrl,
            };
            cur.count += 1;
            if (!cur.iconUrl && meta.iconUrl) cur.iconUrl = meta.iconUrl;
            counts.set(norm, cur);
          }
        }
      }
    }
    return counts;
  }, [profile.teams, profile.pins, profile.slotOverrides, builds]);

  const bankRows = useMemo(() => {
    const allKeys = new Set<string>([
      ...Object.keys(profile.bank.items),
      ...Array.from(usageMap.keys()),
    ]);
    return Array.from(allKeys)
      .map((norm) => {
        const owned = profile.bank.items[norm];
        const used = usageMap.get(norm);
        const qty = owned?.qty ?? 0;
        const need = used?.count ?? 0;
        return {
          norm,
          name: used?.name ?? norm,
          iconUrl: owned?.iconUrl ?? used?.iconUrl,
          qty,
          need,
          state: need > qty ? "missing" : need === 0 && qty > 0 ? "unused" : "ok",
        };
      })
      .filter((row) => (bankFilter === "all" ? true : row.state === bankFilter))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [profile.bank.items, usageMap, bankFilter]);

  const filteredBuilds = useMemo(() => {
    const q = buildSearch.trim().toLowerCase();
    if (!q) return builds.slice(0, 60);
    return builds
      .filter((b) => {
        const haystack = [
          b.title,
          b.className,
          b.mode,
          String(b.level),
          ...(b.elements ?? []),
          ...Object.values(b.slots).map((s) => getSlotName(s)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 60);
  }, [builds, buildSearch]);

  const selectedTeam: Team | undefined = profile.teams.find((t) => t.id === selectedTeamId);
  const dirty =
    hydrated &&
    profile.lastExportedAt !== null &&
    profile.exportedAt > (profile.lastExportedAt ?? "");

  // --- Handlers ---
  const addTeam = () => {
    const name = newTeamName.trim();
    if (!name) return;
    const team: Team = { id: crypto.randomUUID(), name, members: [] };
    setProfile((p) => ({ ...p, teams: [...p.teams, team] }));
    setSelectedTeamId(team.id);
    setNewTeamName("");
  };

  const deleteTeam = (teamId: string) => {
    const prev = profile;
    const target = prev.teams.find((t) => t.id === teamId);
    if (!target) return;
    setProfile((p) => ({
      ...p,
      teams: p.teams.filter((t) => t.id !== teamId),
    }));
    if (selectedTeamId === teamId) setSelectedTeamId(null);
    showUndo(`Équipe « ${target.name} » supprimée (items gardés en banque)`, () =>
      setProfile(prev)
    );
  };

  const addMember = () => {
    if (!selectedTeam || !newMember.name.trim()) return;
    setProfile((p) => ({
      ...p,
      teams: p.teams.map((t) =>
        t.id === selectedTeam.id
          ? {
              ...t,
              members: [
                ...t.members,
                { id: crypto.randomUUID(), ...newMember, name: newMember.name.trim() },
              ],
            }
          : t
      ),
    }));
    setNewMember((m) => ({ ...m, name: "" }));
  };

  const adjustBank = (norm: string, delta: number, iconUrl?: string) => {
    const prev = profile.bank.items;
    const cur = prev[norm]?.qty ?? 0;
    const nextQty = Math.max(0, cur + delta);
    setProfile((p) => {
      const items = { ...p.bank.items };
      if (nextQty === 0) delete items[norm];
      else items[norm] = { qty: nextQty, iconUrl: iconUrl ?? items[norm]?.iconUrl };
      return { ...p, bank: { items } };
    });
    if (delta < 0) {
      showUndo(`Banque mise à jour (${norm})`, () =>
        setProfile((p) => ({ ...p, bank: { items: prev } }))
      );
    }
  };

  const handleExportProfile = () => {
    const stamped: ProfileV1 = {
      ...profile,
      exportedAt: new Date().toISOString(),
      lastExportedAt: new Date().toISOString(),
    };
    setProfile(stamped);
    const date = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`dofstuff-profile-${date}.json`, stamped);
    setStatusMsg("Profil exporté.");
  };

  const handleImportProfile = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!isValidProfile(data)) {
        setStatusMsg("Fichier invalide : dofstuff-profile v1 attendu.");
        return;
      }
      const prev = profile;
      setProfile(data);
      setSelectedTeamId(data.teams[0]?.id ?? null);
      setStatusMsg(`Profil importé (${data.teams.length} équipe(s)).`);
      showUndo("Profil importé", () => setProfile(prev));
    } catch {
      setStatusMsg("Impossible de lire le JSON du profil.");
    }
  };

  const handleImportBuilds = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!isValidBuildsCatalog(data)) {
        setStatusMsg("Fichier invalide : dofstuff-builds v1 attendu.");
        return;
      }
      const next = await saveBuilds(data.builds, importMode, data.source);
      setBuilds(next);
      setStatusMsg(
        `Catalogue importé (${data.builds.length} builds, total en base : ${next.length}).`
      );
    } catch {
      setStatusMsg("Impossible de lire le JSON des builds.");
    }
  };

  const saveManualBuild = async () => {
    if (!manualTitle.trim() || Object.keys(manualSlots).length === 0) {
      setStatusMsg("Ajoutez un titre et au moins un item.");
      return;
    }
    const record: BuildRecord = {
      id: `manual:${Date.now()}`,
      source: "manual",
      title: manualTitle.trim(),
      mode: "PvM",
      level: manualLevel,
      className: manualClass,
      slots: manualSlots,
    };
    const next = await saveBuilds([record], "merge");
    setBuilds(next);
    setManualTitle("");
    setManualSlots({});
    setStatusMsg(`Build « ${record.title} » enregistré.`);
  };

  return (
    <div className="min-h-screen font-sans bg-background selection:bg-primary selection:text-white">
      {/* --- Navigation (matches PortfolioView) --- */}
      <nav className="sticky top-0 z-50 w-full backdrop-blur-md border-b border-border bg-background/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="font-bold text-xl flex items-center gap-2 text-primary">
            <HomeButton />
            <span>DoStuff</span>
          </div>

          <div className="flex items-center gap-2 md:gap-4 text-sm font-medium">
            {(
              [
                ["teams", "Équipes"],
                ["bank", "Banque"],
                ["builds", "Catalogue"],
                ["io", dirty ? "Import / Export •" : "Import / Export"],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  tab === id
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-foreground"
                }`}
              >
                {label}
              </button>
            ))}

            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-full hover:bg-muted text-foreground transition-colors"
              aria-label="Toggle Theme"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-10 space-y-6">
        {statusMsg && (
          <div className="flex items-center justify-between px-4 py-2.5 rounded-xl border border-border bg-card text-sm">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg(null)} className="text-muted-foreground hover:text-foreground">
              <X size={16} />
            </button>
          </div>
        )}

        {/* --- TEAMS TAB --- */}
        {tab === "teams" && (
          <div className="grid md:grid-cols-3 gap-6">
            <aside className="p-5 rounded-2xl border border-border bg-card space-y-4 h-fit">
              <h2 className="font-bold text-lg">Équipes</h2>
              <div className="flex gap-2">
                <input
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Nom de l'équipe..."
                  className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
                <button
                  onClick={addTeam}
                  className="px-3 py-2 rounded-xl bg-primary text-primary-foreground hover:opacity-90"
                >
                  <Plus size={18} />
                </button>
              </div>
              <div className="space-y-2">
                {profile.teams.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aucune équipe. Créez-en une ou importez un profil JSON.
                  </p>
                ) : (
                  profile.teams.map((t) => (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                        selectedTeamId === t.id
                          ? "border-primary bg-muted"
                          : "border-border hover:bg-muted/50"
                      }`}
                      onClick={() => setSelectedTeamId(t.id)}
                    >
                      <span className="font-medium text-sm truncate">
                        {t.name} ({t.members.length})
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTeam(t.id);
                        }}
                        className="text-muted-foreground hover:text-primary"
                        aria-label="Supprimer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </aside>

            <section className="md:col-span-2 p-5 rounded-2xl border border-border bg-card space-y-5">
              {!selectedTeam ? (
                <p className="text-sm text-muted-foreground">
                  Sélectionnez ou créez une équipe pour gérer vos personnages.
                </p>
              ) : (
                <>
                  <h2 className="font-bold text-xl">{selectedTeam.name}</h2>
                  <div className="grid sm:grid-cols-5 gap-2">
                    <input
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      placeholder="Pseudo"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                    />
                    <input
                      value={newMember.className}
                      onChange={(e) => setNewMember({ ...newMember, className: e.target.value })}
                      placeholder="Classe"
                      className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                    />
                    <input
                      value={newMember.spec}
                      onChange={(e) => setNewMember({ ...newMember, spec: e.target.value })}
                      placeholder="Voie (Feu...)"
                      className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                    />
                    <button
                      onClick={addMember}
                      className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
                    >
                      Ajouter
                    </button>
                  </div>

                  <div className="space-y-2">
                    {selectedTeam.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-border bg-background"
                      >
                        <div>
                          <div className="font-medium text-sm">{m.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {m.className} · {m.spec} · Niv. {m.minLvl}–{m.maxLvl}
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              teams: p.teams.map((t) =>
                                t.id === selectedTeam.id
                                  ? { ...t, members: t.members.filter((x) => x.id !== m.id) }
                                  : t
                              ),
                            }))
                          }
                          className="text-muted-foreground hover:text-primary"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* --- BANK TAB --- */}
        {tab === "bank" && (
          <section className="p-5 rounded-2xl border border-border bg-card space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="font-bold text-xl">Banque</h2>
              <div className="flex gap-2 text-sm">
                {(["all", "missing", "unused"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setBankFilter(f)}
                    className={`px-3 py-1.5 rounded-lg border transition-colors ${
                      bankFilter === f
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {f === "all" ? "Tout" : f === "missing" ? "Manquants" : "Inutilisés"}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-w-md">
              <ItemAutocomplete
                includeMounts
                placeholder="Ajouter un item possédé en banque..."
                onSelect={(item) =>
                  adjustBank(normalizeItemName(item.name), 1, item.iconUrl)
                }
              />
            </div>

            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {bankRows.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground text-center">
                  Aucun item dans cette vue.
                </div>
              ) : (
                bankRows.map((row) => (
                  <div
                    key={row.norm}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 bg-background text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {row.iconUrl && (
                        <img src={row.iconUrl} alt="" className="w-7 h-7 object-contain" />
                      )}
                      <span className="truncate font-medium">{row.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {row.need} utilisé(s)
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => copyName(row.name, row.norm)}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                        title="Copier le nom exact pour l'HDV"
                      >
                        {copiedKey === row.norm ? <Check size={15} /> : <Copy size={15} />}
                      </button>
                      <button
                        onClick={() => adjustBank(row.norm, -1)}
                        className="px-2 py-0.5 rounded-lg border border-border hover:bg-muted"
                      >
                        −
                      </button>
                      <span className="w-6 text-center font-semibold">{row.qty}</span>
                      <button
                        onClick={() => adjustBank(row.norm, 1, row.iconUrl)}
                        className="px-2 py-0.5 rounded-lg border border-border hover:bg-muted"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* --- BUILDS TAB --- */}
        {tab === "builds" && (
          <div className="space-y-6">
            <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
              <h2 className="font-bold text-lg">Créer un build rapide (DofusDude FR)</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Titre du build"
                  className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
                <input
                  value={manualClass}
                  onChange={(e) => setManualClass(e.target.value)}
                  placeholder="Classe"
                  className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
                <input
                  type="number"
                  value={manualLevel}
                  onChange={(e) => setManualLevel(Number(e.target.value))}
                  min={1}
                  max={200}
                  className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SLOT_DEFS.slice(0, 8).map((slot) => (
                  <div key={slot.key} className="space-y-1">
                    <label className="text-xs text-muted-foreground">{slot.label}</label>
                    <ItemAutocomplete
                      includeMounts={slot.kind === "mountOrPet"}
                      placeholder={manualSlots[slot.key]?.name ?? slot.label}
                      onSelect={(item) =>
                        setManualSlots((s) => ({ ...s, [slot.key]: item }))
                      }
                    />
                  </div>
                ))}
              </div>

              <button
                onClick={() => void saveManualBuild()}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
              >
                Enregistrer le build
              </button>
            </section>

            <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-bold text-lg">Catalogue ({builds.length})</h2>
                <div className="relative w-full sm:w-72">
                  <Search
                    size={16}
                    className="absolute left-3 top-2.5 text-muted-foreground"
                  />
                  <input
                    value={buildSearch}
                    onChange={(e) => setBuildSearch(e.target.value)}
                    placeholder="Filtrer (classe, niveau, item)..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-sm"
                  />
                </div>
              </div>

              {filteredBuilds.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucun build trouvé. Importez un fichier{" "}
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                    dofstuff-builds
                  </code>{" "}
                  dans l&apos;onglet Import / Export.
                </p>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredBuilds.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl border border-border bg-background space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm">
                            {b.title || `${b.className} Niv. ${b.level}`}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {b.source} · {b.mode} · Niv. {b.level}
                          </div>
                        </div>
                        {b.sourceUrl && (
                          <a
                            href={b.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-muted-foreground hover:text-primary"
                          >
                            <ExternalLink size={15} />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground line-clamp-3">
                        {Object.values(b.slots)
                          .map((s) => getSlotName(s))
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* --- IMPORT / EXPORT TAB --- */}
        {tab === "io" && (
          <div className="grid md:grid-cols-2 gap-6">
            <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
              <h2 className="font-bold text-lg">Profil (Équipes + Banque)</h2>
              <p className="text-sm text-muted-foreground">
                Sauvegarde locale dans votre navigateur. Exportez régulièrement votre
                profil en JSON pour garder une sauvegarde.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleExportProfile}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium flex items-center gap-2 hover:opacity-90"
                >
                  <Download size={16} /> Exporter le profil
                </button>
                <label className="px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium flex items-center gap-2 cursor-pointer">
                  <Upload size={16} /> Importer un profil
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportProfile(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </section>

            <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
              <h2 className="font-bold text-lg">Catalogue de builds</h2>
              <p className="text-sm text-muted-foreground">
                Stocké dans IndexedDB. Importer un nouveau catalogue ne modifie jamais
                votre banque ni vos équipes.
              </p>
              <select
                value={importMode}
                onChange={(e) =>
                  setImportMode(
                    e.target.value as "merge" | "replace-source" | "replace-all"
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
              >
                <option value="replace-source">Remplacer la même source uniquement</option>
                <option value="merge">Fusionner avec l&apos;existant</option>
                <option value="replace-all">Tout remplacer</option>
              </select>
              <label className="inline-flex px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium items-center gap-2 cursor-pointer">
                <Upload size={16} /> Importer dofstuff-builds JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportBuilds(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-border py-8 mt-12 text-center text-xs text-muted-foreground">
        Les noms et visuels d&apos;items Dofus appartiennent à Ankama. Recherche via
        l&apos;API communautaire DofusDude.
      </footer>

      {undo && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-card border border-border shadow-lg text-sm">
          <span>{undo.message}</span>
          <button
            onClick={() => {
              undo.restore();
              setUndo(null);
            }}
            className="text-primary font-semibold flex items-center gap-1"
          >
            <Undo2 size={14} /> Annuler
          </button>
        </div>
      )}
    </div>
  );
}