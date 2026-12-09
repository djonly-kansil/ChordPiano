import { clampMidi, noteName, pitchClass, type Accidental } from "./notes.ts";

export function inversionCount(toneCount: number): number {
  return Math.max(1, toneCount);
}

export function normalizeInversion(inversion: number, toneCount: number): number {
  if (toneCount <= 0) return 0;
  return ((inversion % toneCount) + toneCount) % toneCount;
}

export function inversionLabel(inversion: number, toneCount: number): string {
  const inv = normalizeInversion(inversion, toneCount);
  if (inv === 0) return "Root Position";
  if (inv === 1) return "First Inversion";
  if (inv === 2) return "Second Inversion";
  if (inv === 3) return "Third Inversion";
  return `Inversion ${inv}`;
}

/**
 * Close-position voicing. Inversion N lifts the lowest N chord tones up an octave
 * so the bass note and the MIDI registers actually change.
 * `octaveShift` then moves the whole voicing by octaves.
 */
export function voiceChord(
  rootMidi: number,
  intervals: readonly number[],
  inversion: number,
  octaveShift = 0,
): number[] {
  const count = intervals.length;
  if (count === 0) return [];
  const inv = normalizeInversion(inversion, count);
  const shift = octaveShift * 12;
  const notes = intervals.map((interval, index) => clampMidi(rootMidi + interval + (index < inv ? 12 : 0) + shift));
  notes.sort((a, b) => a - b);
  return notes;
}

/** Place the chord root in the same MIDI octave as the trigger key. */
export function rootMidiForTrigger(triggerMidi: number, rootPc: number): number {
  return Math.floor(triggerMidi / 12) * 12 + pitchClass(rootPc);
}

export function soundingNotes(
  triggerMidi: number,
  rootPc: number,
  intervals: readonly number[],
  inversion: number,
  octaveShift = 0,
): number[] {
  return voiceChord(rootMidiForTrigger(triggerMidi, rootPc), intervals, inversion, octaveShift);
}

export function formatNoteList(midis: readonly number[], accidental: Accidental = "sharp"): string {
  return midis.map((midi) => noteName(midi, accidental)).join(" – ");
}
