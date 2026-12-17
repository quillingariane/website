"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  BUILD_MODES,
  ClassId,
  DOFUS_CLASSES,
  SLOT_DEFS,
  SlotItem,
  SlotKey,
} from "@/lib/dostuff/constants";
import {
  countItemsInBuild,
  evaluateBuildItemStatus,
} from "@/lib/dostuff/logic";
import type { BuildRecord } from "@/lib/dostuff/types";
import {
  ClassBadge,
  ElementBadge,
  ElementMultiSelect,
} from "@/components/dostuff/Badges";
import { useDoStuff } from "@/components/dostuff/DoStuffContext";
import ItemAutocomplete from "@/components/dostuff/ItemAutocomplete";

export default function BuildPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = Array.isArray(params.buildId) ? params.buildId[0] : params.buildId;
  const buildId = rawId ? decodeURIComponent(rawId) : "";

  const {
    hydrated,
    lang,
    t,
    profile,
    buildById,
    analysis,
    adjustBank,
    upsertBuild,
    deleteBuild,
    linkBuildToMember,
    unlinkBuildFromMember,
    getBuildOwners,
    setStatusMsg,
  } = useDoStuff();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingHeader, setEditingHeader] = useState(false);

  const build = buildById.get(buildId);

  if (!hydrated) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>
    );
  }

  if (!build) {
    return (
      <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
        <p className="text-sm text-muted-foreground">{t.build.notFound}</p>
        <Link
          href="/dostuff"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={15} /> {t.build.backToCatalogue}
        </Link>
      </div>
    );
  }

  const isActiveTeamBuild = analysis.activeBuildIds.has(build.id);
  const owners = getBuildOwners(build.id);
  const itemCounts = countItemsInBuild(build);

  const copyText = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  const missingNames = Array.from(itemCounts.values())
    .filter(({ item, count }) => {
      const st = evaluateBuildItemStatus(item, count, isActiveTeamBuild, analysis);
      return st.status === "missing";
    })
    .map(({ item }) => item.name);

  const updateSlot = async (slotKey: SlotKey, item: SlotItem | null) => {
    const nextSlots = { ...build.slots };
    if (!item) delete nextSlots[slotKey];
    else nextSlots[slotKey] = item;
    await upsertBuild({ ...build, slots: nextSlots });
  };

  const duplicateBuild = async () => {
    const copy: BuildRecord = {
      ...build,
      id: `manual:${crypto.randomUUID()}`,
      source: "manual",
      title: `${build.title} (copy)`,
      createdAt: new Date().toISOString(),
    };
    await upsertBuild(copy);
    setStatusMsg(t.build.duplicated);
    router.push(`/dostuff/build/${encodeURIComponent(copy.id)}`);
  };

  const gearSlots = SLOT_DEFS.filter((s) => s.group === "gear");
  const dofusSlots = SLOT_DEFS.filter((s) => s.group === "dofus");
  const filledCount = Object.values(build.slots).filter(Boolean).length;

  const renderSlot = (slot: (typeof SLOT_DEFS)[number]) => {
    const item = build.slots[slot.key];
    const countNeeded = item
      ? itemCounts.get(analysis.getBankKeyForItem(item))?.count ?? 1
      : 0;
    const status = item
      ? evaluateBuildItemStatus(item, countNeeded, isActiveTeamBuild, analysis)
      : null;

    return (
      <div
        key={slot.key}
        className="p-3.5 rounded-xl border border-border bg-background space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-medium">{lang === "fr" ? slot.fr : slot.en}</span>
          {item && (
            <button
              type="button"
              onClick={() => void updateSlot(slot.key, null)}
              className="hover:text-primary"
              aria-label={t.common.clear}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {item ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              {item.iconUrl && (
                <img
                  src={item.iconUrl}
                  alt=""
                  className="w-8 h-8 object-contain shrink-0 rounded"
                />
              )}
              <span className="font-semibold text-sm flex-1 min-w-0 truncate">
                {item.name}
              </span>
              <button
                type="button"
                onClick={() => copyText(item.name, slot.key)}
                className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground shrink-0"
                title={t.common.copy}
              >
                {copiedKey === slot.key ? (
                  <Check size={14} className="text-emerald-500" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>

            {status && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span
                    className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      status.status === "free" || status.status === "owned-active"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : status.status === "in-use"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {status.status === "free"
                      ? `${t.build.statusFree} (${status.free}/${status.owned})`
                      : status.status === "owned-active"
                      ? `${t.build.statusOwnedActive} (${status.owned}/${status.usedByTeams})`
                      : status.status === "in-use"
                      ? `${t.build.statusInUse} (${status.usedByTeams}/${status.owned})`
                      : `${t.build.statusMissing} (${status.owned} ${t.bank.ownedLabel})`}
                  </span>
                  {status.status === "in-use" && status.owners.length > 0 && (
                    <div className="text-[11px] text-muted-foreground">
                      {status.owners
                        .map((o) => `${o.teamName} / ${o.memberName}`)
                        .join(", ")}
                    </div>
                  )}
                </div>

                {status.status === "missing" && (
                  <button
                    type="button"
                    onClick={() => adjustBank(item, 1)}
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-border hover:bg-muted inline-flex items-center gap-1"
                    title={t.build.buyPlusOne}
                  >
                    <Plus size={12} /> Bank
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground italic">{t.build.noSlot}</div>
        )}

        <ItemAutocomplete
          placeholder={t.build.addSlotPlaceholder}
          onSelect={(selected) => void updateSlot(slot.key, selected)}
        />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dostuff"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={15} /> {t.build.backToCatalogue}
        </Link>

        <div className="flex flex-wrap gap-2">
          {missingNames.length > 0 && (
            <button
              type="button"
              onClick={() => {
                copyText(missingNames.join("\n"), "missing-all");
                setStatusMsg(t.build.copiedMissing);
              }}
              className="px-3 py-1.5 rounded-xl border border-border hover:bg-muted text-xs font-medium inline-flex items-center gap-1.5"
            >
              {copiedKey === "missing-all" ? <Check size={14} /> : <Copy size={14} />}
              {t.build.copyMissing} ({missingNames.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => void duplicateBuild()}
            className="px-3 py-1.5 rounded-xl border border-border hover:bg-muted text-xs font-medium"
          >
            {t.common.duplicate}
          </button>
          <button
            type="button"
            onClick={() => {
              void deleteBuild(build.id).then(() => router.push("/dostuff"));
            }}
            className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1"
          >
            <Trash2 size={14} /> {t.common.delete}
          </button>
        </div>
      </div>

      {/* Header card */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">{build.title}</h1>
            <div className="flex flex-wrap gap-2 items-center">
              <ClassBadge classId={build.classId} lang={lang} />
              <span className="text-xs px-2.5 py-0.5 rounded-full border border-border text-muted-foreground">
                {t.common.level} {build.level} · {build.mode}
              </span>
              {build.elements.map((el) => (
                <ElementBadge key={el} element={el} lang={lang} />
              ))}
              <span className="text-xs text-muted-foreground">
                {filledCount}/15 {t.build.itemsCount}
              </span>
              {build.sourceUrl && (
                <a
                  href={build.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                >
                  {t.build.sourceLink} <ExternalLink size={12} />
                </a>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {isActiveTeamBuild ? t.build.activeSummary : t.build.standaloneSummary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditingHeader((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-border hover:bg-muted text-xs font-medium"
          >
            {t.common.edit}
          </button>
        </div>

        {editingHeader && (
          <div className="pt-4 border-t border-border space-y-3">
            <div className="grid sm:grid-cols-4 gap-2.5">
              <input
                value={build.title}
                onChange={(e) => void upsertBuild({ ...build, title: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-border bg-background text-sm"
              />
              <select
                value={build.classId}
                onChange={(e) =>
                  void upsertBuild({
                    ...build,
                    classId: e.target.value as ClassId,
                    className: e.target.value,
                  })
                }
                className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
              >
                {DOFUS_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "fr" ? c.fr : c.en}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={build.level}
                  onChange={(e) =>
                    void upsertBuild({
                      ...build,
                      level: Math.min(200, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-20 px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
                <select
                  value={build.mode}
                  onChange={(e) => void upsertBuild({ ...build, mode: e.target.value })}
                  className="flex-1 px-2 py-2 rounded-xl border border-border bg-background text-sm"
                >
                  {BUILD_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <ElementMultiSelect
              value={build.elements}
              onChange={(els) => void upsertBuild({ ...build, elements: els })}
              lang={lang}
            />
          </div>
        )}

        {/* Linked characters */}
        <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-muted-foreground">
            {t.build.linkedChars}:
          </span>
          {owners.map((o) => (
            <span
              key={`${o.teamId}:${o.memberId}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border bg-background"
            >
              <Link
                href={`/dostuff/team/${o.teamId}/character/${o.memberId}`}
                className="hover:text-primary font-medium"
              >
                {o.teamName} / {o.memberName}
              </Link>
              <button
                type="button"
                onClick={() => unlinkBuildFromMember(build.id, o.teamId, o.memberId)}
                className="text-muted-foreground hover:text-primary"
                aria-label={t.character.unlink}
              >
                <X size={12} />
              </button>
            </span>
          ))}
          {profile.teams.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (!e.target.value.includes("::")) return;
                const [teamId, memberId] = e.target.value.split("::");
                linkBuildToMember(build.id, teamId, memberId);
                e.target.value = "";
              }}
              className="px-2.5 py-1 rounded-lg border border-border bg-background text-xs"
            >
              <option value="">+ {t.catalogue.linkToChar}...</option>
              {profile.teams.map((team) => (
                <optgroup key={team.id} label={team.name}>
                  {team.members.map((m) => (
                    <option key={m.id} value={`${team.id}::${m.id}`}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* Equipment slots */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <h2 className="font-bold text-lg">{t.catalogue.gearSlots} (9)</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {gearSlots.map(renderSlot)}
        </div>
      </section>

      {/* Dofus / Trophy slots */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <h2 className="font-bold text-lg">{t.catalogue.dofusSlots} (6)</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {dofusSlots.map(renderSlot)}
        </div>
      </section>
    </div>
  );
}