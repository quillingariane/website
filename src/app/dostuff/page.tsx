"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  X,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CLASS_BY_ID,
  ClassId,
  DOFUS_CLASSES,
  DOFUS_ELEMENTS,
  ElementKey,
  LEVEL_BRACKETS,
} from "@/lib/dostuff/constants";
import {
  countItemsInBuild,
  getBankStatusClasses,
  getBuildSlotCounts,
  getBuildTeamConflict,
  getCountedBuildsForMember,
  getItemStatusBucket,
  getNextBuildsForMember,
  getNextTeamMilestone,
  ItemBankStatus,
} from "@/lib/dostuff/logic";
import {
  downloadJsonFile,
  isValidBuildsCatalog,
  isValidProfile,
} from "@/lib/dostuff/storage";
import {
  BuildsCatalogV1,
  getSlotName,
  migrateProfile,
  Team,
  TeamMember,
} from "@/lib/dostuff/types";
import {
  ClassBadge,
  ElementBadge,
  ElementMultiSelect,
} from "@/components/dostuff/Badges";
import BuildForm from "@/components/dostuff/BuildForm";
import { useDoStuff } from "@/components/dostuff/DoStuffContext";
import ItemAutocomplete from "@/components/dostuff/ItemAutocomplete";

export default function DoStuffPage() {
  const {
    hydrated,
    lang,
    itemLang,
    setItemLang,
    t,
    activeTab,
    profile,
    setProfile,
    replaceProfileRaw,
    notify,
    builds,
    buildById,
    analysis,
    selectedTeamId,
    setSelectedTeamId,
    setStatusMsg,
    showUndo,
    dirty,
    markExported,
    adjustBank,
    importBuildsList,
    linkBuildToMember,
    getBuildOwners,
  } = useDoStuff();

  // Team creation state
  const [newTeamName, setNewTeamName] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberClass, setNewMemberClass] = useState<ClassId>("iop");
  const [newMemberElements, setNewMemberElements] = useState<ElementKey[]>([]);

  // Inline member edit state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberDraft, setEditMemberDraft] = useState<{
    name: string;
    classId: ClassId;
    elements: ElementKey[];
  }>({ name: "", classId: "iop", elements: [] });

  // Bank / Catalogue filters
  const [bankFilter, setBankFilter] = useState<"all" | ItemBankStatus>("all");
  const [buildSearch, setBuildSearch] = useState("");
  const [buildElementFilter, setBuildElementFilter] = useState<ElementKey | "all">("all");
  const [buildClassFilter, setBuildClassFilter] = useState<ClassId | "all">("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace-source" | "replace-all">(
    "replace-source"
  );
  const [exportManualOnly, setExportManualOnly] = useState(false);

  const selectedTeam: Team | undefined = profile.teams.find(
    (team) => team.id === selectedTeamId
  );

  const teamMilestone = useMemo(() => {
    if (!selectedTeam) return { level: null, memberCount: 0 };
    return getNextTeamMilestone(selectedTeam, buildById);
  }, [selectedTeam, buildById]);

  const copyName = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  // --- Bank Rows (4-state color model) ---
  const bankRows = useMemo(() => {
    const allKeys = new Set<string>([
      ...Object.keys(profile.bank.items),
      ...Array.from(analysis.usageMap.keys()),
    ]);
    return Array.from(allKeys)
      .map((norm) => {
        const owned = profile.bank.items[norm];
        const usage = analysis.usageMap.get(norm);
        const qty = owned?.qty ?? 0;
        const need = usage?.total ?? 0;
        const state = getItemStatusBucket(qty, need);
        return {
          norm,
          displayName: owned?.displayName ?? usage?.displayName ?? norm,
          ankamaId: owned?.ankamaId ?? usage?.ankamaId,
          iconUrl: owned?.iconUrl ?? usage?.iconUrl,
          qty,
          need,
          free: Math.max(0, qty - need),
          owners: usage?.owners ?? [],
          state,
        };
      })
      .filter((r) => (bankFilter === "all" ? r.qty > 0 || r.need > 0 : r.state === bankFilter))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, lang));
  }, [profile.bank.items, analysis.usageMap, bankFilter, lang]);

  // --- Filtered Catalogue Builds ---
  const filteredBuilds = useMemo(() => {
    const q = buildSearch.trim().toLowerCase();
    return builds
      .filter((b) => {
        if (buildClassFilter !== "all" && b.classId !== buildClassFilter) return false;
        if (buildElementFilter !== "all") {
          if (buildElementFilter === "multi") {
            if (!b.elements.includes("multi") && b.elements.length < 2) return false;
          } else if (!b.elements.includes(buildElementFilter)) {
            return false;
          }
        }
        if (!q) return true;
        const hay = [
          b.title,
          b.className,
          CLASS_BY_ID[b.classId]?.fr,
          CLASS_BY_ID[b.classId]?.en,
          b.mode,
          String(b.level),
          ...b.elements,
          ...Object.values(b.slots).map((s) => getSlotName(s)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 80);
  }, [builds, buildSearch, buildClassFilter, buildElementFilter]);

  // --- Team Actions ---
  const addTeam = () => {
    const name = newTeamName.trim();
    if (!name) return;
    const team: Team = {
      id: crypto.randomUUID(),
      name,
      currentLevel: 110,
      members: [],
    };
    setProfile((p) => ({ ...p, teams: [...p.teams, team] }));
    setSelectedTeamId(team.id);
    setNewTeamName("");
  };

  const deleteTeam = (teamId: string) => {
    const prev = profile;
    const target = prev.teams.find((x) => x.id === teamId);
    if (!target) return;
    setProfile((p) => ({
      ...p,
      settings: {
        ...p.settings,
        bankScope: p.settings.bankScope === teamId ? "all" : p.settings.bankScope,
      },
      teams: p.teams.filter((x) => x.id !== teamId),
    }));
    if (selectedTeamId === teamId) {
      const fallback = prev.teams.find((x) => x.id !== teamId)?.id ?? null;
      setSelectedTeamId(fallback);
    }
    showUndo(`${t.teams.teamDeleted} (${target.name})`, () => setProfile(prev));
  };

  const addMember = () => {
    if (!selectedTeam || !newMemberName.trim()) return;
    setProfile((p) => ({
      ...p,
      teams: p.teams.map((team) =>
        team.id !== selectedTeam.id
          ? team
          : {
              ...team,
              members: [
                ...team.members,
                {
                  id: crypto.randomUUID(),
                  name: newMemberName.trim(),
                  classId: newMemberClass,
                  elements: newMemberElements,
                  buildIds: [],
                  disabledBuildIds: [],
                },
              ],
            }
      ),
    }));
    setNewMemberName("");
    setNewMemberClass("iop");
    setNewMemberElements([]);
  };

  const startEditMember = (m: TeamMember) => {
    setEditingMemberId(m.id);
    setEditMemberDraft({
      name: m.name,
      classId: m.classId,
      elements: [...m.elements],
    });
  };

  const saveEditMember = (teamId: string, memberId: string) => {
    if (!editMemberDraft.name.trim()) {
      setStatusMsg(t.common.titleRequired);
      return;
    }
    setProfile((p) => ({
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
                      name: editMemberDraft.name.trim(),
                      classId: editMemberDraft.classId,
                      elements: editMemberDraft.elements,
                    }
              ),
            }
      ),
    }));
    setEditingMemberId(null);
    setStatusMsg(t.common.saved);
  };

  const setTeamLevel = (teamId: string, level: number) => {
    const clamped = Math.min(200, Math.max(1, level));
    setProfile((p) => ({
      ...p,
      teams: p.teams.map((team) =>
        team.id === teamId ? { ...team, currentLevel: clamped } : team
      ),
    }));
  };

  const removeMember = (teamId: string, memberId: string) => {
    const prev = profile;
    setProfile((p) => ({
      ...p,
      teams: p.teams.map((team) =>
        team.id !== teamId
          ? team
          : { ...team, members: team.members.filter((m) => m.id !== memberId) }
      ),
    }));
    showUndo(t.teams.memberDeleted, () => setProfile(prev));
  };

  // --- Import / Export ---
  const handleExportProfile = () => {
    const stamped = markExported();
    const date = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`dofstuff-profile-${date}.json`, stamped);
    notify(t.io.exported, "success");
  };

  const handleImportProfile = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!isValidProfile(data)) {
        notify(t.io.invalidProfile, "error");
        return;
      }
      const prev = profile;
      const migrated = migrateProfile(data);
      replaceProfileRaw(migrated);
      setSelectedTeamId(migrated.teams[0]?.id ?? null);
      notify(`${t.io.profileImported} (${migrated.teams.length})`, "success");
      showUndo(t.io.profileImported, () => replaceProfileRaw(prev));
    } catch {
      notify(t.io.readError, "error");
    }
  };

  const handleExportBuilds = () => {
    const subset = exportManualOnly
      ? builds.filter((b) => b.source === "manual")
      : builds;
    if (subset.length === 0) {
      notify(t.io.noBuildsToExport, "error");
      return;
    }
    const payload: BuildsCatalogV1 = {
      kind: "dofstuff-builds",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      source: exportManualOnly ? "manual" : "mixed",
      builds: subset,
    };
    const date = new Date().toISOString().slice(0, 10);
    const suffix = exportManualOnly ? "manual-" : "";
    downloadJsonFile(`dofstuff-builds-${suffix}${date}.json`, payload);
    notify(
      t.io.buildsExported.replace("{count}", String(subset.length)),
      "success"
    );
  };

  const handleImportBuilds = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!isValidBuildsCatalog(data)) {
        notify(t.io.invalidBuilds, "error");
        return;
      }
      const next = await importBuildsList(data.builds, importMode, data.source);
      notify(
        `${t.io.buildsImported} (${data.builds.length} / total: ${next.length})`,
        "success"
      );
    } catch {
      notify(t.io.readError, "error");
    }
  };

  const handleClearBuilds = async () => {
    const prev = builds;
    await importBuildsList([], "replace-all");
    notify(t.io.buildsCleared, "info");
    if (prev.length > 0) {
      showUndo(t.io.buildsCleared, () => void importBuildsList(prev, "merge"));
    }
  };

  if (!hydrated) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <>
      {/* ==================== TEAMS TAB ==================== */}
      {activeTab === "teams" && (
        <div className="grid md:grid-cols-3 gap-6">
          <aside className="p-5 rounded-2xl border border-border bg-card space-y-4 h-fit">
            <h2 className="font-bold text-lg">{t.teams.heading}</h2>
            <div className="flex gap-2">
              <input
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTeam()}
                placeholder={t.teams.newTeamPlaceholder}
                className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
              />
              <button
                type="button"
                onClick={addTeam}
                className="px-3 py-2 rounded-xl bg-primary text-primary-foreground hover:opacity-90"
                aria-label={t.common.add}
              >
                <Plus size={18} />
              </button>
            </div>

            <div className="space-y-2">
              {profile.teams.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.teams.emptyTeams}</p>
              ) : (
                profile.teams.map((team) => (
                  <div
                    key={team.id}
                    onClick={() => setSelectedTeamId(team.id)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                      selectedTeamId === team.id
                        ? "border-primary bg-muted"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{team.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {t.common.level} {team.currentLevel} · {team.members.length}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteTeam(team.id);
                      }}
                      className="text-muted-foreground hover:text-primary shrink-0"
                      aria-label={t.common.delete}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>

          <section className="md:col-span-2 p-5 rounded-2xl border border-border bg-card space-y-6">
            {!selectedTeam ? (
              <p className="text-sm text-muted-foreground">{t.teams.selectTeam}</p>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-bold text-xl">{selectedTeam.name}</h2>
                  {teamMilestone.level !== null ? (
                    <button
                      type="button"
                      onClick={() => setTeamLevel(selectedTeam.id, teamMilestone.level!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition-colors"
                    >
                      {t.teams.nextBuild}: {t.common.level} {teamMilestone.level} (
                      {teamMilestone.memberCount}) <ArrowRight size={13} />
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {t.teams.noNextBuild}
                    </span>
                  )}
                </div>

                {/* Team level slider */}
                <div className="p-4 rounded-xl border border-border bg-background space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{t.teams.teamLevel}</span>
                    <span className="font-bold text-primary text-base">
                      {t.common.level} {selectedTeam.currentLevel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={200}
                    value={selectedTeam.currentLevel}
                    onChange={(e) => setTeamLevel(selectedTeam.id, Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {LEVEL_BRACKETS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setTeamLevel(selectedTeam.id, lvl)}
                        className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                          selectedTeam.currentLevel === lvl
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:bg-muted text-muted-foreground"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add character form */}
                <div className="p-4 rounded-xl border border-border bg-background space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t.teams.addChar}
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <input
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addMember()}
                      placeholder={t.teams.charNamePlaceholder}
                      className="px-3 py-2 rounded-xl border border-border bg-card text-sm"
                    />
                    <select
                      value={newMemberClass}
                      onChange={(e) => setNewMemberClass(e.target.value as ClassId)}
                      className="px-3 py-2 rounded-xl border border-border bg-card text-sm"
                    >
                      {DOFUS_CLASSES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === "fr" ? c.fr : c.en}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addMember}
                      className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
                    >
                      {t.common.add}
                    </button>
                  </div>
                  <ElementMultiSelect
                    value={newMemberElements}
                    onChange={setNewMemberElements}
                    lang={lang}
                  />
                </div>

                {/* Character cards */}
                <div className="space-y-3">
                  {selectedTeam.members.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t.teams.noMembers}</p>
                  ) : (
                    selectedTeam.members.map((m) => {
                      const isEditing = editingMemberId === m.id;
                      const countedBuilds = getCountedBuildsForMember(
                        m,
                        buildById,
                        selectedTeam.currentLevel
                      );
                      const next = getNextBuildsForMember(
                        m,
                        buildById,
                        selectedTeam.currentLevel
                      );

                      return (
                        <div
                          key={m.id}
                          className="p-4 rounded-xl border border-border bg-background space-y-3"
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              <div className="grid sm:grid-cols-2 gap-2.5">
                                <input
                                  value={editMemberDraft.name}
                                  onChange={(e) =>
                                    setEditMemberDraft((d) => ({
                                      ...d,
                                      name: e.target.value,
                                    }))
                                  }
                                  className="px-3 py-2 rounded-xl border border-border bg-card text-sm"
                                />
                                <select
                                  value={editMemberDraft.classId}
                                  onChange={(e) =>
                                    setEditMemberDraft((d) => ({
                                      ...d,
                                      classId: e.target.value as ClassId,
                                    }))
                                  }
                                  className="px-3 py-2 rounded-xl border border-border bg-card text-sm"
                                >
                                  {DOFUS_CLASSES.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {lang === "fr" ? c.fr : c.en}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <ElementMultiSelect
                                value={editMemberDraft.elements}
                                onChange={(els) =>
                                  setEditMemberDraft((d) => ({ ...d, elements: els }))
                                }
                                lang={lang}
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => saveEditMember(selectedTeam.id, m.id)}
                                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90"
                                >
                                  {t.common.save}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMemberId(null)}
                                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-xs"
                                >
                                  {t.common.cancel}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/dostuff/team/${selectedTeam.id}/character/${m.id}`}
                                  className="font-bold text-base hover:text-primary transition-colors"
                                >
                                  {m.name}
                                </Link>
                                <ClassBadge classId={m.classId} lang={lang} />
                                {m.elements.map((el) => (
                                  <ElementBadge key={el} element={el} lang={lang} />
                                ))}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startEditMember(m)}
                                  className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground"
                                  title={t.teams.editChar}
                                  aria-label={t.teams.editChar}
                                >
                                  <Pencil size={14} />
                                </button>
                                <Link
                                  href={`/dostuff/team/${selectedTeam.id}/character/${m.id}`}
                                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-xs font-medium inline-flex items-center gap-1"
                                >
                                  {t.teams.openChar} ({m.buildIds.length})
                                  <ArrowRight size={13} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => removeMember(selectedTeam.id, m.id)}
                                  className="p-1.5 text-muted-foreground hover:text-primary"
                                  aria-label={t.common.delete}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5 text-xs">
                            <div className="text-muted-foreground font-medium">
                              {t.teams.countedAtLvl} {selectedTeam.currentLevel}:
                            </div>
                            {countedBuilds.length === 0 ? (
                              <div className="text-muted-foreground italic">
                                {t.teams.noCountedBuild}
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {countedBuilds.map((b) => {
                                  const items = Array.from(countItemsInBuild(b).values());
                                  const missing = items.filter(({ item }) => {
                                    const owned = analysis.getBankEntry(item)?.qty ?? 0;
                                    const used =
                                      analysis.usageMap.get(
                                        analysis.getBankKeyForItem(item)
                                      )?.total ?? 0;
                                    return owned < used;
                                  }).length;
                                  return (
                                    <Link
                                      key={b.id}
                                      href={`/dostuff/build/${encodeURIComponent(b.id)}`}
                                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:border-primary transition-colors"
                                    >
                                      <span className="font-semibold">{b.title}</span>
                                      <span className="text-muted-foreground">
                                        {t.common.level} {b.level}
                                      </span>
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-semibold ${
                                          missing === 0
                                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                            : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                        }`}
                                      >
                                        {missing === 0
                                          ? "OK"
                                          : `${missing} ${t.character.missingCount}`}
                                      </span>
                                    </Link>
                                  );
                                })}
                              </div>
                            )}

                            {next.level !== null && (
                              <div className="pt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                                <span>
                                  {t.teams.nextBuild}:{" "}
                                  <strong className="text-foreground">
                                    {t.common.level} {next.level}
                                  </strong>
                                </span>
                                {next.builds.map((nb) => (
                                  <Link
                                    key={nb.id}
                                    href={`/dostuff/build/${encodeURIComponent(nb.id)}`}
                                    className="underline hover:text-primary"
                                  >
                                    {nb.title}
                                  </Link>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setTeamLevel(selectedTeam.id, next.level!)}
                                  className="text-primary hover:underline font-medium"
                                >
                                  ({t.teams.jumpTo} {next.level})
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* ==================== BANK TAB ==================== */}
      {activeTab === "bank" && (
        <section className="p-5 rounded-2xl border border-border bg-card space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <h2 className="font-bold text-xl">{t.bank.heading}</h2>

            <div className="flex flex-wrap gap-2 text-xs">
              {(["all", "missing", "all-in-use", "partial-free", "free"] as const).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBankFilter(f)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                      bankFilter === f
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {f === "all"
                      ? t.bank.all
                      : f === "missing"
                      ? t.bank.missing
                      : f === "all-in-use"
                      ? t.bank.inUse
                      : f === "partial-free"
                      ? t.bank.partialFree
                      : t.bank.unused}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 max-w-md">
              <ItemAutocomplete
                includeMounts
                placeholder={t.bank.addPlaceholder}
                onSelect={(item) => adjustBank(item, 1)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={profile.settings.bankScope}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    settings: { ...p.settings, bankScope: e.target.value },
                  }))
                }
                className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-medium"
              >
                <option value="all">{t.bank.allTeams}</option>
                {profile.teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name} ({t.common.level} {team.currentLevel})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  setProfile((p) => ({
                    ...p,
                    settings: {
                      ...p.settings,
                      shareWithinCharacter: !p.settings.shareWithinCharacter,
                    },
                  }))
                }
                className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted"
              >
                {profile.settings.shareWithinCharacter
                  ? t.bank.shareSameChar
                  : t.bank.sumAllBuilds}
              </button>
            </div>
          </div>

          {/* 4-tier color legend */}
          <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              {t.bank.unused}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-lime-500" />
              {t.bank.partialFree}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
              {t.bank.inUse}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              {t.bank.missing}
            </span>
          </div>

          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {bankRows.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground text-center">
                {t.bank.empty}
              </div>
            ) : (
              bankRows.map((row) => (
                <div
                  key={row.norm}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-background text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {row.iconUrl && (
                      <img src={row.iconUrl} alt="" className="w-7 h-7 object-contain shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold truncate">{row.displayName}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${getBankStatusClasses(
                            row.state
                          )}`}
                        >
                          {row.state === "missing"
                            ? `${row.need - row.qty} ${t.bank.missingLabel}`
                            : row.state === "all-in-use"
                            ? `${row.need}/${row.qty} ${t.bank.usedLabel}`
                            : row.state === "partial-free"
                            ? `${row.need}/${row.qty} ${t.bank.usedLabel} · ${row.free} ${t.bank.freeLabel}`
                            : `${row.qty} ${t.bank.freeLabel}`}
                        </span>
                      </div>
                      {row.owners.length > 0 && (
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {t.bank.usedBy}:{" "}
                          {row.owners
                            .map(
                              (o) =>
                                `${o.teamName} / ${o.memberName} (x${o.count}: ${o.builds
                                  .map((b) => b.title)
                                  .join(", ")})`
                            )
                            .join(" · ")}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyName(row.displayName, row.norm)}
                      className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                      title={t.common.copy}
                    >
                      {copiedKey === row.norm ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        adjustBank(
                          {
                            name: row.displayName,
                            ankamaId: row.ankamaId,
                            iconUrl: row.iconUrl,
                          },
                          -1
                        )
                      }
                      className="px-2.5 py-0.5 rounded-lg border border-border hover:bg-muted"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-semibold">{row.qty}</span>
                    <button
                      type="button"
                      onClick={() =>
                        adjustBank(
                          {
                            name: row.displayName,
                            ankamaId: row.ankamaId,
                            iconUrl: row.iconUrl,
                          },
                          1
                        )
                      }
                      className="px-2.5 py-0.5 rounded-lg border border-border hover:bg-muted"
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

      {/* ==================== CATALOGUE TAB ==================== */}
      {activeTab === "builds" && (
        <div className="space-y-6">
          <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
            <h2 className="font-bold text-lg">{t.catalogue.createTitle}</h2>
            <BuildForm />
          </section>

          <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h2 className="font-bold text-lg">
                {t.catalogue.heading} ({builds.length})
              </h2>

              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-2.5 text-muted-foreground"
                  />
                  <input
                    value={buildSearch}
                    onChange={(e) => setBuildSearch(e.target.value)}
                    placeholder={t.catalogue.searchPlaceholder}
                    className="pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-sm w-56"
                  />
                </div>
                <select
                  value={buildClassFilter}
                  onChange={(e) =>
                    setBuildClassFilter(e.target.value as ClassId | "all")
                  }
                  className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                >
                  <option value="all">{t.common.allClasses}</option>
                  {DOFUS_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === "fr" ? c.fr : c.en}
                    </option>
                  ))}
                </select>
                <select
                  value={buildElementFilter}
                  onChange={(e) =>
                    setBuildElementFilter(e.target.value as ElementKey | "all")
                  }
                  className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
                >
                  <option value="all">{t.common.allElements}</option>
                  {DOFUS_ELEMENTS.map((el) => (
                    <option key={el.key} value={el.key}>
                      {lang === "fr" ? el.fr : el.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredBuilds.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.catalogue.empty}</p>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredBuilds.map((b) => {
                  const owners = getBuildOwners(b.id);
                  const isCounted = analysis.countedBuildIds.has(b.id);
                  const counts = getBuildSlotCounts(b);
                  return (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl border border-border bg-background flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/dostuff/build/${encodeURIComponent(b.id)}`}
                            className="font-semibold text-sm hover:text-primary transition-colors"
                          >
                            {b.title}
                          </Link>
                          {b.sourceUrl && (
                            <a
                              href={b.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-muted-foreground hover:text-primary shrink-0"
                            >
                              <ExternalLink size={14} />
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 items-center">
                          <ClassBadge classId={b.classId} lang={lang} />
                          <span className="text-xs px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                            {t.common.level} {b.level} · {b.mode}
                          </span>
                          {b.elements.map((el) => (
                            <ElementBadge key={el} element={el} lang={lang} />
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                          <span className="px-2 py-0.5 rounded bg-muted">
                            {t.build.gearCounter} {counts.gearFilled}/{counts.gearTotal}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-muted">
                            {t.build.dofusCounter} {counts.dofusFilled}/{counts.dofusTotal}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted">
                            {t.build.mountPetLabel}
                            {counts.hasMountPet ? (
                              <Check size={11} className="text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <X size={11} strokeWidth={2.5} />
                            )}
                          </span>
                        </div>

                        <div className="text-xs text-muted-foreground line-clamp-2">
                          {Object.values(b.slots)
                            .map((s) => getSlotName(s))
                            .filter(Boolean)
                            .join(" · ")}
                        </div>

                        <div className="text-[11px] text-muted-foreground">
                          {owners.length > 0 ? (
                            <>
                              {t.catalogue.linkedTo}:{" "}
                              {owners.map((o) => o.memberName).join(", ")}
                              {isCounted && " •"}
                            </>
                          ) : (
                            t.catalogue.standalone
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-border">
                        <Link
                          href={`/dostuff/build/${encodeURIComponent(b.id)}`}
                          className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
                        >
                          {t.common.open}
                        </Link>
                        {profile.teams.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const val = e.target.value;
                              if (!val.includes("::")) return;
                              const [teamId, memberId] = val.split("::");
                              if (linkBuildToMember(b.id, teamId, memberId)) {
                                setStatusMsg(t.catalogue.linkAdded);
                              }
                              e.target.value = "";
                            }}
                            className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-border bg-card text-xs"
                          >
                            <option value="">{t.catalogue.linkToChar}...</option>
                            {profile.teams.map((team) => (
                              <optgroup key={team.id} label={team.name}>
                                {team.members.map((m) => {
                                  const selfLinked = m.buildIds.includes(b.id);
                                  const conflict = getBuildTeamConflict(
                                    b.id,
                                    team.id,
                                    profile,
                                    m.id
                                  );
                                  const blocked = selfLinked || !!conflict;
                                  return (
                                    <option
                                      key={m.id}
                                      value={`${team.id}::${m.id}`}
                                      disabled={blocked}
                                    >
                                      {m.name}
                                      {conflict
                                        ? ` (${t.catalogue.takenInTeam}: ${conflict.name})`
                                        : selfLinked
                                        ? " (✓)"
                                        : ""}
                                    </option>
                                  );
                                })}
                              </optgroup>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== IMPORT / EXPORT TAB ==================== */}
      {activeTab === "io" && (
        <div className="grid md:grid-cols-2 gap-6">
          <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-lg">{t.io.profileHeading}</h2>
              {dirty && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 font-medium">
                  {t.io.dirtyBadge}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{t.io.profileDesc}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportProfile}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2 hover:opacity-90"
              >
                <Download size={16} /> {t.io.exportProfile}
              </button>
              <label className="px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                <Upload size={16} /> {t.io.importProfile}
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
            <h2 className="font-bold text-lg">{t.io.buildsHeading}</h2>
            <p className="text-sm text-muted-foreground">{t.io.buildsDesc}</p>

            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={exportManualOnly}
                onChange={(e) => setExportManualOnly(e.target.checked)}
                className="accent-primary"
              />
              {t.io.exportManualOnly}
            </label>

            <select
              value={importMode}
              onChange={(e) =>
                setImportMode(
                  e.target.value as "merge" | "replace-source" | "replace-all"
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
            >
              <option value="replace-source">{t.io.modeReplaceSource}</option>
              <option value="merge">{t.io.modeMerge}</option>
              <option value="replace-all">{t.io.modeReplaceAll}</option>
            </select>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportBuilds}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2 hover:opacity-90"
              >
                <Download size={16} /> {t.io.exportBuilds}
              </button>
              <label className="inline-flex px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-medium items-center gap-2 cursor-pointer">
                <Upload size={16} /> {t.io.importBuilds}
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
              <button
                type="button"
                onClick={() => void handleClearBuilds()}
                className="px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm text-muted-foreground"
              >
                {t.io.clearBuilds}
              </button>
            </div>
          </section>

          <section className="md:col-span-2 p-5 rounded-2xl border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-base">{t.io.itemLangHeading}</h2>
              <p className="text-sm text-muted-foreground">{t.io.itemLangDesc}</p>
            </div>
            <div className="flex gap-2">
              {(["fr", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setItemLang(code)}
                  className={`px-4 py-2 rounded-xl border text-sm font-semibold uppercase ${
                    itemLang === code
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}