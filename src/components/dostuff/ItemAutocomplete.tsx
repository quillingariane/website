"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { SlotItem } from "@/lib/dostuff/types";

interface DofusDudeResult {
  ankama_id: number;
  name: string;
  level?: number;
  type?: { name?: string };
  image_urls?: { icon?: string; sd?: string };
}

interface ItemAutocompleteProps {
  placeholder?: string;
  includeMounts?: boolean;
  onSelect: (item: SlotItem) => void;
}

export default function ItemAutocomplete({
  placeholder = "Rechercher un item Dofus 3...",
  includeMounts = false,
  onSelect,
}: ItemAutocompleteProps) {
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
        const urls = [
            `https://api.dofusdu.de/dofus3/v1/fr/items/equipment/search?query=${encodeURIComponent(q)}&limit=8`,
        ];
        if (includeMounts) {
            urls.push(
            `https://api.dofusdu.de/dofus3/v1/fr/mounts/search?query=${encodeURIComponent(q)}&limit=5`
            );
        }

        const settled = await Promise.allSettled(
            urls.map(async (u) => {
            const res = await fetch(u, { signal: controller.signal });
            if (res.status === 404) return [] as DofusDudeResult[];
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return (await res.json()) as DofusDudeResult[];
            })
        );

        const combined = settled
            .filter((r): r is PromiseFulfilledResult<DofusDudeResult[]> => r.status === "fulfilled")
            .flatMap((r) => (Array.isArray(r.value) ? r.value : []))
            .slice(0, 10);

        if (combined.length === 0 && settled.every((r) => r.status === "rejected")) {
            setError("Recherche indisponible");
        } else {
            setResults(combined);
            setError(null);
        }
        setOpen(true);
        } catch (err) {
        if ((err as Error).name !== "AbortError") {
            setError("Recherche indisponible");
        }
        } finally {
        setLoading(false);
        }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, includeMounts]);

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search size={16} className="absolute left-3 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="w-full pl-9 pr-9 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        {loading && (
          <Loader2 size={16} className="absolute right-3 animate-spin text-muted-foreground" />
        )}
      </div>

      {open && (results.length > 0 || error) && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden max-h-72 overflow-y-auto">
          {error ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">{error}</div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.ankama_id}-${item.name}`}
                type="button"
                onClick={() => {
                  onSelect({
                    name: item.name,
                    ankamaId: item.ankama_id,
                    iconUrl: item.image_urls?.icon ?? item.image_urls?.sd,
                  });
                  setQuery("");
                  setResults([]);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
              >
                {item.image_urls?.icon && (
                  <img
                    src={item.image_urls.icon}
                    alt=""
                    className="w-7 h-7 object-contain rounded"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{item.name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {item.type?.name ?? "Monture"}
                    {typeof item.level === "number" ? ` · Niv. ${item.level}` : ""}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}