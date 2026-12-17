import { SLOT_DEFS } from "./constants";
import {
  BankEntry,
  BuildRecord,
  normalizeItemName,
  ProfileV1,
  SlotItem,
  Team,
  TeamMember,
} from "./types";

export interface UsageOwner {
  teamId: string;
  teamName: string;
  memberId: string;
  memberName: string;
  buildId: string;
  buildTitle: string;
  count: number;
}

export interface BankUsageItem {
  normKey: string;
  displayName: string;
  ankamaId?: number;
  iconUrl?: string;
  total: number;
  owners: UsageOwner[];
}

export interface BankAnalysis {
  usageMap: Map<string, BankUsageItem>;
  activeBuildIds: Set<string>;
  getBankKeyForItem: (item: SlotItem) => string;
  getBankEntry: (item: SlotItem) => BankEntry | undefined;
}

export function buildSpecKey(build: BuildRecord): string {
  if (build.elements.length === 0) return "default";
  return [...build.elements].sort().join("+");
}

/**
 * Picks the highest-level enabled build <= targetLevel for each distinct element combo.
 * Example: if Rogue has Fire 60, Fire 110, and Air 110 at targetLevel=115,
 * both Fire 110 and Air 110 are returned (Fire 60 is superseded).
 */
export function getActiveBuildsForMember(
  member: TeamMember,
  allBuilds: Map<string, BuildRecord>,
  targetLevel: number
): BuildRecord[] {
  const disabled = new Set(member.disabledBuildIds ?? []);
  const linked = member.buildIds
    .map((id) => allBuilds.get(id))
    .filter((b): b is BuildRecord => !!b && !disabled.has(b.id) && b.level <= targetLevel);

  const bySpec = new Map<string, BuildRecord[]>();
  for (const b of linked) {
    const key = buildSpecKey(b);
    const list = bySpec.get(key) ?? [];
    list.push(b);
    bySpec.set(key, list);
  }

  const active: BuildRecord[] = [];
  for (const list of bySpec.values()) {
    const maxLvl = Math.max(...list.map((b) => b.level));
    const best = list
      .filter((b) => b.level === maxLvl)
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];
    if (best) active.push(best);
  }
  return active.sort((a, b) => a.title.localeCompare(b.title));
}

export function getNextBuildsForMember(
  member: TeamMember,
  allBuilds: Map<string, BuildRecord>,
  targetLevel: number
): { level: number | null; builds: BuildRecord[] } {
  const higher = member.buildIds
    .map((id) => allBuilds.get(id))
    .filter((b): b is BuildRecord => !!b && b.level > targetLevel);
  if (higher.length === 0) return { level: null, builds: [] };
  const nextLvl = Math.min(...higher.map((b) => b.level));
  return {
    level: nextLvl,
    builds: higher.filter((b) => b.level === nextLvl),
  };
}

export function getNextTeamMilestone(
  team: Team,
  allBuilds: Map<string, BuildRecord>
): { level: number | null; memberCount: number } {
  let minNext: number | null = null;
  let count = 0;
  for (const member of team.members) {
    const next = getNextBuildsForMember(member, allBuilds, team.currentLevel);
    if (next.level === null) continue;
    if (minNext === null || next.level < minNext) {
      minNext = next.level;
      count = 1;
    } else if (next.level === minNext) {
      count += 1;
    }
  }
  return { level: minNext, memberCount: count };
}

export function countItemsInBuild(build: BuildRecord): Map<string, { item: SlotItem; count: number }> {
  const counts = new Map<string, { item: SlotItem; count: number }>();
  for (const slot of SLOT_DEFS) {
    const item = build.slots[slot.key];
    if (!item?.name) continue;
    const key = normalizeItemName(item.name);
    const cur = counts.get(key);
    if (cur) {
      cur.count += 1;
      if (!cur.item.iconUrl && item.iconUrl) cur.item = item;
    } else {
      counts.set(key, { item, count: 1 });
    }
  }
  return counts;
}

export function computeBankAnalysis(
  profile: ProfileV1,
  builds: BuildRecord[],
  selectedTeamId: string | null
): BankAnalysis {
  const buildById = new Map(builds.map((b) => [b.id, b]));

  // Secondary ankamaId lookup so items match even across EN/FR names
  const bankKeyByAnkamaId = new Map<number, string>();
  for (const [k, entry] of Object.entries(profile.bank.items)) {
    if (typeof entry.ankamaId === "number") {
      bankKeyByAnkamaId.set(entry.ankamaId, k);
    }
  }

  const getBankKeyForItem = (item: SlotItem): string => {
    const norm = normalizeItemName(item.name);
    if (profile.bank.items[norm]) return norm;
    if (typeof item.ankamaId === "number" && bankKeyByAnkamaId.has(item.ankamaId)) {
      return bankKeyByAnkamaId.get(item.ankamaId)!;
    }
    return norm;
  };

  const getBankEntry = (item: SlotItem): BankEntry | undefined => {
    return profile.bank.items[getBankKeyForItem(item)];
  };

  const teamsToScan =
    profile.settings.bankScope === "selected" && selectedTeamId
      ? profile.teams.filter((t) => t.id === selectedTeamId)
      : profile.teams;

  const usageMap = new Map<string, BankUsageItem>();
  const activeBuildIds = new Set<string>();

  for (const team of teamsToScan) {
    for (const member of team.members) {
      const activeBuilds = getActiveBuildsForMember(
        member,
        buildById,
        team.currentLevel
      );
      if (activeBuilds.length === 0) continue;

      // Aggregate per character: max when sharing within character, sum otherwise
      const memberNeeds = new Map<
        string,
        { item: SlotItem; count: number; build: BuildRecord }
      >();

      for (const build of activeBuilds) {
        activeBuildIds.add(build.id);
        const inBuild = countItemsInBuild(build);
        for (const { item, count } of inBuild.values()) {
          const bankKey = getBankKeyForItem(item);
          const existing = memberNeeds.get(bankKey);
          if (!existing) {
            memberNeeds.set(bankKey, { item, count, build });
          } else if (profile.settings.shareWithinCharacter) {
            if (count > existing.count) {
              memberNeeds.set(bankKey, { item, count, build });
            }
          } else {
            memberNeeds.set(bankKey, {
              item: existing.item.iconUrl ? existing.item : item,
              count: existing.count + count,
              build: existing.build,
            });
          }
        }
      }

      for (const [bankKey, need] of memberNeeds.entries()) {
        const cur = usageMap.get(bankKey) ?? {
          normKey: bankKey,
          displayName: profile.bank.items[bankKey]?.displayName ?? need.item.name,
          ankamaId: need.item.ankamaId ?? profile.bank.items[bankKey]?.ankamaId,
          iconUrl: need.item.iconUrl ?? profile.bank.items[bankKey]?.iconUrl,
          total: 0,
          owners: [],
        };
        cur.total += need.count;
        if (!cur.iconUrl && need.item.iconUrl) cur.iconUrl = need.item.iconUrl;
        cur.owners.push({
          teamId: team.id,
          teamName: team.name,
          memberId: member.id,
          memberName: member.name,
          buildId: need.build.id,
          buildTitle: need.build.title,
          count: need.count,
        });
        usageMap.set(bankKey, cur);
      }
    }
  }

  return { usageMap, activeBuildIds, getBankKeyForItem, getBankEntry };
}

export type ItemBankStatus = "free" | "in-use" | "missing" | "owned-active";

export function evaluateBuildItemStatus(
  item: SlotItem,
  needInBuild: number,
  isActiveTeamBuild: boolean,
  analysis: BankAnalysis
): {
  status: ItemBankStatus;
  owned: number;
  usedByTeams: number;
  free: number;
  owners: UsageOwner[];
} {
  const bankKey = analysis.getBankKeyForItem(item);
  const owned = analysis.getBankEntry(item)?.qty ?? 0;
  const usage = analysis.usageMap.get(bankKey);
  const usedByTeams = usage?.total ?? 0;
  const free = Math.max(0, owned - usedByTeams);
  const owners = usage?.owners ?? [];

  if (isActiveTeamBuild) {
    if (owned >= usedByTeams && owned > 0) {
      return { status: "owned-active", owned, usedByTeams, free, owners };
    }
    return { status: "missing", owned, usedByTeams, free, owners };
  }

  // Build outside active team loadouts
  if (owned === 0) {
    return { status: "missing", owned, usedByTeams, free, owners };
  }
  if (free >= needInBuild) {
    return { status: "free", owned, usedByTeams, free, owners };
  }
  if (usedByTeams > 0) {
    return { status: "in-use", owned, usedByTeams, free, owners };
  }
  return { status: "missing", owned, usedByTeams, free, owners };
}