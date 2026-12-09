import { createProfile, defaultSettings, type Profile, type Settings } from "./profiles.ts";

export const DB_NAME = "chordpiano";
export const DB_VERSION = 1;
const LOCAL_KEY = "chordpiano.snapshot";

export type Snapshot = {
  schema: 1;
  profiles: Profile[];
  settings: Settings;
};

export function createInitialSnapshot(now = Date.now()): Snapshot {
  const profile = createProfile({
    name: "C Major",
    keyRoot: 0,
    scale: "major",
    harmony: "triad",
    octaves: [3, 4, 5],
    now,
  });
  return { schema: 1, profiles: [profile], settings: defaultSettings(profile.id) };
}

/** Keep user data when a future schema arrives. Unknown versions fall back rather than wiping. */
export function migrateSnapshot(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<Snapshot>;
  if (!Array.isArray(data.profiles) || data.profiles.length === 0) return null;
  if (data.schema !== 1 && data.schema !== undefined) {
    const loose = data.profiles.filter((profile) => profile && typeof profile.id === "string");
    if (loose.length === 0) return null;
    const settings = data.settings ?? defaultSettings(loose[0]!.id);
    return { schema: 1, profiles: loose as Profile[], settings: { ...defaultSettings(loose[0]!.id), ...settings } };
  }
  const settings = data.settings ?? defaultSettings(data.profiles[0]!.id);
  return {
    schema: 1,
    profiles: data.profiles,
    settings: { ...defaultSettings(data.profiles[0]!.id), ...settings },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB gagal dibuka"));
  });
}

function idbGet(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readonly");
    const request = tx.objectStore("kv").get("snapshot");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbSet(db: IDBDatabase, snapshot: Snapshot): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(snapshot, "snapshot");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function readLocalSnapshot(): Snapshot | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) return null;
  try {
    return migrateSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeLocalSnapshot(snapshot: Snapshot): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(LOCAL_KEY, JSON.stringify(snapshot));
}

export async function loadSnapshot(): Promise<Snapshot> {
  const local = readLocalSnapshot();
  if (typeof indexedDB === "undefined") return local ?? createInitialSnapshot();
  try {
    const db = await openDb();
    const stored = migrateSnapshot(await idbGet(db));
    db.close();
    if (stored) return stored;
  } catch {
    if (local) return local;
  }
  const initial = local ?? createInitialSnapshot();
  await saveSnapshot(initial);
  return initial;
}

export async function saveSnapshot(snapshot: Snapshot): Promise<void> {
  writeLocalSnapshot(snapshot);
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openDb();
    await idbSet(db, snapshot);
    db.close();
  } catch {
    /* localStorage mirror still holds the data */
  }
}
