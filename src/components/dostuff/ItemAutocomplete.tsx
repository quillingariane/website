"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import type { SlotItem } from "@/lib/dostuff/types";
import { useDoStuff } from "./DoStuffContext";

interface DofusDudeResult {
  ankama_id: number;
  name: string;
  level?: number;
  type?: { name?: string };
  image_urls?: { icon?: string; sd?: string };
}

interface ItemAutocompleteProps {
  placeholder?: string;
  onSelect: (item: SlotItem) => void;
}

export default function ItemAutocomplete({
  placeholder,
  onSelect,
}: ItemAutocompleteProps) {
  const { itemLang, t } = useDoStuff();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DofusDudeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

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
      setResults([]);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `https://api.dofusdu.de/dofus3/v1/${itemLang}/items/equipment/search?query=${encodeURIComponent(
            q
          )}&limit=10`,
          { signal: controller.signal }
        );
        if (res.status === 404) {
          setResults([]);
          setOpen(true);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as DofusDudeResult[];
        setResults(Array.isArray(data) ? data : []);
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
  }, [query, itemLang, t.autocomplete.unavailable]);

  const pick = (item: SlotItem) => {
    onSelect(item);
    setQuery("");
    setResults([]);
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
          {error && (
            <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border">
              {error}
            </div>
          )}

          {results.map((item) => (
            <button
              key={item.ankama_id}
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
                  {item.type?.name ?? "Item"}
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