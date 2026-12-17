"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { ClassBadge, ElementBadge } from "@/components/dostuff/Badges";
import BuildForm from "@/components/dostuff/BuildForm";
import { useDoStuff } from "@/components/dostuff/DoStuffContext";
import {
  countItemsInBuild,
  getActiveBuildsForMember,
  getNextBuildsForMember,
} from "@/lib/dostuff/logic";

export default function CharacterPage() {
  const params = useParams();
  const router = useRouter();
  const teamId = Array.isArray(params.teamId) ? params.teamId[0] : params.teamId;
  const memberId = Array.isArray(params.memberId) ? params.memberId[0] : params.memberId;

  const {
    hydrated,
    lang,
    t,
    profile,
    setProfile,
    builds,
    buildById,
    analysis,
    linkBuildToMember,
    unlinkBuildFromMember,
    toggleBuildMuted,
  } = useDoStuff();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [matchCharFilter, setMatchCharFilter] = useState(true);

  const team = profile.teams.find((x) => x.id === teamId);
  const member = team?.members.find((x) => x.id === memberId);

  const memberBuilds = useMemo(() => {
    if (!member) return [];
    return member.buildIds
      .map((id) => buildById.get(id))
      .filter((b): b is NonNullable<typeof b> => !!b)
      .sort((a, b) => a.level - b.level || a.title.localeCompare(b.title));
  }, [member, buildById]);

  const activeBuilds = useMemo(() => {
    if (!team || !member) return [];
    return getActiveBuildsForMember(member, buildById, team.currentLevel);
  }, [team, member, buildById]);

  const nextMilestone = useMemo(() => {
    if (!team || !member) return { level: null, builds: [] };
    return getNextBuildsForMember(member, buildById, team.currentLevel);
  }, [team, member, buildById]);

  const linkableBuilds = useMemo(() => {
    if (!member) return [];
    return builds.filter((b) => {
      if (member.buildIds.includes(b.id)) return false;
      if (!matchCharFilter) return true;
      const sameClass = b.classId === member.classId;
      const sharedElement =
        member.elements.length === 0 ||
        b.elements.length === 0 ||
        b.elements.some((el) => member.elements.includes(el)) ||
        member.elements.includes("multi") ||
        b.elements.includes("multi");
      return sameClass && sharedElement;
    });
  }, [builds, member, matchCharFilter]);

  if (!hydrated) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">Loading...</div>
    );
  }

  if (!team || !member) {
    return (
      <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
        <p className="text-sm text-muted-foreground">{t.character.notFound}</p>
        <Link
          href="/dostuff"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={15} /> {t.character.backToTeams}
        </Link>
      </div>
    );
  }

  const activeIds = new Set(activeBuilds.map((b) => b.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/dostuff"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={15} /> {t.character.backToTeams} ({team.name})
        </Link>
      </div>

      {/* Header + team level slider */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{member.name}</h1>
              <ClassBadge classId={member.classId} lang={lang} />
              {member.elements.map((el) => (
                <ElementBadge key={el} element={el} lang={lang} />
              ))}
            </div>
            <div className="text-xs text-muted-foreground">
              {team.name} · {memberBuilds.length} {t.teams.linkedBuilds}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <Plus size={16} /> {t.character.createBuild}
          </button>
        </div>

        <div className="p-4 rounded-xl border border-border bg-background space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{t.teams.teamLevel}</span>
            <span className="font-bold text-primary">
              {t.common.level} {team.currentLevel}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={200}
            value={team.currentLevel}
            onChange={(e) => {
              const lvl = Number(e.target.value);
              setProfile((p) => ({
                ...p,
                teams: p.teams.map((tm) =>
                  tm.id === team.id ? { ...tm, currentLevel: lvl } : tm
                ),
              }));
            }}
            className="w-full accent-primary cursor-pointer"
          />
          {nextMilestone.level !== null && (
            <button
              type="button"
              onClick={() =>
                setProfile((p) => ({
                  ...p,
                  teams: p.teams.map((tm) =>
                    tm.id === team.id ? { ...tm, currentLevel: nextMilestone.level! } : tm
                  ),
                }))
              }
              className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              {t.character.nextMilestone}: {t.common.level} {nextMilestone.level}{" "}
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      </section>

      {showCreateForm && (
        <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
          <h2 className="font-bold text-lg">{t.character.createBuild}</h2>
          <BuildForm
            defaultClassId={member.classId}
            defaultElements={member.elements}
            defaultLevel={team.currentLevel}
            defaultLinkTarget={`${team.id}::${member.id}`}
            onCreated={(build) => {
              setShowCreateForm(false);
              router.push(`/dostuff/build/${encodeURIComponent(build.id)}`);
            }}
          />
        </section>
      )}

      {/* Link existing build from catalogue */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-base">{t.character.linkExisting}</h2>
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={matchCharFilter}
              onChange={(e) => setMatchCharFilter(e.target.checked)}
              className="accent-primary"
            />
            {t.character.matchFilter}
          </label>
        </div>
        <select
          defaultValue=""
          onChange={(e) => {
            if (!e.target.value) return;
            linkBuildToMember(e.target.value, team.id, member.id);
            e.target.value = "";
          }}
          className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
        >
          <option value="">
            {linkableBuilds.length > 0
              ? `${t.character.linkExisting} (${linkableBuilds.length})...`
              : t.common.noResults}
          </option>
          {linkableBuilds.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} · {t.common.level} {b.level} · {b.mode}
            </option>
          ))}
        </select>
      </section>

      {/* Character build list */}
      <section className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <h2 className="font-bold text-lg">{t.character.allBuilds}</h2>
        {memberBuilds.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.character.noBuilds}</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {memberBuilds.map((b) => {
              const isMuted = member.disabledBuildIds.includes(b.id);
              const isActive = activeIds.has(b.id);
              const items = Array.from(countItemsInBuild(b).values());
              const ownedCount = items.filter(({ item }) => {
                const qty = analysis.getBankEntry(item)?.qty ?? 0;
                const used =
                  analysis.usageMap.get(analysis.getBankKeyForItem(item))?.total ?? 0;
                return isActive ? qty >= used && qty > 0 : qty > 0;
              }).length;

              return (
                <div
                  key={b.id}
                  className={`p-4 rounded-xl border bg-background space-y-3 ${
                    isActive ? "border-primary" : "border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <Link
                        href={`/dostuff/build/${encodeURIComponent(b.id)}`}
                        className="font-bold text-base hover:text-primary transition-colors"
                      >
                        {b.title}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-xs px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                          {t.common.level} {b.level} · {b.mode}
                        </span>
                        {b.elements.map((el) => (
                          <ElementBadge key={el} element={el} lang={lang} />
                        ))}
                        {isActive && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary text-primary-foreground font-semibold">
                            Active
                          </span>
                        )}
                        {isMuted && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                            {t.character.mutedInBank}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {ownedCount}/{items.length} {t.character.readyCount}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                    <Link
                      href={`/dostuff/build/${encodeURIComponent(b.id)}`}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
                    >
                      {t.common.open}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleBuildMuted(team.id, member.id, b.id)}
                      className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-xs inline-flex items-center gap-1"
                    >
                      {isMuted ? <Eye size={13} /> : <EyeOff size={13} />}
                      {isMuted ? t.character.countedInBank : t.character.mutedInBank}
                    </button>
                    <button
                      type="button"
                      onClick={() => unlinkBuildFromMember(b.id, team.id, member.id)}
                      className="ml-auto px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1"
                    >
                      <Trash2 size={13} /> {t.character.unlink}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}