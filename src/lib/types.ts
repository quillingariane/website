export type SlotKey =
  | "amulet"
  | "ring1"
  | "ring2"
  | "shield"
  | "weapon"
  | "mountPet"
  | "hat"
  | "cloak"
  | "belt"
  | "boots"
  | "dofus1"
  | "dofus2"
  | "dofus3"
  | "dofus4"
  | "dofus5"
  | "dofus6";

export const SLOT_DEFS: { key: SlotKey; label: string; kind: "equipment" | "mountOrPet" }[] = [
  { key: "amulet", label: "Amulette", kind: "equipment" },
  { key: "ring1", label: "Anneau 1", kind: "equipment" },
  { key: "ring2", label: "Anneau 2", kind: "equipment" },
  { key: "shield", label: "Bouclier", kind: "equipment" },
  { key: "weapon", label: "Arme", kind: "equipment" },
  { key: "mountPet", label: "Monture / Familier", kind: "mountOrPet" },
  { key: "hat", label: "Coiffe", kind: "equipment" },
  { key: "cloak", label: "Cape", kind: "equipment" },
  { key: "belt", label: "Ceinture", kind: "equipment" },
  { key: "boots", label: "Bottes", kind: "equipment" },
  { key: "dofus1", label: "Dofus 1", kind: "equipment" },
  { key: "dofus2", label: "Dofus 2", kind: "equipment" },
  { key: "dofus3", label: "Dofus 3", kind: "equipment" },
  { key: "dofus4", label: "Dofus 4", kind: "equipment" },
  { key: "dofus5", label: "Dofus 5", kind: "equipment" },
  { key: "dofus6", label: "Dofus 6", kind: "equipment" },
];

export interface SlotItem {
  name: string;
  ankamaId?: number;
  iconUrl?: string;
}

export interface BuildRecord {
  id: string;
  source: string; // "huzounet" | "manual" | "dofusbook"
  sourceUrl?: string;
  title?: string;
  mode: string; // "PvM" | "PvP" | etc.
  level: number;
  budget?: string;
  className: string;
  elements?: string[];
  variant?: string | null;
  views?: number;
  slots: Partial<Record<SlotKey, string | SlotItem>>;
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
  className: string;
  minLvl: number;
  maxLvl: number;
  spec: string; // e.g. "Feu"
}

export interface Team {
  id: string;
  name: string;
  members: TeamMember[];
}

export interface BankEntry {
  qty: number;
  ankamaId?: number;
  iconUrl?: string;
}

export interface ProfileV1 {
  kind: "dofstuff-profile";
  schemaVersion: 1;
  exportedAt: string;
  lastExportedAt?: string | null;
  settings: {
    include200: boolean;
    countAllSpecs: boolean;
  };
  teams: Team[];
  // Key: `${teamId}:${memberId}:${level}` -> buildId
  pins: Record<string, string>;
  // Key: `${teamId}:${memberId}:${level}` -> Partial<Record<SlotKey, SlotItem>>
  slotOverrides: Record<string, Partial<Record<SlotKey, SlotItem>>>;
  // Key: normalized item name
  bank: {
    items: Record<string, BankEntry>;
  };
}

export function normalizeItemName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function getSlotName(val: string | SlotItem | undefined): string {
  if (!val) return "";
  return typeof val === "string" ? val : val.name;
}

export function getSlotMeta(val: string | SlotItem | undefined): SlotItem | null {
  if (!val) return null;
  return typeof val === "string" ? { name: val } : val;
}

export function createEmptyProfile(): ProfileV1 {
  return {
    kind: "dofstuff-profile",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    lastExportedAt: null,
    settings: { include200: false, countAllSpecs: false },
    teams: [],
    pins: {},
    slotOverrides: {},
    bank: { items: {} },
  };
}