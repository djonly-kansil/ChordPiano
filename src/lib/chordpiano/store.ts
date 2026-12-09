import { create } from "zustand";
import { favoriteId } from "./chords.ts";
import type { AppMode } from "./block.ts";
import {
  activeProfile,
  createProfile,
  exportBackup,
  parseBackup,
  profileEdits,
  type BackupFile,
  type Profile,
  type Settings,
} from "./profiles.ts";
import { loadSnapshot, saveSnapshot, type Snapshot } from "./storage.ts";
import type { Accidental, HarmonyKind, ScaleKind } from "./notes.ts";

export type ConfirmKind =
  | { kind: "reset-octave" }
  | { kind: "delete-profile"; id: string }
  | { kind: "restore"; backup: BackupFile };

type PianoStore = {
  ready: boolean;
  mode: AppMode;
  profiles: Profile[];
  settings: Settings;
  armed: { rootPc: number; typeId: string } | null;
  selectedMidi: number | null;
  explorerMidi: number | null;
  notice: string | null;
  libraryQuery: string;
  libraryCategory: string;
  favoritesOnly: boolean;
  settingsOpen: boolean;
  confirm: ConfirmKind | null;
  copyTarget: number;
  hydrate: () => Promise<void>;
  setMode: (mode: AppMode) => void;
  setTheme: (theme: Settings["theme"]) => void;
  setAccidental: (accidental: Accidental) => void;
  setVolume: (volume: number) => void;
  setSustain: (sustain: boolean) => void;
  setViewOctave: (octave: number) => void;
  setLibraryQuery: (query: string) => void;
  setLibraryCategory: (category: string) => void;
  setFavoritesOnly: (value: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setCopyTarget: (octave: number) => void;
  armChord: (rootPc: number, typeId: string) => void;
  clearArmed: () => void;
  selectMidi: (midi: number | null) => void;
  setExplorerMidi: (midi: number | null) => void;
  notify: (message: string) => void;
  toggleFavorite: (rootPc: number, typeId: string) => void;
  updateActive: (recipe: (profile: Profile) => Profile) => void;
  setKeyContext: (keyRoot: number, scale: ScaleKind, harmony: HarmonyKind) => void;
  createNamedProfile: (input: { name: string; keyRoot: number; scale: ScaleKind; harmony: HarmonyKind; generate: boolean }) => void;
  renameActive: (name: string) => void;
  duplicateActive: () => void;
  deleteProfile: (id: string) => void;
  switchProfile: (id: string) => void;
  ask: (confirm: ConfirmKind) => void;
  dismissConfirm: () => void;
  runConfirm: () => void;
  exportJson: () => string;
  restoreBackup: (backup: BackupFile) => void;
};

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave(get: () => PianoStore): void {
  const { ready, profiles, settings } = get();
  if (!ready) return;
  if (saveTimer) clearTimeout(saveTimer);
  const snapshot: Snapshot = { schema: 1, profiles, settings };
  saveTimer = setTimeout(() => {
    void saveSnapshot(snapshot);
  }, 180);
}

function patchActive(get: () => PianoStore, set: (partial: Partial<PianoStore>) => void, recipe: (profile: Profile) => Profile): void {
  const { profiles, settings } = get();
  const current = activeProfile(profiles, settings.activeProfileId);
  const next = recipe(current);
  set({
    profiles: profiles.map((profile) => (profile.id === current.id ? next : profile)),
  });
  scheduleSave(get);
}

export const usePiano = create<PianoStore>((set, get) => ({
  ready: false,
  mode: "piano",
  profiles: [],
  settings: {
    theme: "dark",
    accidental: "sharp",
    volume: 0.85,
    sustain: false,
    activeProfileId: "",
    viewOctave: 4,
    favorites: [],
  },
  armed: null,
  selectedMidi: null,
  explorerMidi: null,
  notice: null,
  libraryQuery: "",
  libraryCategory: "Semua",
  favoritesOnly: false,
  settingsOpen: false,
  confirm: null,
  copyTarget: 5,

  async hydrate() {
    if (get().ready) return;
    const snapshot = await loadSnapshot();
    const active = activeProfile(snapshot.profiles, snapshot.settings.activeProfileId);
    set({
      ready: true,
      profiles: snapshot.profiles,
      settings: { ...snapshot.settings, activeProfileId: active.id },
    });
  },

  setMode(mode) {
    set({ mode, notice: null });
  },
  setTheme(theme) {
    set({ settings: { ...get().settings, theme } });
    scheduleSave(get);
  },
  setAccidental(accidental) {
    set({ settings: { ...get().settings, accidental } });
    scheduleSave(get);
  },
  setVolume(volume) {
    set({ settings: { ...get().settings, volume } });
    scheduleSave(get);
  },
  setSustain(sustain) {
    set({ settings: { ...get().settings, sustain } });
    scheduleSave(get);
  },
  setViewOctave(octave) {
    const viewOctave = Math.min(6, Math.max(1, octave));
    set({ settings: { ...get().settings, viewOctave }, copyTarget: Math.min(6, viewOctave + 1) });
    scheduleSave(get);
  },
  setLibraryQuery(libraryQuery) {
    set({ libraryQuery });
  },
  setLibraryCategory(libraryCategory) {
    set({ libraryCategory });
  },
  setFavoritesOnly(favoritesOnly) {
    set({ favoritesOnly });
  },
  setSettingsOpen(settingsOpen) {
    set({ settingsOpen });
  },
  setCopyTarget(copyTarget) {
    set({ copyTarget });
  },
  armChord(rootPc, typeId) {
    set({ armed: { rootPc, typeId } });
  },
  clearArmed() {
    set({ armed: null });
  },
  selectMidi(selectedMidi) {
    set({ selectedMidi });
  },
  setExplorerMidi(explorerMidi) {
    set({ explorerMidi });
  },
  notify(message) {
    if (noticeTimer) clearTimeout(noticeTimer);
    set({ notice: message });
    noticeTimer = setTimeout(() => {
      if (get().notice === message) set({ notice: null });
    }, 2200);
  },
  toggleFavorite(rootPc, typeId) {
    const id = favoriteId(rootPc, typeId);
    const favorites = get().settings.favorites.includes(id)
      ? get().settings.favorites.filter((item) => item !== id)
      : [...get().settings.favorites, id];
    set({ settings: { ...get().settings, favorites } });
    scheduleSave(get);
  },
  updateActive(recipe) {
    patchActive(get, set, recipe);
  },
  setKeyContext(keyRoot, scale, harmony) {
    patchActive(get, set, (profile) => profileEdits.setKey(profile, keyRoot, scale, harmony));
  },
  createNamedProfile(input) {
    const profile = createProfile({
      name: input.name,
      keyRoot: input.keyRoot,
      scale: input.scale,
      harmony: input.harmony,
      octaves: input.generate ? [3, 4, 5] : [],
    });
    set({
      profiles: [...get().profiles, profile],
      settings: { ...get().settings, activeProfileId: profile.id },
    });
    scheduleSave(get);
  },
  renameActive(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    patchActive(get, set, (profile) => ({ ...profile, name: trimmed, updatedAt: Date.now() }));
  },
  duplicateActive() {
    const current = activeProfile(get().profiles, get().settings.activeProfileId);
    const copy = createProfile({
      name: `${current.name} salinan`,
      keyRoot: current.keyRoot,
      scale: current.scale,
      harmony: current.harmony,
      octaves: [],
    });
    copy.mappings = structuredClone(current.mappings);
    set({
      profiles: [...get().profiles, copy],
      settings: { ...get().settings, activeProfileId: copy.id },
    });
    scheduleSave(get);
  },
  deleteProfile(id) {
    const profiles = get().profiles.filter((profile) => profile.id !== id);
    if (profiles.length === 0) return;
    const activeProfileId = get().settings.activeProfileId === id ? profiles[0]!.id : get().settings.activeProfileId;
    set({ profiles, settings: { ...get().settings, activeProfileId }, confirm: null });
    scheduleSave(get);
  },
  switchProfile(id) {
    if (!get().profiles.some((profile) => profile.id === id)) return;
    set({ settings: { ...get().settings, activeProfileId: id }, armed: null, selectedMidi: null });
    scheduleSave(get);
  },
  ask(confirm) {
    set({ confirm });
  },
  dismissConfirm() {
    set({ confirm: null });
  },
  runConfirm() {
    const confirm = get().confirm;
    if (!confirm) return;
    if (confirm.kind === "reset-octave") {
      const octave = get().settings.viewOctave;
      patchActive(get, set, (profile) => profileEdits.resetOctave(profile, octave));
      set({ confirm: null, selectedMidi: null });
      get().notify(`Oktaf ${octave} dikosongkan.`);
      return;
    }
    if (confirm.kind === "delete-profile") {
      get().deleteProfile(confirm.id);
      return;
    }
    get().restoreBackup(confirm.backup);
  },
  exportJson() {
    const { profiles, settings } = get();
    return exportBackup({
      profiles,
      activeProfileId: settings.activeProfileId,
      favorites: settings.favorites,
      settings,
    });
  },
  restoreBackup(backup) {
    set({
      profiles: backup.profiles,
      settings: {
        ...get().settings,
        ...backup.settings,
        favorites: backup.favorites,
        activeProfileId: backup.activeProfileId,
      },
      confirm: null,
      armed: null,
      selectedMidi: null,
    });
    scheduleSave(get);
    get().notify("Cadangan dipulihkan.");
  },
}));

export function currentProfile(state: Pick<PianoStore, "profiles" | "settings">): Profile | undefined {
  if (state.profiles.length === 0) return undefined;
  return activeProfile(state.profiles, state.settings.activeProfileId);
}
