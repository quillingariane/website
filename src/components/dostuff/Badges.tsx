"use client";

import { Droplets, Flame, Mountain, Wind, Zap } from "lucide-react";
import {
  CLASS_BY_ID,
  ClassId,
  ELEMENT_BY_KEY,
  ElementKey,
} from "@/lib/dostuff/constants";
import type { UILang } from "@/lib/dostuff/i18n";

export function ClassBadge({
  classId,
  lang,
  compact = false,
}: {
  classId: ClassId;
  lang: UILang;
  compact?: boolean;
}) {
  const def = CLASS_BY_ID[classId] ?? CLASS_BY_ID.iop;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-semibold ${def.badgeClass}`}
    >
      <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-background/60 text-[9px] font-bold">
        {def.abbr}
      </span>
      {!compact && <span>{lang === "fr" ? def.fr : def.en}</span>}
    </span>
  );
}

const ELEMENT_ICON: Record<ElementKey, typeof Flame> = {
  earth: Mountain,
  fire: Flame,
  water: Droplets,
  air: Wind,
  multi: Zap,
};

export function ElementBadge({
  element,
  lang,
}: {
  element: ElementKey;
  lang: UILang;
}) {
  const def = ELEMENT_BY_KEY[element];
  const Icon = ELEMENT_ICON[element];
  const label = lang === "fr" ? def.fr : def.en;
  return (
    <span
      title={label}
      aria-label={label}
      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border ${def.badgeClass}`}
    >
      <Icon size={13} />
    </span>
  );
}

export function ElementMultiSelect({
  value,
  onChange,
  lang,
}: {
  value: ElementKey[];
  onChange: (next: ElementKey[]) => void;
  lang: UILang;
}) {
  const toggle = (key: ElementKey) => {
    if (value.includes(key)) {
      onChange(value.filter((x) => x !== key));
    } else {
      onChange([...value, key]);
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(ELEMENT_BY_KEY) as ElementKey[]).map((key) => {
        const def = ELEMENT_BY_KEY[key];
        const Icon = ELEMENT_ICON[key];
        const label = lang === "fr" ? def.fr : def.en;
        const active = value.includes(key);
        return (
          <button
            key={key}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => toggle(key)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
              active
                ? `${def.activeClass} ring-2 ring-offset-1 ring-offset-background ring-primary/40`
                : `${def.badgeClass} opacity-65 hover:opacity-100`
            }`}
          >
            <Icon size={15} />
          </button>
        );
      })}
    </div>
  );
}