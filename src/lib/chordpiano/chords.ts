import { pcName, pitchClass, scaleSteps, type Accidental, type HarmonyKind, type ScaleKind } from "./notes.ts";

export type ChordType = {
  id: string;
  name: string;
  /** Suffix glued to the root, e.g. "m7". Major is empty. */
  symbol: string;
  intervals: readonly number[];
  formula: string;
  category: string;
};

export const CHORD_TYPES: readonly ChordType[] = [
  { id: "maj", name: "Major", symbol: "", intervals: [0, 4, 7], formula: "1, 3, 5", category: "Triad" },
  { id: "min", name: "Minor", symbol: "m", intervals: [0, 3, 7], formula: "1, b3, 5", category: "Triad" },
  { id: "dim", name: "Diminished", symbol: "dim", intervals: [0, 3, 6], formula: "1, b3, b5", category: "Triad" },
  { id: "aug", name: "Augmented", symbol: "aug", intervals: [0, 4, 8], formula: "1, 3, #5", category: "Triad" },
  { id: "sus2", name: "Sus2", symbol: "sus2", intervals: [0, 2, 7], formula: "1, 2, 5", category: "Suspended" },
  { id: "sus4", name: "Sus4", symbol: "sus4", intervals: [0, 5, 7], formula: "1, 4, 5", category: "Suspended" },
  { id: "maj7", name: "Major 7", symbol: "maj7", intervals: [0, 4, 7, 11], formula: "1, 3, 5, 7", category: "Seventh" },
  { id: "min7", name: "Minor 7", symbol: "m7", intervals: [0, 3, 7, 10], formula: "1, b3, 5, b7", category: "Seventh" },
  { id: "7", name: "Dominant 7", symbol: "7", intervals: [0, 4, 7, 10], formula: "1, 3, 5, b7", category: "Seventh" },
  { id: "dim7", name: "Diminished 7", symbol: "dim7", intervals: [0, 3, 6, 9], formula: "1, b3, b5, bb7", category: "Seventh" },
  { id: "m7b5", name: "Half Diminished", symbol: "m7b5", intervals: [0, 3, 6, 10], formula: "1, b3, b5, b7", category: "Seventh" },
  { id: "minmaj7", name: "Minor Major 7", symbol: "m(maj7)", intervals: [0, 3, 7, 11], formula: "1, b3, 5, 7", category: "Seventh" },
  { id: "aug7", name: "Augmented 7", symbol: "aug7", intervals: [0, 4, 8, 10], formula: "1, 3, #5, b7", category: "Seventh" },
  { id: "7sus4", name: "7 Sus4", symbol: "7sus4", intervals: [0, 5, 7, 10], formula: "1, 4, 5, b7", category: "Seventh" },
  { id: "6", name: "Sixth", symbol: "6", intervals: [0, 4, 7, 9], formula: "1, 3, 5, 6", category: "Sixth" },
  { id: "m6", name: "Minor Sixth", symbol: "m6", intervals: [0, 3, 7, 9], formula: "1, b3, 5, 6", category: "Sixth" },
  { id: "add9", name: "Add9", symbol: "add9", intervals: [0, 4, 7, 14], formula: "1, 3, 5, 9", category: "Added" },
  { id: "madd9", name: "Minor Add9", symbol: "madd9", intervals: [0, 3, 7, 14], formula: "1, b3, 5, 9", category: "Added" },
  { id: "9", name: "Dominant 9", symbol: "9", intervals: [0, 4, 7, 10, 14], formula: "1, 3, 5, b7, 9", category: "Extended" },
  { id: "maj9", name: "Major 9", symbol: "maj9", intervals: [0, 4, 7, 11, 14], formula: "1, 3, 5, 7, 9", category: "Extended" },
  { id: "m9", name: "Minor 9", symbol: "m9", intervals: [0, 3, 7, 10, 14], formula: "1, b3, 5, b7, 9", category: "Extended" },
  { id: "7b9", name: "Dominant 7 Flat 9", symbol: "7b9", intervals: [0, 4, 7, 10, 13], formula: "1, 3, 5, b7, b9", category: "Extended" },
  { id: "7#9", name: "Dominant 7 Sharp 9", symbol: "7#9", intervals: [0, 4, 7, 10, 15], formula: "1, 3, 5, b7, #9", category: "Extended" },
  { id: "11", name: "Dominant 11", symbol: "11", intervals: [0, 4, 7, 10, 14, 17], formula: "1, 3, 5, b7, 9, 11", category: "Extended" },
  { id: "m11", name: "Minor 11", symbol: "m11", intervals: [0, 3, 7, 10, 14, 17], formula: "1, b3, 5, b7, 9, 11", category: "Extended" },
  { id: "13", name: "Dominant 13", symbol: "13", intervals: [0, 4, 7, 10, 14, 21], formula: "1, 3, 5, b7, 9, 13", category: "Extended" },
  { id: "maj13", name: "Major 13", symbol: "maj13", intervals: [0, 4, 7, 11, 14, 21], formula: "1, 3, 5, 7, 9, 13", category: "Extended" },
  { id: "69", name: "Six Nine", symbol: "6/9", intervals: [0, 4, 7, 9, 14], formula: "1, 3, 5, 6, 9", category: "Added" },
];

const BY_ID = new Map(CHORD_TYPES.map((chord) => [chord.id, chord]));

const MAJOR_TRIAD = ["maj", "min", "min", "maj", "maj", "min", "dim"] as const;
const MINOR_TRIAD = ["min", "dim", "maj", "min", "min", "maj", "maj"] as const;
const MAJOR_SEVENTH = ["maj7", "min7", "min7", "maj7", "7", "min7", "m7b5"] as const;
const MINOR_SEVENTH = ["min7", "m7b5", "maj7", "min7", "min7", "maj7", "7"] as const;
const ROMAN_MAJOR = ["I", "ii", "iii", "IV", "V", "vi", "vii°"] as const;
const ROMAN_MINOR = ["i", "ii°", "III", "iv", "v", "VI", "VII"] as const;
const ROMAN_MAJOR_7 = ["Imaj7", "ii7", "iii7", "IVmaj7", "V7", "vi7", "viiø7"] as const;
const ROMAN_MINOR_7 = ["i7", "iiø7", "IIImaj7", "iv7", "v7", "VImaj7", "VII7"] as const;

export type DiatonicSlot = {
  degree: number;
  roman: string;
  rootPc: number;
  typeId: string;
  /** Semitone offset from the tonic, used to place the chord on a key. */
  scaleStep: number;
};

export type ResolvedChord = {
  rootPc: number;
  type: ChordType;
  pitchClasses: number[];
  symbol: string;
  fullName: string;
};

export function getChordType(id: string): ChordType | undefined {
  return BY_ID.get(id);
}

export function requireChordType(id: string): ChordType {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown chord type: ${id}`);
  return found;
}

export function chordCategories(): string[] {
  const seen: string[] = [];
  for (const chord of CHORD_TYPES) {
    if (!seen.includes(chord.category)) seen.push(chord.category);
  }
  return seen;
}

export function chordSymbol(rootPc: number, type: ChordType, accidental: Accidental = "sharp"): string {
  return `${pcName(rootPc, accidental)}${type.symbol}`;
}

export function chordFullName(rootPc: number, type: ChordType, accidental: Accidental = "sharp"): string {
  return `${pcName(rootPc, accidental)} ${type.name}`;
}

export function chordPitchClasses(rootPc: number, intervals: readonly number[]): number[] {
  return intervals.map((interval) => pitchClass(rootPc + interval));
}

export function resolveChord(rootPc: number, typeId: string, accidental: Accidental = "sharp"): ResolvedChord {
  const type = requireChordType(typeId);
  const pc = pitchClass(rootPc);
  return {
    rootPc: pc,
    type,
    pitchClasses: chordPitchClasses(pc, type.intervals),
    symbol: chordSymbol(pc, type, accidental),
    fullName: chordFullName(pc, type, accidental),
  };
}

/** Move a chord's root by `semitones` without changing its quality. */
export function transposeChord(rootPc: number, typeId: string, semitones: number, accidental: Accidental = "sharp"): ResolvedChord {
  return resolveChord(pitchClass(rootPc + semitones), typeId, accidental);
}

export function diatonicSlots(keyRoot: number, scale: ScaleKind, harmony: HarmonyKind): DiatonicSlot[] {
  const steps = scaleSteps(scale);
  const qualities = harmony === "triad"
    ? scale === "major" ? MAJOR_TRIAD : MINOR_TRIAD
    : scale === "major" ? MAJOR_SEVENTH : MINOR_SEVENTH;
  const romans = harmony === "triad"
    ? scale === "major" ? ROMAN_MAJOR : ROMAN_MINOR
    : scale === "major" ? ROMAN_MAJOR_7 : ROMAN_MINOR_7;
  return steps.map((step, degree) => ({
    degree,
    roman: romans[degree] ?? String(degree + 1),
    rootPc: pitchClass(keyRoot + step),
    typeId: qualities[degree] ?? "maj",
    scaleStep: step,
  }));
}

export function chordsWithRoot(rootPc: number, accidental: Accidental = "sharp"): ResolvedChord[] {
  return CHORD_TYPES.map((type) => resolveChord(rootPc, type.id, accidental));
}

/** Chords that contain `pc` but are not rooted on it. */
export function chordsContaining(pc: number, accidental: Accidental = "sharp"): ResolvedChord[] {
  const target = pitchClass(pc);
  const found: ResolvedChord[] = [];
  for (let root = 0; root < 12; root += 1) {
    if (root === target) continue;
    for (const type of CHORD_TYPES) {
      const chord = resolveChord(root, type.id, accidental);
      if (chord.pitchClasses.includes(target)) found.push(chord);
    }
  }
  return found;
}

export function favoriteId(rootPc: number, typeId: string): string {
  return `${pitchClass(rootPc)}:${typeId}`;
}
