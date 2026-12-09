import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Compass, Layers, LibraryBig, Music2, Settings2 } from "lucide-react";
import { APP_META } from "@/lib/chordpiano/app-meta";
import { getPianoEngine } from "@/lib/chordpiano/audio";
import { chordBlockOnPress, chordBlockOnRelease, IDLE_BLOCK, shouldSound, type AppMode, type BlockState } from "@/lib/chordpiano/block";
import { chordFullName, getChordType } from "@/lib/chordpiano/chords";
import { noteName, type Accidental } from "@/lib/chordpiano/notes";
import { currentProfile, usePiano } from "@/lib/chordpiano/store";
import { formatNoteList, inversionLabel, soundingNotes } from "@/lib/chordpiano/voicing";
import { profileEdits } from "@/lib/chordpiano/profiles";
import { ChordPanel, FreePanel, MemoryPanel, PianoPanel } from "./InfoPanels";
import { PianoKeyboard } from "./PianoKeyboard";
import { SettingsSheet } from "./SettingsSheet";

type LastChord = {
  title: string;
  notes: string;
  trigger: string;
  voicing: string;
  formula: string;
};

const MODES: { id: AppMode; label: string; icon: typeof Music2 }[] = [
  { id: "piano", label: "Piano", icon: Music2 },
  { id: "memory", label: "Memory", icon: LibraryBig },
  { id: "chord", label: "Chord", icon: Layers },
  { id: "free", label: "Explorer", icon: Compass },
];

export function ChordPianoApp() {
  const hydrate = usePiano((state) => state.hydrate);
  const ready = usePiano((state) => state.ready);
  const mode = usePiano((state) => state.mode);
  const setMode = usePiano((state) => state.setMode);
  const settings = usePiano((state) => state.settings);
  const profiles = usePiano((state) => state.profiles);
  const switchProfile = usePiano((state) => state.switchProfile);
  const setViewOctave = usePiano((state) => state.setViewOctave);
  const setSettingsOpen = usePiano((state) => state.setSettingsOpen);
  const setSustain = usePiano((state) => state.setSustain);
  const setVolume = usePiano((state) => state.setVolume);
  const notify = usePiano((state) => state.notify);
  const updateActive = usePiano((state) => state.updateActive);
  const selectMidi = usePiano((state) => state.selectMidi);
  const setExplorerMidi = usePiano((state) => state.setExplorerMidi);
  const confirm = usePiano((state) => state.confirm);
  const dismissConfirm = usePiano((state) => state.dismissConfirm);
  const runConfirm = usePiano((state) => state.runConfirm);
  const profile = currentProfile({ profiles, settings });
  const [pressed, setPressed] = useState<number[]>([]);
  const [lastChord, setLastChord] = useState<LastChord | null>(null);
  const [audioTick, setAudioTick] = useState(0);
  const pointers = useRef(new Map<number, number[]>());
  const held = useRef(new Set<number>());
  const blockRef = useRef<BlockState>(IDLE_BLOCK);
  const previewNotes = useRef<number[]>([]);
  const swipe = useRef({ x: 0, y: 0, armed: false });

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => getPianoEngine().subscribe(() => setAudioTick((value) => value + 1)), []);

  useEffect(() => {
    const engine = getPianoEngine();
    const up = (event: PointerEvent) => releasePointer(event.pointerId);
    const blur = () => {
      engine.panic();
      pointers.current.clear();
      held.current.clear();
      blockRef.current = IDLE_BLOCK;
      setPressed([]);
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const engine = getPianoEngine();
  const audioLabel =
    engine.status === "ready" ? "Piano siap" : engine.status === "loading" ? `Memuat piano ${Math.round(engine.progress * 100)}%` : engine.status === "error" ? "SoundFont gagal" : "Ketuk tuts untuk menyalakan piano";

  function stopPreview() {
    if (previewNotes.current.length) {
      getPianoEngine().stopNotes(previewNotes.current);
      previewNotes.current = [];
    }
  }

  async function preview(notes: number[]) {
    stopPreview();
    const piano = getPianoEngine();
    const ok = await piano.ensureReady();
    if (!ok) return;
    notes.forEach((midi) => piano.noteOn(midi, 96));
    previewNotes.current = notes;
    window.setTimeout(() => {
      if (previewNotes.current === notes) stopPreview();
    }, 1100);
  }

  function releasePointer(pointerId: number) {
    held.current.delete(pointerId);
    const notes = pointers.current.get(pointerId);
    if (notes) {
      getPianoEngine().stopNotes(notes);
      pointers.current.delete(pointerId);
    }
    if (usePiano.getState().mode === "chord") blockRef.current = chordBlockOnRelease(blockRef.current, pointerId);
    const sounding = new Set<number>();
    for (const list of pointers.current.values()) list.forEach((midi) => sounding.add(midi));
    setPressed([...sounding]);
  }

  async function onKeyDown(midi: number, pointerId: number) {
    if (held.current.has(pointerId)) return;
    held.current.add(pointerId);
    const live = usePiano.getState();
    const active = currentProfile(live);
    if (live.mode === "free") {
      live.setExplorerMidi(midi);
      return;
    }
    if (live.mode === "memory") {
      if (!active) return;
      if (live.armed) {
        const type = getChordType(live.armed.typeId);
        live.updateActive((item) => profileEdits.assign(item, midi, live.armed!.rootPc, live.armed!.typeId));
        live.selectMidi(midi);
        if (type) {
          live.notify(`${noteName(midi, live.settings.accidental)} → ${chordFullName(live.armed.rootPc, type, live.settings.accidental)}`);
          void preview(soundingNotes(midi, live.armed.rootPc, type.intervals, 0, 0));
        }
        return;
      }
      live.selectMidi(midi);
      const mapping = active.mappings[String(midi)];
      const type = mapping ? getChordType(mapping.typeId) : undefined;
      if (mapping && type) {
        void preview(soundingNotes(midi, mapping.rootPc, type.intervals, mapping.inversion, mapping.octaveShift));
      }
      return;
    }
    if (live.mode === "chord") {
      const decision = chordBlockOnPress(blockRef.current, midi, pointerId);
      blockRef.current = decision.state;
      if (!decision.accepted) return;
      const mapping = active?.mappings[String(midi)];
      const type = mapping ? getChordType(mapping.typeId) : undefined;
      if (!mapping || !type) {
        live.notify(`${noteName(midi, live.settings.accidental)} belum dipetakan.`);
        return;
      }
      const notes = soundingNotes(midi, mapping.rootPc, type.intervals, mapping.inversion, mapping.octaveShift);
      const piano = getPianoEngine();
      const ok = await piano.ensureReady();
      if (!ok || !held.current.has(pointerId) || blockRef.current.pointerId !== pointerId) return;
      stopPreview();
      notes.forEach((note) => piano.noteOn(note, 108));
      pointers.current.set(pointerId, notes);
      setPressed(notes);
      setLastChord({
        title: chordFullName(mapping.rootPc, type, live.settings.accidental),
        notes: formatNoteList(notes, live.settings.accidental),
        trigger: noteName(midi, live.settings.accidental),
        voicing: inversionLabel(mapping.inversion, type.intervals.length),
        formula: type.formula,
      });
      return;
    }
    const piano = getPianoEngine();
    const ok = await piano.ensureReady();
    if (!ok || !held.current.has(pointerId)) return;
    stopPreview();
    piano.noteOn(midi, 110);
    pointers.current.set(pointerId, [midi]);
    const sounding = new Set<number>();
    for (const list of pointers.current.values()) list.forEach((note) => sounding.add(note));
    setPressed([...sounding]);
  }

  function changeMode(next: AppMode) {
    getPianoEngine().panic();
    pointers.current.clear();
    held.current.clear();
    blockRef.current = IDLE_BLOCK;
    previewNotes.current = [];
    setPressed([]);
    setMode(next);
  }

  const showChords = mode === "memory" || mode === "chord";
  const accidental: Accidental = settings.accidental;

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="brand">{APP_META.name}</p>
          <p className="audio-state" data-status={engine.status}>
            {audioLabel}
            <span className="sr-only">{audioTick}</span>
          </p>
        </div>
        <div className="top-actions">
          <select
            aria-label="Profil aktif"
            value={settings.activeProfileId}
            onChange={(event) => switchProfile(event.target.value)}
            disabled={!ready}
          >
            {profiles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button type="button" className="icon-btn" aria-label="Pengaturan" onClick={() => setSettingsOpen(true)}>
            <Settings2 />
          </button>
        </div>
      </header>

      <nav className="modes" aria-label="Mode">
        {MODES.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" data-on={mode === item.id ? "true" : "false"} onClick={() => changeMode(item.id)}>
              <Icon />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="stage">
        {!ready || !profile ? (
          <section className="panel">
            <h2 className="panel-title">Menyiapkan ChordPiano</h2>
          </section>
        ) : mode === "piano" ? (
          <PianoPanel notes={pressed} />
        ) : mode === "memory" ? (
          <MemoryPanel onPreview={(notes) => void preview(notes)} />
        ) : mode === "chord" ? (
          <ChordPanel last={lastChord} />
        ) : (
          <FreePanel />
        )}
        {engine.status === "error" ? <p className="notice">{engine.error}</p> : null}
      </div>

      <div
        className="transport"
        onPointerDown={(event) => {
          swipe.current = { x: event.clientX, y: event.clientY, armed: true };
        }}
        onPointerUp={(event) => {
          if (!swipe.current.armed) return;
          const dx = event.clientX - swipe.current.x;
          const dy = event.clientY - swipe.current.y;
          swipe.current.armed = false;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          setViewOctave(settings.viewOctave + (dx < 0 ? 1 : -1));
        }}
      >
        <button type="button" className="icon-btn" aria-label="Oktaf sebelumnya" onClick={() => setViewOctave(settings.viewOctave - 1)}>
          <ChevronLeft />
        </button>
        <div className="octaves">
          {[1, 2, 3, 4, 5, 6].map((octave) => (
            <button key={octave} type="button" className="chip" data-on={settings.viewOctave === octave ? "true" : "false"} onClick={() => setViewOctave(octave)}>
              C{octave}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" aria-label="Oktaf berikutnya" onClick={() => setViewOctave(settings.viewOctave + 1)}>
          <ChevronRight />
        </button>
        <button
          type="button"
          className="chip pedal"
          data-on={settings.sustain ? "true" : "false"}
          onClick={() => {
            const next = !settings.sustain;
            setSustain(next);
            getPianoEngine().setSustain(next);
          }}
        >
          Pedal
        </button>
      </div>
      <label className="volume volume-inline">
        <span>Vol</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.volume * 100)}
          onChange={(event) => {
            const volume = Number(event.target.value) / 100;
            setVolume(volume);
            getPianoEngine().setVolume(volume);
          }}
        />
      </label>

      <PianoKeyboard
        startOctave={settings.viewOctave}
        endOctave={Math.min(7, settings.viewOctave + 1)}
        pressed={new Set(pressed)}
        mappings={showChords ? profile?.mappings : undefined}
        accidental={accidental}
        showChords={showChords}
        onDown={(midi, pointerId) => void onKeyDown(midi, pointerId)}
        onUp={releasePointer}
      />

      <SettingsSheet />
      {confirm ? (
        <div className="sheet-backdrop" onClick={dismissConfirm}>
          <div className="confirm" role="dialog" onClick={(event) => event.stopPropagation()}>
            <h2>
              {confirm.kind === "reset-octave"
                ? "Reset mapping?"
                : confirm.kind === "delete-profile"
                  ? "Hapus profil?"
                  : "Pulihkan cadangan?"}
            </h2>
            <p className="panel-copy">
              {confirm.kind === "reset-octave"
                ? `Semua chord di oktaf ${settings.viewOctave} akan dihapus.`
                : confirm.kind === "delete-profile"
                  ? "Profil ini dan mapping-nya akan hilang dari perangkat."
                  : "Profil yang sekarang akan diganti oleh file cadangan."}
            </p>
            <div className="row-wrap">
              <button type="button" className="btn" onClick={dismissConfirm}>
                Batal
              </button>
              <button type="button" className="btn btn-danger" onClick={runConfirm}>
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {shouldSound(mode) ? null : <span className="sr-only">Explorer tidak memainkan suara</span>}
    </div>
  );
}
