import { diatonicSlots } from "./chords.ts";
import { octaveStartMidi, type HarmonyKind, type ScaleKind } from "./notes.ts";

export type MapStatus = "auto" | "manual";

/** A chord assignment stored against an absolute MIDI note. C4 and C5 are different keys. */
export type KeyMapping = {
  midi: number;
  rootPc: number;
  typeId: string;
  inversion: number;
  octaveShift: number;
  status: MapStatus;
};

export type MappingTable = Record<string, KeyMapping>;

export function octaveBounds(octave: number): { start: number; end: number } {
  const start = octaveStartMidi(octave);
  return { start, end: start + 11 };
}

export function mappingKey(midi: number): string {
  return String(midi);
}

export function getMapping(table: MappingTable, midi: number): KeyMapping | undefined {
  return table[mappingKey(midi)];
}

/**
 * Writes the seven diatonic chords onto the piano keys that share each chord's
 * root inside one C–B octave. C major puts C on C, Dm on D, and so on.
 * G major puts G on G, Am on A, and C (IV) on C of that same octave.
 */
export function generateOctaveMapping(
  table: MappingTable,
  octave: number,
  keyRoot: number,
  scale: ScaleKind,
  harmony: HarmonyKind,
): MappingTable {
  const next: MappingTable = { ...table };
  const { start, end } = octaveBounds(octave);
  for (const slot of diatonicSlots(keyRoot, scale, harmony)) {
    const midi = start + slot.rootPc;
    if (midi < start || midi > end) continue;
    next[mappingKey(midi)] = {
      midi,
      rootPc: slot.rootPc,
      typeId: slot.typeId,
      inversion: 0,
      octaveShift: 0,
      status: "auto",
    };
  }
  return next;
}

export function assignManual(
  table: MappingTable,
  midi: number,
  rootPc: number,
  typeId: string,
  voicing?: { inversion: number; octaveShift: number },
): MappingTable {
  const prev = getMapping(table, midi);
  return {
    ...table,
    [mappingKey(midi)]: {
      midi,
      rootPc,
      typeId,
      inversion: voicing?.inversion ?? prev?.inversion ?? 0,
      octaveShift: voicing?.octaveShift ?? prev?.octaveShift ?? 0,
      status: "manual",
    },
  };
}

export function updateVoicing(
  table: MappingTable,
  midi: number,
  patch: Partial<Pick<KeyMapping, "inversion" | "octaveShift">>,
): MappingTable {
  const prev = getMapping(table, midi);
  if (!prev) return table;
  return {
    ...table,
    [mappingKey(midi)]: {
      ...prev,
      ...patch,
      status: "manual",
    },
  };
}

export function clearMapping(table: MappingTable, midi: number): MappingTable {
  const next = { ...table };
  delete next[mappingKey(midi)];
  return next;
}

export function resetOctave(table: MappingTable, octave: number): MappingTable {
  const next = { ...table };
  const { start, end } = octaveBounds(octave);
  for (let midi = start; midi <= end; midi += 1) delete next[mappingKey(midi)];
  return next;
}

/** Replace the target octave with a copy of the source octave's assignments. */
export function copyOctave(table: MappingTable, fromOctave: number, toOctave: number): MappingTable {
  if (fromOctave === toOctave) return table;
  const next = { ...table };
  const from = octaveBounds(fromOctave);
  const to = octaveBounds(toOctave);
  const delta = to.start - from.start;
  for (let midi = to.start; midi <= to.end; midi += 1) delete next[mappingKey(midi)];
  for (let midi = from.start; midi <= from.end; midi += 1) {
    const mapping = table[mappingKey(midi)];
    if (!mapping) continue;
    const target = midi + delta;
    next[mappingKey(target)] = { ...mapping, midi: target };
  }
  return next;
}

export function listOctave(table: MappingTable, octave: number): KeyMapping[] {
  const { start, end } = octaveBounds(octave);
  const list: KeyMapping[] = [];
  for (let midi = start; midi <= end; midi += 1) {
    const mapping = table[mappingKey(midi)];
    if (mapping) list.push(mapping);
  }
  return list;
}
