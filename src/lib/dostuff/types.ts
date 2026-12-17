import {
  ClassId,
  ElementKey,
  normalizeClassId,
  normalizeElements,
  normalizeText,
  SLOT_DEFS,
  SlotKey,
} from "./constants";

export type { ClassId, ElementKey, SlotKey };

export interface SlotItem {
  name: string;
  ankamaId?: number;
  iconUrl?: string;
}

export interface BuildRecord {
  id: string;
  source: string; // "huzounet" | "manual" | "dofusbook"
  sourceUrl?: string;
  title: string;
  mode: string; // "PvM" | "PvP" | "Leveling"
  level: number;
  budget?: string;
  classId: ClassId;
  className: string;
  elements: ElementKey[];
  variant?: string | null;
  views?: number;
  createdAt?: string;
  slots: Partial<Record<SlotKey, SlotItem>>;
}

export interface BuildsCatalogV1 {
  kind: "dofstuff-builds";
  schemaVersion: 1;
  exportedAt: string;
  source: string;
  builds: BuildRecord[];
}

export interface TeamMember {
  id: string;
  name: string;
  classId: ClassId;
  elements: ElementKey[];
  buildIds: string[];
  disabledBuildIds: string[];
}

export interface Team {
  id: string;
  name: string;
  currentLevel: number;
  members: TeamMember[];
}

export interface BankEntry {
  qty: number;
  displayName: string;
  ankamaId?: number;
  iconUrl?: string;
}

export interface ProfileSettings {
  include200: boolean;
  shareWithinCharacter: boolean;
  bankScope: string; // "all" or a team.id
}

export interface ProfileV1 {
  kind: "dofstuff-profile";
  schemaVersion: 1;
  exportedAt: string;
  lastExportedAt: string | null;
  settings: ProfileSettings;
  teams: Team[];
  pins?: Record<string, string>;
  slotOverrides?: Record<string, Partial<Record<SlotKey, SlotItem>>>;
  bank: {
    items: Record<string, BankEntry>;
  };
}

export function normalizeItemName(raw: string): string {
  return normalizeText(raw);
}

export function getSlotName(val: string | SlotItem | undefined): string {
  if (!val) return "";
  return typeof val === "string" ? val : val.name;
}

export function getSlotMeta(val: string | SlotItem | undefined): SlotItem | null {
  if (!val) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed ? { name: trimmed } : null;
  }
  return val.name?.trim() ? val : null;
}

export function createEmptyProfile(): ProfileV1 {
  return {
    kind: "dofstuff-profile",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    lastExportedAt: null,
    settings: {
      include200: true,
      shareWithinCharacter: true,
      bankScope: "all",
    },
    teams: [],
    pins: {},
    slotOverrides: {},
    bank: { items: {} },
  };
}

const VALID_SLOTS = new Set<string>(SLOT_DEFS.map((s) => s.key));

export function migrateBuild(raw: unknown): BuildRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : null;
  if (!id) return null;

  const rawClass =
    (typeof obj.classId === "string" && obj.classId) ||
    (typeof obj.className === "string" && obj.className) ||
    "iop";
  const classId = normalizeClassId(rawClass);
  const level = Math.min(200, Math.max(1, Number(obj.level) || 60));

  const rawElements = Array.isArray(obj.elements)
    ? (obj.elements as string[])
    : typeof obj.spec === "string"
    ? obj.spec
    : undefined;
  const elements = normalizeElements(rawElements);

  const slots: Partial<Record<SlotKey, SlotItem>> = {};
  if (obj.slots && typeof obj.slots === "object") {
    for (const [k, v] of Object.entries(obj.slots as Record<string, unknown>)) {
      if (!VALID_SLOTS.has(k)) continue;
      const meta = getSlotMeta(v as string | SlotItem | undefined);
      if (meta) slots[k as SlotKey] = meta;
    }
  }

  return {
    id,
    source: typeof obj.source === "string" ? obj.source : "manual",
    sourceUrl: typeof obj.sourceUrl === "string" ? obj.sourceUrl : undefined,
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title.trim()
        : `${rawClass} Lvl ${level}`,
    mode: typeof obj.mode === "string" && obj.mode.trim() ? obj.mode : "PvM",
    level,
    budget: typeof obj.budget === "string" ? obj.budget : undefined,
    classId,
    className: typeof obj.className === "string" ? obj.className : classId,
    elements,
    variant: typeof obj.variant === "string" ? obj.variant : null,
    views: typeof obj.views === "number" ? obj.views : undefined,
    createdAt:
      typeof obj.createdAt === "string" ? obj.createdAt : new Date().toISOString(),
    slots,
  };
}

export function migrateProfile(raw: unknown): ProfileV1 {
  const base = createEmptyProfile();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  if (obj.kind !== "dofstuff-profile" || obj.schemaVersion !== 1) return base;

  const pins =
    obj.pins && typeof obj.pins === "object"
      ? (obj.pins as Record<string, string>)
      : {};

  const teams: Team[] = Array.isArray(obj.teams)
    ? obj.teams
        .map((tRaw): Team | null => {
          if (!tRaw || typeof tRaw !== "object") return null;
          const t = tRaw as Record<string, unknown>;
          const teamId = typeof t.id === "string" ? t.id : crypto.randomUUID();
          const members: TeamMember[] = Array.isArray(t.members)
            ? t.members.map((mRaw): TeamMember => {
                const m = (mRaw ?? {}) as Record<string, unknown>;
                const memberId =
                  typeof m.id === "string" ? m.id : crypto.randomUUID();
                const legacyBuildIds = Object.entries(pins)
                  .filter(([k]) => k.startsWith(`${teamId}:${memberId}:`))
                  .map(([, bid]) => bid);
                const buildIds = Array.from(
                  new Set([
                    ...(Array.isArray(m.buildIds)
                      ? m.buildIds.filter((x): x is string => typeof x === "string")
                      : []),
                    ...legacyBuildIds,
                  ])
                );
                const disabledBuildIds = Array.isArray(m.disabledBuildIds)
                  ? m.disabledBuildIds.filter((x): x is string => typeof x === "string")
                  : [];

                return {
                  id: memberId,
                  name: typeof m.name === "string" ? m.name : "Character",
                  classId: normalizeClassId(
                    (typeof m.classId === "string" && m.classId) ||
                      (typeof m.className === "string" && m.className) ||
                      "iop"
                  ),
                  elements: normalizeElements(
                    Array.isArray(m.elements)
                      ? (m.elements as string[])
                      : typeof m.spec === "string"
                      ? m.spec
                      : []
                  ),
                  buildIds,
                  disabledBuildIds,
                };
              })
            : [];

          return {
            id: teamId,
            name: typeof t.name === "string" ? t.name : "Team",
            currentLevel: Math.min(200, Math.max(1, Number(t.currentLevel) || 110)),
            members,
          };
        })
        .filter((x): x is Team => x !== null)
    : [];

  const bankItems: Record<string, BankEntry> = {};
  const rawBank = (obj.bank as { items?: Record<string, unknown> } | undefined)?.items;
  if (rawBank && typeof rawBank === "object") {
    for (const [k, v] of Object.entries(rawBank)) {
      if (!v || typeof v !== "object") continue;
      const e = v as Record<string, unknown>;
      const qty = Math.max(0, Math.floor(Number(e.qty) || 0));
      if (qty === 0) continue;
      const norm = normalizeItemName(k);
      bankItems[norm] = {
        qty,
        displayName:
          typeof e.displayName === "string" && e.displayName.trim()
            ? e.displayName.trim()
            : k,
        ankamaId: typeof e.ankamaId === "number" ? e.ankamaId : undefined,
        iconUrl: typeof e.iconUrl === "string" ? e.iconUrl : undefined,
      };
    }
  }

  const s = (obj.settings ?? {}) as Record<string, unknown>;
  const rawScope = typeof s.bankScope === "string" ? s.bankScope : "all";
  const validTeamIds = new Set(teams.map((t) => t.id));
  const bankScope =
    rawScope === "all"
      ? "all"
      : rawScope === "selected"
      ? teams[0]?.id ?? "all"
      : validTeamIds.has(rawScope)
      ? rawScope
      : "all";

  return {
    kind: "dofstuff-profile",
    schemaVersion: 1,
    exportedAt:
      typeof obj.exportedAt === "string" ? obj.exportedAt : base.exportedAt,
    lastExportedAt:
      typeof obj.lastExportedAt === "string" ? obj.lastExportedAt : null,
    settings: {
      include200: typeof s.include200 === "boolean" ? s.include200 : true,
      shareWithinCharacter:
        typeof s.shareWithinCharacter === "boolean"
          ? s.shareWithinCharacter
          : true,
      bankScope,
    },
    teams,
    pins,
    slotOverrides:
      obj.slotOverrides && typeof obj.slotOverrides === "object"
        ? (obj.slotOverrides as Record<string, Partial<Record<SlotKey, SlotItem>>>)
        : {},
    bank: { items: bankItems },
  };
}