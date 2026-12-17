"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import {
  matchesSlotType,
  SLOT_BY_KEY,
  SlotKey,
} from "@/lib/dostuff/constants";
import type { SlotItem } from "@/lib/dostuff/types";
import { useDoStuff } from "./DoStuffContext";

interface DofusDudeResult {
  ankama_id: number;
  name: string;
  level?: number;
  type?: { name?: string };
  image_urls?: { icon?: string; sd?: string };
  _fromMounts?: boolean;
}

interface ItemAutocompleteProps {
  placeholder?: string;
  slotFilter?: SlotKey;
  includeMounts?: boolean;
  onSelect: (item: SlotItem) => void;
}

export default function ItemAutocomplete({
  placeholder,
  slotFilter,
  includeMounts = false,
  onSelect,
}: ItemAutocompleteProps) {
  const { lang, itemLang, t } = useDoStuff();
  const [query, setQuery] = useState("");
  const [rawResults, setRawResults] = useState<DofusDudeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ignoreFilter, setIgnoreFilter] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const shouldFetchMounts = includeMounts || slotFilter === "mountPet";
  const slotLabel = slotFilter
    ? lang === "fr"
      ? SLOT_BY_KEY[slotFilter].fr
      : SLOT_BY_KEY[slotFilter].en
    : "";

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRawResults([]);
      setError(null);
      setIgnoreFilter(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const equipLimit = slotFilter ? 50 : 12;
        const requests: { url: string; fromMounts: boolean }[] = [
          {
            url: `https://api.dofusdu.de/dofus3/v1/${itemLang}/items/equipment/search?query=${encodeURIComponent(
              q
            )}&limit=${equipLimit}`,
            fromMounts: false,
          },
        ];
        if (shouldFetchMounts) {
          requests.push({
            url: `https://api.dofusdu.de/dofus3/v1/${itemLang}/mounts/search?query=${encodeURIComponent(
              q
            )}&limit=15`,
            fromMounts: true,
          });
        }

        const settled = await Promise.allSettled(
          requests.map(async ({ url, fromMounts }) => {
            const res = await fetch(url, { signal: controller.signal });
            if (res.status === 404) return [] as DofusDudeResult[];
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = (await res.json()) as DofusDudeResult[];
            return Array.isArray(data)
              ? data.map((entry) => ({ ...entry, _fromMounts: fromMounts }))
              : [];
          })
        );

        const combined = settled
          .filter(
            (r): r is PromiseFulfilledResult<DofusDudeResult[]> =>
              r.status === "fulfilled"
          )
          .flatMap((r) => r.value);

        if (combined.length === 0 && settled.every((r) => r.status === "rejected")) {
          setError(t.autocomplete.unavailable);
        } else {
          setRawResults(combined);
        }
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(t.autocomplete.unavailable);
          setOpen(true);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, itemLang, slotFilter, shouldFetchMounts, t.autocomplete.unavailable]);

  const visibleResults = useMemo(() => {
    const filtered =
      slotFilter && !ignoreFilter
        ? rawResults.filter((item) =>
            matchesSlotType(slotFilter, item.type?.name, item._fromMounts)
          )
        : rawResults;
    return filtered.slice(0, 12);
  }, [rawResults, slotFilter, ignoreFilter]);

  const pick = (item: SlotItem) => {
    onSelect(item);
    setQuery("");
    setRawResults([]);
    setIgnoreFilter(false);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 text-muted-foreground pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => query.trim().length >= 2 && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder ?? t.build.addSlotPlaceholder}
          className="w-full pl-9 pr-8 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        {loading && (
          <Loader2
            size={15}
            className="absolute right-3 animate-spin text-muted-foreground"
          />
        )}
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden max-h-72 overflow-y-auto">
          {slotFilter && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-muted/50 border-b border-border text-[11px] text-muted-foreground">
              <span>
                {ignoreFilter
                  ? t.autocomplete.showAllTypes
                  : t.autocomplete.strictFilter.replace("{slot}", slotLabel)}
              </span>
              <button
                type="button"
                onClick={() => setIgnoreFilter((v) => !v)}
                className="text-primary hover:underline font-medium shrink-0"
              >
                {ignoreFilter
                  ? t.autocomplete.strictFilter.replace("{slot}", slotLabel)
                  : t.autocomplete.showAllTypes}
              </button>
            </div>
          )}

          {error && (
            <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border">
              {error}
            </div>
          )}

          {!loading && visibleResults.length === 0 && !error && slotFilter && !ignoreFilter && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              {t.autocomplete.noMatchForSlot.replace("{slot}", slotLabel)}
            </div>
          )}

          {visibleResults.map((item) => (
            <button
              key={`${item._fromMounts ? "m" : "e"}-${item.ankama_id}`}
              type="button"
              onClick={() =>
                pick({
                  name: item.name,
                  ankamaId: item.ankama_id,
                  iconUrl: item.image_urls?.icon ?? item.image_urls?.sd,
                })
              }
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
            >
              {item.image_urls?.icon && (
                <img
                  src={item.image_urls.icon}
                  alt=""
                  className="w-7 h-7 object-contain rounded shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{item.name}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {item.type?.name ?? (item._fromMounts ? "Mount" : "Item")}
                  {typeof item.level === "number"
                    ? ` · ${t.common.level} ${item.level}`
                    : ""}
                </div>
              </div>
            </button>
          ))}

          {!loading && (
            <button
              type="button"
              onClick={() => pick({ name: query.trim() })}
              className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs text-primary hover:bg-muted border-t border-border transition-colors"
            >
              <Plus size={14} />
              <span>
                {t.autocomplete.useCustom}: &ldquo;{query.trim()}&rdquo;
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}