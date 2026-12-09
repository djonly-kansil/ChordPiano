export const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
export const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"] as const;

export type Accidental = "sharp" | "flat";
export type ScaleKind = "major" | "natural-minor";
export type HarmonyKind = "triad" | "seventh";

/** Inclusive sounding range: C1 (24) through B7 (107). C4 = 60, A4 = 69. */
export const MIDI_C1 = 24;
export const MIDI_B7 = 107;
export const MIDDLE_C = 60;

export const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;
export const NATURAL_MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10] as const;

const BLACK = new Set([1, 3, 6, 8, 10]);

export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function scientificOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** MIDI number of C in the given scientific octave. C4 → 60. */
export function octaveStartMidi(octave: number): number {
  return (octave + 1) * 12;
}

export function noteName(midi: number, accidental: Accidental = "sharp"): string {
  const names = accidental === "flat" ? FLAT_NAMES : SHARP_NAMES;
  return `${names[pitchClass(midi)]}${scientificOctave(midi)}`;
}

export function pcName(pc: number, accidental: Accidental = "sharp"): string {
  const names = accidental === "flat" ? FLAT_NAMES : SHARP_NAMES;
  return names[pitchClass(pc)];
}

/** Equal temperament, A4 = 440 Hz. */
export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function isBlackKey(midi: number): boolean {
  return BLACK.has(pitchClass(midi));
}

export function clampMidi(midi: number): number {
  return Math.max(0, Math.min(127, Math.round(midi)));
}

export function scaleSteps(scale: ScaleKind): readonly number[] {
  return scale === "major" ? MAJOR_STEPS : NATURAL_MINOR_STEPS;
}

export function inPianoRange(midi: number): boolean {
  return midi >= MIDI_C1 && midi <= MIDI_B7;
}
