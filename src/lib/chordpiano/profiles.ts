import { APP_META } from "./app-meta.ts";
import {
  assignManual,
  copyOctave,
  generateOctaveMapping,
  getMapping,
  resetOctave,
  updateVoicing,
  type KeyMapping,
  type MappingTable,
} from "./mapping.ts";
import type { Accidental, HarmonyKind, ScaleKind } from "./notes.ts";

export type Profile = {
  id: string;
  name: string;
  keyRoot: number;
  scale: ScaleKind;
  harmony: HarmonyKind;
  mappings: MappingTable;
  updatedAt: number;
};

export type Settings = {
  theme: "dark" | "light";
  accidental: Accidental;
  volume: number;
  sustain: boolean;
  activeProfileId: string;
  viewOctave: number;
  favorites: string[];
};

export type BackupFile = {
  app: "ChordPiano";
  schema: 1;
  version: string;
  exportedAt: number;
  profiles: Profile[];
  activeProfileId: string;
  favorites: string[];
  settings: Pick<Settings, "theme" | "accidental" | "volume" | "sustain" | "viewOctave">;
};

const SCALES = new Set<ScaleKind>(["major", "natural-minor"]);
const HARMONIES = new Set<HarmonyKind>(["triad", "seventh"]);

export function createProfile(input: {
  name: string;
  keyRoot: number;
  scale: ScaleKind;
  harmony: HarmonyKind;
  octaves?: number[];
  id?: string;
  now?: number;
}): Profile {
  let mappings: MappingTable = {};
  for (const octave of input.octaves ?? [3, 4, 5]) {
    mappings = generateOctaveMapping(mappings, octave, input.keyRoot, input.scale, input.harmony);
  }
  return {
    id: input.id ?? crypto.randomUUID(),
    name: input.name.trim() || "Profil",
    keyRoot: ((input.keyRoot % 12) + 12) % 12,
    scale: input.scale,
    harmony: input.harmony,
    mappings,
    updatedAt: input.now ?? Date.now(),
  };
}

export function defaultSettings(activeProfileId: string): Settings {
  return {
    theme: "dark",
    accidental: "sharp",
    volume: 0.85,
    sustain: false,
    activeProfileId,
    viewOctave: 4,
    favorites: [],
  };
}

export function touchProfile(profile: Profile, patch: Partial<Profile>, now = Date.now()): Profile {
  return { ...profile, ...patch, id: profile.id, updatedAt: now };
}

export function withMappings(profile: Profile, mappings: MappingTable, now = Date.now()): Profile {
  return { ...profile, mappings, updatedAt: now };
}

export function exportBackup(input: {
  profiles: Profile[];
  activeProfileId: string;
  favorites: string[];
  settings: Settings;
  now?: number;
}): string {
  const file: BackupFile = {
    app: "ChordPiano",
    schema: 1,
    version: APP_META.version,
    exportedAt: input.now ?? Date.now(),
    profiles: input.profiles,
    activeProfileId: input.activeProfileId,
    favorites: input.favorites,
    settings: {
      theme: input.settings.theme,
      accidental: input.settings.accidental,
      volume: input.settings.volume,
      sustain: input.settings.sustain,
      viewOctave: input.settings.viewOctave,
    },
  };
  return JSON.stringify(file, null, 2);
}

function isMapping(value: unknown): value is KeyMapping {
  if (!value || typeof value !== "object") return false;
  const mapping = value as Partial<KeyMapping>;
  return (
    typeof mapping.midi === "number" &&
    typeof mapping.rootPc === "number" &&
    typeof mapping.typeId === "string" &&
    typeof mapping.inversion === "number" &&
    typeof mapping.octaveShift === "number" &&
    (mapping.status === "auto" || mapping.status === "manual")
  );
}

function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<Profile>;
  if (typeof profile.id !== "string" || typeof profile.name !== "string") return false;
  if (typeof profile.keyRoot !== "number") return false;
  if (!SCALES.has(profile.scale as ScaleKind)) return false;
  if (!HARMONIES.has(profile.harmony as HarmonyKind)) return false;
  if (!profile.mappings || typeof profile.mappings !== "object") return false;
  return Object.values(profile.mappings).every(isMapping);
}

export function parseBackup(raw: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("File JSON tidak valid.");
  }
  if (!data || typeof data !== "object") throw new Error("Cadangan tidak dikenali.");
  const backup = data as Partial<BackupFile>;
  if (!Array.isArray(backup.profiles) || backup.profiles.length === 0 || !backup.profiles.every(isProfile)) {
    throw new Error("Cadangan tidak berisi profil ChordPiano.");
  }
  const profiles = backup.profiles;
  const active = profiles.some((profile) => profile.id === backup.activeProfileId)
    ? (backup.activeProfileId as string)
    : profiles[0]!.id;
  const settings = backup.settings ?? {
    theme: "dark" as const,
    accidental: "sharp" as const,
    volume: 0.85,
    sustain: false,
    viewOctave: 4,
  };
  return {
    app: "ChordPiano",
    schema: 1,
    version: typeof backup.version === "string" ? backup.version : APP_META.version,
    exportedAt: typeof backup.exportedAt === "number" ? backup.exportedAt : Date.now(),
    profiles,
    activeProfileId: active,
    favorites: Array.isArray(backup.favorites) ? backup.favorites.filter((item) => typeof item === "string") : [],
    settings: {
      theme: settings.theme === "light" ? "light" : "dark",
      accidental: settings.accidental === "flat" ? "flat" : "sharp",
      volume: typeof settings.volume === "number" ? Math.min(1, Math.max(0, settings.volume)) : 0.85,
      sustain: Boolean(settings.sustain),
      viewOctave: typeof settings.viewOctave === "number" ? Math.min(6, Math.max(1, settings.viewOctave)) : 4,
    },
  };
}

export function activeProfile(profiles: Profile[], id: string): Profile {
  return profiles.find((profile) => profile.id === id) ?? profiles[0]!;
}

export const profileEdits = {
  generate(profile: Profile, octave: number): Profile {
    return withMappings(
      profile,
      generateOctaveMapping(profile.mappings, octave, profile.keyRoot, profile.scale, profile.harmony),
    );
  },
  assign(profile: Profile, midi: number, rootPc: number, typeId: string): Profile {
    return withMappings(profile, assignManual(profile.mappings, midi, rootPc, typeId));
  },
  voice(profile: Profile, midi: number, patch: Partial<Pick<KeyMapping, "inversion" | "octaveShift">>): Profile {
    return withMappings(profile, updateVoicing(profile.mappings, midi, patch));
  },
  clear(profile: Profile, midi: number): Profile {
    const next = { ...profile.mappings };
    delete next[String(midi)];
    return withMappings(profile, next);
  },
  resetOctave(profile: Profile, octave: number): Profile {
    return withMappings(profile, resetOctave(profile.mappings, octave));
  },
  copyOctave(profile: Profile, fromOctave: number, toOctave: number): Profile {
    return withMappings(profile, copyOctave(profile.mappings, fromOctave, toOctave));
  },
  setKey(profile: Profile, keyRoot: number, scale: ScaleKind, harmony: HarmonyKind): Profile {
    return touchProfile(profile, { keyRoot, scale, harmony });
  },
};

export function readMapped(profile: Profile, midi: number): KeyMapping | undefined {
  return getMapping(profile.mappings, midi);
}
