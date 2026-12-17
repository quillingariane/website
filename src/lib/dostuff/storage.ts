import { BuildRecord, BuildsCatalogV1, createEmptyProfile, ProfileV1 } from "./types";

const PROFILE_KEY = "dofstuff:v1:profile";
const IDB_NAME = "dofstuff_db";
const IDB_STORE = "builds";
const IDB_VERSION = 1;

export function loadProfile(): ProfileV1 {
  if (typeof window === "undefined") return createEmptyProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return createEmptyProfile();
    const parsed = JSON.parse(raw) as Partial<ProfileV1>;
    if (parsed.kind !== "dofstuff-profile" || parsed.schemaVersion !== 1) {
      return createEmptyProfile();
    }
    return {
      ...createEmptyProfile(),
      ...parsed,
      settings: { ...createEmptyProfile().settings, ...(parsed.settings ?? {}) },
      bank: { items: parsed.bank?.items ?? {} },
      pins: parsed.pins ?? {},
      slotOverrides: parsed.slotOverrides ?? {},
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
    };
  } catch {
    return createEmptyProfile();
  }
}

export function saveProfile(profile: ProfileV1): void {
  if (typeof window === "undefined") return;
  const next: ProfileV1 = { ...profile, exportedAt: new Date().toISOString() };
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
}

function openBuildsDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadBuilds(): Promise<BuildRecord[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return [];
  const db = await openBuildsDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const store = tx.objectStore(IDB_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as BuildRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBuilds(
  incoming: BuildRecord[],
  mode: "merge" | "replace-all" | "replace-source",
  source?: string
): Promise<BuildRecord[]> {
  const db = await openBuildsDB();
  const existing = mode === "replace-all" ? [] : await loadBuilds();

  let base = existing;
  if (mode === "replace-source" && source) {
    base = existing.filter((b) => b.source !== source);
  }

  const map = new Map<string, BuildRecord>();
  for (const b of base) map.set(b.id, b);
  for (const b of incoming) map.set(b.id, b);
  const merged = Array.from(map.values());

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const store = tx.objectStore(IDB_STORE);
    store.clear();
    for (const b of merged) store.put(b);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  if (navigator.storage?.persist) {
    void navigator.storage.persist().catch(() => {});
  }

  return merged;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function isValidBuildsCatalog(data: unknown): data is BuildsCatalogV1 {
  if (!data || typeof data !== "object") return false;
  const obj = data as Partial<BuildsCatalogV1>;
  return (
    obj.kind === "dofstuff-builds" &&
    obj.schemaVersion === 1 &&
    Array.isArray(obj.builds)
  );
}

export function isValidProfile(data: unknown): data is ProfileV1 {
  if (!data || typeof data !== "object") return false;
  const obj = data as Partial<ProfileV1>;
  return (
    obj.kind === "dofstuff-profile" &&
    obj.schemaVersion === 1 &&
    Array.isArray(obj.teams) &&
    !!obj.bank &&
    typeof obj.bank.items === "object"
  );
}