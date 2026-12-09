import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chordBlockOnPress, chordBlockOnRelease, IDLE_BLOCK, pressNote, releaseNotes, shouldSound } from "./block.ts";
import { chordPitchClasses, diatonicSlots, requireChordType, resolveChord, transposeChord } from "./chords.ts";
import { assignManual, copyOctave, generateOctaveMapping, getMapping, type MappingTable } from "./mapping.ts";
import { midiToFrequency, noteName } from "./notes.ts";
import { createProfile, exportBackup, parseBackup, profileEdits } from "./profiles.ts";
import { createInitialSnapshot, migrateSnapshot } from "./storage.ts";
import { formatNoteList, soundingNotes, voiceChord } from "./voicing.ts";

describe("tuning and names", () => {
  it("tunes A4 to 440 Hz and names C4", () => {
    assert.equal(noteName(60), "C4");
    assert.equal(noteName(61, "flat"), "Db4");
    assert.ok(Math.abs(midiToFrequency(69) - 440) < 0.0001);
    assert.ok(Math.abs(midiToFrequency(60) - 261.6256) < 0.01);
  });
});

describe("chord transposition", () => {
  it("transposes C major up a whole step to D major", () => {
    const chord = transposeChord(0, "maj", 2);
    assert.deepEqual(chord.pitchClasses, [2, 6, 9]);
    assert.equal(chord.symbol, "D");
    assert.equal(requireChordType("maj").formula, "1, 3, 5");
  });

  it("transposes C minor to E minor", () => {
    const chord = transposeChord(0, "min", 4);
    assert.deepEqual(chord.pitchClasses, chordPitchClasses(4, [0, 3, 7]));
    assert.equal(chord.symbol, "Em");
  });

  it("builds major 7, minor 7, and diminished", () => {
    assert.deepEqual(resolveChord(0, "maj7").pitchClasses, [0, 4, 7, 11]);
    assert.deepEqual(resolveChord(0, "min7").pitchClasses, [0, 3, 7, 10]);
    assert.deepEqual(resolveChord(0, "dim").pitchClasses, [0, 3, 6]);
    assert.equal(requireChordType("dim7").formula, "1, b3, b5, bb7");
    assert.equal(requireChordType("7").formula, "1, 3, 5, b7");
  });
});

describe("voicing", () => {
  it("voices C major root position and both inversions in the right registers", () => {
    assert.deepEqual(voiceChord(60, [0, 4, 7], 0), [60, 64, 67]);
    assert.deepEqual(voiceChord(60, [0, 4, 7], 1), [64, 67, 72]);
    assert.deepEqual(voiceChord(60, [0, 4, 7], 2), [67, 72, 76]);
    assert.equal(formatNoteList([60, 64, 67]), "C4 – E4 – G4");
    assert.equal(formatNoteList([64, 67, 72]), "E4 – G4 – C5");
  });

  it("voices a seventh chord through the third inversion", () => {
    assert.deepEqual(voiceChord(60, [0, 4, 7, 11], 0), [60, 64, 67, 71]);
    assert.deepEqual(voiceChord(60, [0, 4, 7, 11], 3), [71, 72, 76, 79]);
  });

  it("keeps C4 and C5 as independent triggers", () => {
    const intervals = [0, 4, 7];
    assert.deepEqual(soundingNotes(60, 0, intervals, 0), [60, 64, 67]);
    assert.deepEqual(soundingNotes(72, 0, intervals, 0), [72, 76, 79]);
    assert.deepEqual(soundingNotes(60, 0, intervals, 1, 1), [76, 79, 84]);
  });
});

describe("mapping", () => {
  it("auto-maps C major triad inside octave 4", () => {
    const table = generateOctaveMapping({}, 4, 0, "major", "triad");
    assert.equal(getMapping(table, 60)?.typeId, "maj");
    assert.equal(getMapping(table, 60)?.rootPc, 0);
    assert.equal(getMapping(table, 62)?.typeId, "min");
    assert.equal(getMapping(table, 64)?.typeId, "min");
    assert.equal(getMapping(table, 65)?.typeId, "maj");
    assert.equal(getMapping(table, 67)?.typeId, "maj");
    assert.equal(getMapping(table, 69)?.typeId, "min");
    assert.equal(getMapping(table, 71)?.typeId, "dim");
    assert.equal(getMapping(table, 60)?.status, "auto");
    assert.equal(getMapping(table, 61), undefined);
    assert.equal(getMapping(table, 72), undefined);
  });

  it("auto-maps G major onto the roots inside the same octave", () => {
    const table = generateOctaveMapping({}, 4, 7, "major", "triad");
    assert.equal(getMapping(table, 67)?.typeId, "maj");
    assert.equal(getMapping(table, 67)?.rootPc, 7);
    assert.equal(getMapping(table, 69)?.typeId, "min");
    assert.equal(getMapping(table, 71)?.typeId, "min");
    assert.equal(getMapping(table, 60)?.typeId, "maj");
    assert.equal(getMapping(table, 60)?.rootPc, 0);
    assert.equal(getMapping(table, 66)?.typeId, "dim");
    assert.equal(getMapping(table, 66)?.rootPc, 6);
    assert.deepEqual(
      diatonicSlots(7, "major", "triad").map((slot) => slot.typeId),
      ["maj", "min", "min", "maj", "maj", "min", "dim"],
    );
  });

  it("stores a manual chord on one key without touching another octave", () => {
    let table: MappingTable = generateOctaveMapping({}, 4, 0, "major", "triad");
    table = assignManual(table, 64, 4, "maj");
    table = assignManual(table, 72, 0, "min");
    assert.equal(getMapping(table, 64)?.status, "manual");
    assert.equal(getMapping(table, 64)?.typeId, "maj");
    assert.equal(getMapping(table, 60)?.typeId, "maj");
    assert.equal(getMapping(table, 60)?.status, "auto");
    assert.equal(getMapping(table, 72)?.typeId, "min");
    assert.equal(getMapping(table, 72)?.rootPc, 0);
    const copied = copyOctave(table, 4, 5);
    assert.equal(getMapping(copied, 76)?.typeId, "maj");
    assert.equal(getMapping(copied, 72)?.typeId, "maj");
    assert.equal(getMapping(copied, 72)?.status, "auto");
  });
});

describe("profiles", () => {
  it("round-trips a profile through JSON backup", () => {
    const profile = createProfile({
      name: "Lagu Favorit",
      keyRoot: 0,
      scale: "major",
      harmony: "triad",
      octaves: [4],
      id: "p1",
      now: 10,
    });
    const edited = profileEdits.assign(profileEdits.voice(profile, 60, { inversion: 1 }), 72, 0, "min");
    const json = exportBackup({
      profiles: [edited],
      activeProfileId: edited.id,
      favorites: ["0:maj7"],
      settings: {
        theme: "light",
        accidental: "flat",
        volume: 0.4,
        sustain: true,
        activeProfileId: edited.id,
        viewOctave: 3,
        favorites: ["0:maj7"],
      },
      now: 20,
    });
    const backup = parseBackup(json);
    assert.equal(backup.profiles[0]?.name, "Lagu Favorit");
    assert.equal(backup.profiles[0]?.mappings["60"]?.inversion, 1);
    assert.equal(backup.profiles[0]?.mappings["60"]?.status, "manual");
    assert.equal(backup.profiles[0]?.mappings["72"]?.typeId, "min");
    assert.equal(backup.activeProfileId, "p1");
    assert.deepEqual(backup.favorites, ["0:maj7"]);
    assert.equal(backup.settings.theme, "light");
    assert.equal(backup.settings.accidental, "flat");
  });

  it("migrates a saved snapshot without dropping mappings", () => {
    const initial = createInitialSnapshot(5);
    const migrated = migrateSnapshot({ ...initial, schema: 1 });
    assert.equal(migrated?.profiles[0]?.mappings["60"]?.typeId, "maj");
    assert.equal(migrated?.profiles[0]?.mappings["72"]?.typeId, "maj");
    assert.equal(migrated?.profiles[0]?.mappings["84"], undefined);
    assert.equal(migrateSnapshot({ schema: 99, profiles: [] }), null);
  });
});

describe("performance rules", () => {
  it("blocks extra keys in chord mode until the first key is released", () => {
    const first = chordBlockOnPress(IDLE_BLOCK, 60, 1);
    assert.equal(first.accepted, true);
    const second = chordBlockOnPress(first.state, 62, 2);
    assert.equal(second.accepted, false);
    assert.equal(second.state.activeMidi, 60);
    const ignoredRelease = chordBlockOnRelease(second.state, 2);
    assert.equal(ignoredRelease.activeMidi, 60);
    const released = chordBlockOnRelease(ignoredRelease, 1);
    assert.equal(released.activeMidi, null);
    const next = chordBlockOnPress(released, 62, 3);
    assert.equal(next.accepted, true);
  });

  it("does not sound free mode and stacks normal-mode notes", () => {
    assert.equal(shouldSound("free"), false);
    assert.equal(shouldSound("piano"), true);
    assert.equal(shouldSound("chord"), true);
    const both = pressNote(pressNote([], 60), 64);
    assert.deepEqual(both, [60, 64]);
    assert.deepEqual(releaseNotes(both, [60]), [64]);
  });
});
