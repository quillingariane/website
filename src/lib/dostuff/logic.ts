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

export interface UsageOwnerBuild {
  id: string;
  title: string;
  count: number;
}

export interface UsageOwner {
  teamId: string;
  teamName: string;
  memberId: string;
  memberName: string;
  count: number;
  builds: UsageOwnerBuild[];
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
  countedBuildIds: Set<string>;
  getBankKeyForItem: (item: SlotItem) => string;
  getBankEntry: (item: SlotItem) => BankEntry | undefined;
}

export type ItemBankStatus = "missing" | "all-in-use" | "partial-free" | "free";

export function getBankStatusClasses(status: ItemBankStatus): string {
  switch (status) {
    case "missing":
      return "bg-rose-500/15 text-rose-600 dark:text-rose-400";
    case "all-in-use":
      return "bg-orange-500/15 text-orange-600 dark:text-orange-400";
    case "partial-free":
      return "bg-lime-500/15 text-lime-700 dark:text-lime-300";
    case "free":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
}

export function getItemStatusBucket(qty: number, need: number): ItemBankStatus {
  if (need > qty) return "missing";
  if (need > 0 && qty === need) return "all-in-use";
  if (need > 0 && qty > need) return "partial-free";
  return "free";
}

/**
 * Returns every enabled (non-muted) linked build at or below targetLevel.
 * All returned builds are treated equally for Bank calculations.
 */
export function getCountedBuildsForMember(
  member: TeamMember,
  allBuilds: Map<string, BuildRecord>,
  targetLevel: number
): BuildRecord[] {
  const disabled = new Set(member.disabledBuildIds ?? []);
  return member.buildIds
    .map((id) => allBuilds.get(id))
    .filter((b): b is BuildRecord => !!b && !disabled.has(b.id) && b.level <= targetLevel)
    .sort((a, b) => a.level - b.level || a.title.localeCompare(b.title));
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

export function getBuildTeamConflict(
  buildId: string,
  teamId: string,
  profile: ProfileV1,
  excludeMemberId?: string
): TeamMember | null {
  const team = profile.teams.find((t) => t.id === teamId);
  if (!team) return null;
  return (
    team.members.find(
      (m) => m.id !== excludeMemberId && m.buildIds.includes(buildId)
    ) ?? null
  );
}

export function getBuildSlotCounts(build: BuildRecord): {
  gearFilled: number;
  gearTotal: number;
  dofusFilled: number;
  dofusTotal: number;
  hasMountPet: boolean;
} {
  let gearFilled = 0;
  let gearTotal = 0;
  let dofusFilled = 0;
  let dofusTotal = 0;
  let hasMountPet = false;

  for (const slot of SLOT_DEFS) {
    const filled = Boolean(build.slots[slot.key]?.name);
    if (slot.group === "gear") {
      gearTotal += 1;
      if (filled) gearFilled += 1;
    } else if (slot.group === "dofus") {
      dofusTotal += 1;
      if (filled) dofusFilled += 1;
    } else if (slot.group === "mountPet") {
      hasMountPet = filled;
    }
  }

  return { gearFilled, gearTotal, dofusFilled, dofusTotal, hasMountPet };
}

export function countItemsInBuild(
  build: BuildRecord
): Map<string, { item: SlotItem; count: number }> {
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
  builds: BuildRecord[]
): BankAnalysis {
  const buildById = new Map(builds.map((b) => [b.id, b]));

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

  const scope = profile.settings.bankScope;
  const teamsToScan =
    scope && scope !== "all"
      ? profile.teams.filter((t) => t.id === scope)
      : profile.teams;

  const usageMap = new Map<string, BankUsageItem>();
  const countedBuildIds = new Set<string>();

  for (const team of teamsToScan) {
    for (const member of team.members) {
      const countedBuilds = getCountedBuildsForMember(
        member,
        buildById,
        team.currentLevel
      );
      if (countedBuilds.length === 0) continue;

      const memberNeeds = new Map<
        string,
        { item: SlotItem; count: number; builds: UsageOwnerBuild[] }
      >();

      for (const build of countedBuilds) {
        countedBuildIds.add(build.id);
        const inBuild = countItemsInBuild(build);
        for (const { item, count } of inBuild.values()) {
          const bankKey = getBankKeyForItem(item);
          const existing = memberNeeds.get(bankKey);
          if (!existing) {
            memberNeeds.set(bankKey, {
              item,
              count,
              builds: [{ id: build.id, title: build.title, count }],
            });
          } else {
            const nextCount = profile.settings.shareWithinCharacter
              ? Math.max(existing.count, count)
              : existing.count + count;
            memberNeeds.set(bankKey, {
              item: existing.item.iconUrl ? existing.item : item,
              count: nextCount,
              builds: [
                ...existing.builds,
                { id: build.id, title: build.title, count },
              ],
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
          count: need.count,
          builds: need.builds,
        });
        usageMap.set(bankKey, cur);
      }
    }
  }

  return { usageMap, countedBuildIds, getBankKeyForItem, getBankEntry };
}

export function evaluateBuildItemStatus(
  item: SlotItem,
  needInBuild: number,
  isCountedTeamBuild: boolean,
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

  if (isCountedTeamBuild) {
    return {
      status: getItemStatusBucket(owned, usedByTeams),
      owned,
      usedByTeams,
      free,
      owners,
    };
  }

  // Standalone / uncounted build compared against currently available Bank items
  if (owned < needInBuild) {
    return { status: "missing", owned, usedByTeams, free, owners };
  }
  if (usedByTeams === 0) {
    return { status: "free", owned, usedByTeams, free, owners };
  }
  if (free >= needInBuild) {
    return { status: "partial-free", owned, usedByTeams, free, owners };
  }
  return { status: "all-in-use", owned, usedByTeams, free, owners };
}