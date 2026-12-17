export type ClassId =
  | "bellaphone"
  | "cra"
  | "ecaflip"
  | "eliotrope"
  | "eniripsa"
  | "enutrof"
  | "feca"
  | "forgelance"
  | "huppermage"
  | "iop"
  | "osamodas"
  | "ouginak"
  | "pandawa"
  | "roublard"
  | "sacrieur"
  | "sadida"
  | "sram"
  | "steamer"
  | "xelor"
  | "zobal";

export interface ClassDef {
  id: ClassId;
  fr: string;
  en: string;
  abbr: string;
  badgeClass: string;
  aliases?: string[];
}

export const DOFUS_CLASSES: ClassDef[] = [
  { id: "bellaphone", fr: "Bellaphone", en: "Bellaphone", abbr: "BE", badgeClass: "bg-cyan-700/15 text-cyan-700 dark:text-cyan-300 border-cyan-700/30" },
  { id: "cra", fr: "Crâ", en: "Cra", abbr: "CR", badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  { id: "ecaflip", fr: "Ecaflip", en: "Ecaflip", abbr: "EC", badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
  { id: "eliotrope", fr: "Eliotrope", en: "Eliotrope", abbr: "EL", badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30" },
  { id: "eniripsa", fr: "Eniripsa", en: "Eniripsa", abbr: "EN", badgeClass: "bg-pink-500/15 text-pink-600 dark:text-pink-400 border-pink-500/30" },
  { id: "enutrof", fr: "Enutrof", en: "Enutrof", abbr: "NU", badgeClass: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30" },
  { id: "feca", fr: "Féca", en: "Feca", abbr: "FE", badgeClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30" },
  { id: "forgelance", fr: "Forgelance", en: "Forgelance", abbr: "FO", badgeClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30" },
  { id: "huppermage", fr: "Huppermage", en: "Huppermage", abbr: "HU", badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30" },
  { id: "iop", fr: "Iop", en: "Iop", abbr: "IO", badgeClass: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30" },
  { id: "osamodas", fr: "Osamodas", en: "Osamodas", abbr: "OS", badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30" },
  { id: "ouginak", fr: "Ouginak", en: "Ouginak", abbr: "OU", badgeClass: "bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/30" },
  { id: "pandawa", fr: "Pandawa", en: "Pandawa", abbr: "PA", badgeClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30" },
  { id: "roublard", fr: "Roublard", en: "Rogue", abbr: "RO", badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30", aliases: ["rogue"] },
  { id: "sacrieur", fr: "Sacrieur", en: "Sacrier", abbr: "SA", badgeClass: "bg-red-700/15 text-red-700 dark:text-red-400 border-red-700/30", aliases: ["sacrier"] },
  { id: "sadida", fr: "Sadida", en: "Sadida", abbr: "SD", badgeClass: "bg-lime-500/15 text-lime-700 dark:text-lime-400 border-lime-500/30" },
  { id: "sram", fr: "Sram", en: "Sram", abbr: "SR", badgeClass: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30" },
  { id: "steamer", fr: "Steamer", en: "Foggernaut", abbr: "ST", badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30", aliases: ["foggernaut"] },
  { id: "xelor", fr: "Xélor", en: "Xelor", abbr: "XE", badgeClass: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30" },
  { id: "zobal", fr: "Zobal", en: "Masqueraider", abbr: "ZO", badgeClass: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/30", aliases: ["masqueraider"] },
];

export const CLASS_BY_ID: Record<ClassId, ClassDef> = Object.fromEntries(
  DOFUS_CLASSES.map((c) => [c.id, c])
) as Record<ClassId, ClassDef>;

export type ElementKey = "earth" | "fire" | "water" | "air" | "multi";

export interface ElementDef {
  key: ElementKey;
  en: string;
  fr: string;
  badgeClass: string;
  activeClass: string;
  aliases: string[];
}

export const DOFUS_ELEMENTS: ElementDef[] = [
  {
    key: "earth",
    en: "Earth",
    fr: "Terre",
    badgeClass: "bg-amber-700/15 text-amber-800 dark:text-amber-300 border-amber-700/30",
    activeClass: "bg-amber-700 text-white border-amber-700",
    aliases: ["terre", "earth", "fo", "str", "strength"],
  },
  {
    key: "fire",
    en: "Fire",
    fr: "Feu",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    activeClass: "bg-rose-600 text-white border-rose-600",
    aliases: ["feu", "fire", "in", "int", "intelligence"],
  },
  {
    key: "water",
    en: "Water",
    fr: "Eau",
    badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    activeClass: "bg-sky-600 text-white border-sky-600",
    aliases: ["eau", "water", "ch", "cha", "chance"],
  },
  {
    key: "air",
    en: "Air",
    fr: "Air",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
    aliases: ["air", "ag", "agi", "agility", "agilite"],
  },
  {
    key: "multi",
    en: "Multi",
    fr: "Multi",
    badgeClass: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
    activeClass: "bg-violet-600 text-white border-violet-600",
    aliases: ["multi", "omni", "do crit", "docrit", "bi"],
  },
];

export const ELEMENT_BY_KEY: Record<ElementKey, ElementDef> = Object.fromEntries(
  DOFUS_ELEMENTS.map((e) => [e.key, e])
) as Record<ElementKey, ElementDef>;

export const BUILD_MODES = ["PvM", "PvP", "Leveling"] as const;
export type BuildMode = (typeof BUILD_MODES)[number];

export const LEVEL_BRACKETS = [60, 80, 110, 130, 150, 180, 199, 200] as const;

export type SlotKey =
  | "amulet"
  | "ring1"
  | "ring2"
  | "shield"
  | "weapon"
  | "hat"
  | "cloak"
  | "belt"
  | "boots"
  | "mountPet"
  | "dofus1"
  | "dofus2"
  | "dofus3"
  | "dofus4"
  | "dofus5"
  | "dofus6";

export interface SlotDef {
  key: SlotKey;
  en: string;
  fr: string;
  group: "gear" | "mountPet" | "dofus";
}

export const SLOT_DEFS: SlotDef[] = [
  { key: "amulet", en: "Amulet", fr: "Amulette", group: "gear" },
  { key: "ring1", en: "Ring 1", fr: "Anneau 1", group: "gear" },
  { key: "ring2", en: "Ring 2", fr: "Anneau 2", group: "gear" },
  { key: "shield", en: "Shield", fr: "Bouclier", group: "gear" },
  { key: "weapon", en: "Weapon", fr: "Arme", group: "gear" },
  { key: "hat", en: "Hat", fr: "Coiffe", group: "gear" },
  { key: "cloak", en: "Cloak", fr: "Cape", group: "gear" },
  { key: "belt", en: "Belt", fr: "Ceinture", group: "gear" },
  { key: "boots", en: "Boots", fr: "Bottes", group: "gear" },
  { key: "mountPet", en: "Pet / Mount", fr: "Familier / Monture", group: "mountPet" },
  { key: "dofus1", en: "Dofus / Trophy 1", fr: "Dofus / Trophée 1", group: "dofus" },
  { key: "dofus2", en: "Dofus / Trophy 2", fr: "Dofus / Trophée 2", group: "dofus" },
  { key: "dofus3", en: "Dofus / Trophy 3", fr: "Dofus / Trophée 3", group: "dofus" },
  { key: "dofus4", en: "Dofus / Trophy 4", fr: "Dofus / Trophée 4", group: "dofus" },
  { key: "dofus5", en: "Dofus / Trophy 5", fr: "Dofus / Trophée 5", group: "dofus" },
  { key: "dofus6", en: "Dofus / Trophy 6", fr: "Dofus / Trophée 6", group: "dofus" },
];

export const SLOT_BY_KEY: Record<SlotKey, SlotDef> = Object.fromEntries(
  SLOT_DEFS.map((s) => [s.key, s])
) as Record<SlotKey, SlotDef>;

export function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const SLOT_TYPE_KEYWORDS: Record<SlotKey, string[]> = {
  amulet: ["amulette", "amulet"],
  ring1: ["anneau", "ring"],
  ring2: ["anneau", "ring"],
  shield: ["bouclier", "shield"],
  weapon: [
    "arc",
    "bow",
    "baguette",
    "wand",
    "baton",
    "staff",
    "dague",
    "dagger",
    "epee",
    "sword",
    "faux",
    "scythe",
    "hache",
    "axe",
    "lance",
    "marteau",
    "hammer",
    "pelle",
    "shovel",
    "pioche",
    "pickaxe",
    "arme",
    "weapon",
    "outil",
    "tool",
  ],
  hat: ["chapeau", "coiffe", "hat"],
  cloak: ["cape", "cloak", "sac a dos", "backpack"],
  belt: ["ceinture", "belt"],
  boots: ["botte", "bottes", "boot", "boots"],
  mountPet: [
    "familier",
    "pet",
    "montilier",
    "petsmount",
    "monture",
    "mount",
    "dragodinde",
    "dragoturkey",
    "muldo",
    "volkorne",
    "seemyool",
    "rhineetle",
  ],
  dofus1: ["dofus", "trophee", "trophy", "prysmaradite"],
  dofus2: ["dofus", "trophee", "trophy", "prysmaradite"],
  dofus3: ["dofus", "trophee", "trophy", "prysmaradite"],
  dofus4: ["dofus", "trophee", "trophy", "prysmaradite"],
  dofus5: ["dofus", "trophee", "trophy", "prysmaradite"],
  dofus6: ["dofus", "trophee", "trophy", "prysmaradite"],
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^\${}()|[\]\\]/g, "\\\$&");
}

export function matchesSlotType(
  slotKey: SlotKey,
  typeName: string | undefined,
  fromMountsEndpoint = false
): boolean {
  if (fromMountsEndpoint) return slotKey === "mountPet";
  if (!typeName) return false;
  const norm = normalizeText(typeName);
  const keywords = SLOT_TYPE_KEYWORDS[slotKey];
  return keywords.some((kw) => {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(kw)}s?([^a-z0-9]|$)`);
    return re.test(norm);
  });
}

export function normalizeClassId(raw: string | undefined | null): ClassId {
  const n = normalizeText(raw ?? "");
  for (const c of DOFUS_CLASSES) {
    if (
      c.id === n ||
      normalizeText(c.fr) === n ||
      normalizeText(c.en) === n ||
      c.aliases?.includes(n)
    ) {
      return c.id;
    }
  }
  return "iop";
}

export function normalizeElements(raw: string | string[] | undefined | null): ElementKey[] {
  const parts = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(/[/,|•+]+/)
    : [];
  const out = new Set<ElementKey>();
  for (const part of parts) {
    const n = normalizeText(part);
    if (!n) continue;
    for (const el of DOFUS_ELEMENTS) {
      if (el.aliases.some((a) => n === a || n.includes(a))) {
        out.add(el.key);
      }
    }
  }
  return Array.from(out);
}