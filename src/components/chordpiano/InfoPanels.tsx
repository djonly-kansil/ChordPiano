import { useMemo, useState } from "react";
import { Play, Star } from "lucide-react";
import {
  chordCategories,
  chordFullName,
  chordSymbol,
  chordsContaining,
  chordsWithRoot,
  diatonicSlots,
  favoriteId,
  getChordType,
  resolveChord,
} from "@/lib/chordpiano/chords";
import { listOctave } from "@/lib/chordpiano/mapping";
import { profileEdits } from "@/lib/chordpiano/profiles";
import { SHARP_NAMES, noteName, pcName, pitchClass, type HarmonyKind, type ScaleKind } from "@/lib/chordpiano/notes";
import { currentProfile, usePiano } from "@/lib/chordpiano/store";
import { formatNoteList, inversionLabel, soundingNotes } from "@/lib/chordpiano/voicing";

const CATEGORIES = ["Semua", ...chordCategories()];

export function PianoPanel({ notes }: { notes: number[] }) {
  const accidental = usePiano((state) => state.settings.accidental);
  const label = notes.length
    ? notes
        .slice()
        .sort((a, b) => a - b)
        .map((midi) => noteName(midi, accidental))
        .join("  ·  ")
    : "Sentuh tuts untuk bermain";
  return (
    <section className="panel">
      <p className="eyebrow">Normal Piano</p>
      <h2 className="panel-title">{label}</h2>
      <p className="panel-copy">
        C1 sampai B7, A4 = 440 Hz. Beberapa tuts bisa dibunyikan bersamaan. Nada berhenti saat jari diangkat.
      </p>
    </section>
  );
}

export function ChordPanel({
  last,
}: {
  last: {
    title: string;
    notes: string;
    trigger: string;
    voicing: string;
    formula: string;
  } | null;
}) {
  const notice = usePiano((state) => state.notice);
  return (
    <section className="panel">
      <p className="eyebrow">Chord Mode</p>
      <h2 className="panel-title">{last?.title ?? "Pilih tuts yang sudah dipetakan"}</h2>
      {last ? (
        <dl className="facts">
          <div>
            <dt>Notes</dt>
            <dd>{last.notes}</dd>
          </div>
          <div>
            <dt>Trigger</dt>
            <dd>{last.trigger}</dd>
          </div>
          <div>
            <dt>Voicing</dt>
            <dd>{last.voicing}</dd>
          </div>
          <div>
            <dt>Formula</dt>
            <dd>{last.formula}</dd>
          </div>
        </dl>
      ) : (
        <p className="panel-copy">Satu tuts memainkan satu chord. Tuts lain diabaikan selama tuts pertama masih ditekan.</p>
      )}
      {notice ? <p className="notice">{notice}</p> : null}
      {last ? <ChordDiagram notesLabel={last.notes} /> : null}
    </section>
  );
}

export function MemoryPanel({ onPreview }: { onPreview: (midis: number[]) => void }) {
  const state = usePiano();
  const profile = currentProfile(state);
  const accidental = state.settings.accidental;
  const library = useMemo(() => {
    const query = state.libraryQuery.trim().toLowerCase();
    const rows: { rootPc: number; typeId: string }[] = [];
    for (const type of chordsWithRoot(0)) {
      if (state.libraryCategory !== "Semua" && type.type.category !== state.libraryCategory) continue;
      for (let root = 0; root < 12; root += 1) {
        const id = favoriteId(root, type.type.id);
        if (state.favoritesOnly && !state.settings.favorites.includes(id)) continue;
        const resolved = resolveChord(root, type.type.id, accidental);
        if (query && !`${resolved.symbol} ${resolved.fullName} ${resolved.type.formula}`.toLowerCase().includes(query)) continue;
        rows.push({ rootPc: root, typeId: type.type.id });
      }
    }
    return rows.slice(0, 80);
  }, [accidental, state.favoritesOnly, state.libraryCategory, state.libraryQuery, state.settings.favorites]);

  if (!profile) return null;
  const slots = diatonicSlots(profile.keyRoot, profile.scale, profile.harmony);
  const selected = state.selectedMidi !== null ? profile.mappings[String(state.selectedMidi)] : undefined;
  const selectedType = selected ? getChordType(selected.typeId) : undefined;

  const previewArmed = (rootPc: number, typeId: string) => {
    const type = getChordType(typeId);
    if (!type) return;
    const trigger = 60 + pitchClass(rootPc);
    onPreview(soundingNotes(trigger, rootPc, type.intervals, 0, 0));
  };

  return (
    <section className="panel">
      <p className="eyebrow">Memory Chord · {profile.name}</p>
      <div className="row-wrap">
        <label className="field">
          <span>Key</span>
          <select
            value={profile.keyRoot}
            onChange={(event) => state.setKeyContext(Number(event.target.value), profile.scale, profile.harmony)}
          >
            {SHARP_NAMES.map((name, index) => (
              <option key={name} value={index}>
                {accidental === "flat" ? ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"][index] : name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tangga</span>
          <select
            value={profile.scale}
            onChange={(event) => state.setKeyContext(profile.keyRoot, event.target.value as ScaleKind, profile.harmony)}
          >
            <option value="major">Mayor</option>
            <option value="natural-minor">Minor natural</option>
          </select>
        </label>
        <label className="field">
          <span>Harmoni</span>
          <select
            value={profile.harmony}
            onChange={(event) => state.setKeyContext(profile.keyRoot, profile.scale, event.target.value as HarmonyKind)}
          >
            <option value="triad">Triad</option>
            <option value="seventh">Seventh</option>
          </select>
        </label>
      </div>

      <div className="degree-row">
        {slots.map((slot) => {
          const type = getChordType(slot.typeId);
          const symbol = type ? chordSymbol(slot.rootPc, type, accidental) : slot.typeId;
          const armed = state.armed?.rootPc === slot.rootPc && state.armed.typeId === slot.typeId;
          return (
            <button
              key={slot.roman}
              type="button"
              className="degree"
              data-on={armed ? "true" : "false"}
              onClick={() => {
                state.armChord(slot.rootPc, slot.typeId);
                if (type) previewArmed(slot.rootPc, slot.typeId);
              }}
            >
              <span className="degree-roman">{slot.roman}</span>
              <span>{symbol}</span>
            </button>
          );
        })}
      </div>

      <div className="row-wrap">
        <button type="button" className="btn btn-primary" onClick={() => state.updateActive((profile) => profileEditsGenerate(profile, state.settings.viewOctave))}>
          Generate oktaf {state.settings.viewOctave}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            state.updateActive((profile) => {
              const { copyOctave } = profileEdits;
              return copyOctave(profile, state.settings.viewOctave, state.copyTarget);
            });
            state.notify(`Oktaf ${state.settings.viewOctave} disalin ke ${state.copyTarget}.`);
          }}
        >
          Salin ke
        </button>
        <select value={state.copyTarget} onChange={(event) => state.setCopyTarget(Number(event.target.value))} aria-label="Oktaf tujuan">
          {[1, 2, 3, 4, 5, 6].map((octave) => (
            <option key={octave} value={octave}>
              Oktaf {octave}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-danger" onClick={() => state.ask({ kind: "reset-octave" })}>
          Reset oktaf
        </button>
      </div>

      {state.armed ? (
        <p className="banner">
          Siap disimpan: {chordFullName(state.armed.rootPc, getChordType(state.armed.typeId)!, accidental)}. Ketuk tuts target.
          <button type="button" className="text-btn" onClick={() => state.clearArmed()}>
            Batal
          </button>
        </p>
      ) : (
        <p className="panel-copy">Pilih chord, lalu ketuk tuts. C4 dan C5 disimpan terpisah.</p>
      )}

      {selected && selectedType ? (
        <MappingEditor
          midi={selected.midi}
          symbol={chordFullName(selected.rootPc, selectedType, accidental)}
          status={selected.status}
          inversion={selected.inversion}
          tones={selectedType.intervals.length}
          octaveShift={selected.octaveShift}
          notes={formatNoteList(
            soundingNotes(selected.midi, selected.rootPc, selectedType.intervals, selected.inversion, selected.octaveShift),
            accidental,
          )}
          onInversion={(inversion) => state.updateActive((profile) => profileEdits.voice(profile, selected.midi, { inversion }))}
          onShift={(octaveShift) => state.updateActive((profile) => profileEdits.voice(profile, selected.midi, { octaveShift }))}
          onPreview={() =>
            onPreview(soundingNotes(selected.midi, selected.rootPc, selectedType.intervals, selected.inversion, selected.octaveShift))
          }
          onClear={() => {
            state.updateActive((profile) => profileEdits.clear(profile, selected.midi));
            state.selectMidi(null);
          }}
        />
      ) : null}

      <div className="library">
        <div className="row-wrap">
          <input
            className="search"
            value={state.libraryQuery}
            placeholder="Cari chord, contoh maj7"
            onChange={(event) => state.setLibraryQuery(event.target.value)}
            aria-label="Cari chord"
          />
          <button type="button" className="btn" data-on={state.favoritesOnly ? "true" : "false"} onClick={() => state.setFavoritesOnly(!state.favoritesOnly)}>
            Favorit
          </button>
        </div>
        <div className="chips">
          {CATEGORIES.map((category) => (
            <button key={category} type="button" className="chip" data-on={state.libraryCategory === category ? "true" : "false"} onClick={() => state.setLibraryCategory(category)}>
              {category}
            </button>
          ))}
        </div>
        <ul className="chord-list">
          {library.map((row) => {
            const type = getChordType(row.typeId)!;
            const resolved = resolveChord(row.rootPc, row.typeId, accidental);
            const fav = state.settings.favorites.includes(favoriteId(row.rootPc, row.typeId));
            const armed = state.armed?.rootPc === row.rootPc && state.armed.typeId === row.typeId;
            return (
              <li key={`${row.rootPc}-${row.typeId}`}>
                <button type="button" className="chord-row" data-on={armed ? "true" : "false"} onClick={() => state.armChord(row.rootPc, row.typeId)}>
                  <span>
                    <strong>{resolved.symbol}</strong>
                    <small>{type.formula}</small>
                  </span>
                  <span className="muted">{type.category}</span>
                </button>
                <button type="button" className="icon-btn" aria-label="Preview" onClick={() => previewArmed(row.rootPc, row.typeId)}>
                  <Play />
                </button>
                <button type="button" className="icon-btn" data-on={fav ? "true" : "false"} aria-label="Favorit" onClick={() => state.toggleFavorite(row.rootPc, row.typeId)}>
                  <Star />
                </button>
              </li>
            );
          })}
        </ul>
        <OctaveMap profileId={profile.id} octave={state.settings.viewOctave} accidental={accidental} />
      </div>
    </section>
  );
}

function profileEditsGenerate(profile: Parameters<typeof profileEdits.generate>[0], octave: number) {
  return profileEdits.generate(profile, octave);
}

function OctaveMap({ profileId, octave, accidental }: { profileId: string; octave: number; accidental: "sharp" | "flat" }) {
  const profile = usePiano((state) => state.profiles.find((item) => item.id === profileId));
  if (!profile) return null;
  const rows = listOctave(profile.mappings, octave);
  if (rows.length === 0) return <p className="panel-copy">Oktaf {octave} belum dipetakan.</p>;
  return (
    <ul className="map-list">
      {rows.map((mapping) => {
        const type = getChordType(mapping.typeId);
        if (!type) return null;
        return (
          <li key={mapping.midi}>
            <span>{noteName(mapping.midi, accidental)}</span>
            <span>{chordSymbol(mapping.rootPc, type, accidental)}</span>
            <span className={mapping.status === "manual" ? "tag tag-manual" : "tag"}>{mapping.status === "manual" ? "Manual" : "Auto"}</span>
          </li>
        );
      })}
    </ul>
  );
}

function MappingEditor(props: {
  midi: number;
  symbol: string;
  status: "auto" | "manual";
  inversion: number;
  tones: number;
  octaveShift: number;
  notes: string;
  onInversion: (value: number) => void;
  onShift: (value: number) => void;
  onPreview: () => void;
  onClear: () => void;
}) {
  const accidental = usePiano((state) => state.settings.accidental);
  return (
    <div className="editor">
      <div className="editor-head">
        <div>
          <p className="eyebrow">{noteName(props.midi, accidental)}</p>
          <h3>{props.symbol}</h3>
        </div>
        <span className={props.status === "manual" ? "tag tag-manual" : "tag"}>{props.status === "manual" ? "Manual" : "Auto"}</span>
      </div>
      <ChordDiagram notesLabel={props.notes} />
      <p className="panel-copy">{inversionLabel(props.inversion, props.tones)}</p>
      <div className="row-wrap">
        {Array.from({ length: props.tones }, (_, index) => (
          <button key={index} type="button" className="chip" data-on={props.inversion === index ? "true" : "false"} onClick={() => props.onInversion(index)}>
            {inversionLabel(index, props.tones).replace(" Position", "").replace(" Inversion", "")}
          </button>
        ))}
      </div>
      <div className="row-wrap">
        <span className="muted">Register</span>
        {[-2, -1, 0, 1, 2].map((shift) => (
          <button key={shift} type="button" className="chip" data-on={props.octaveShift === shift ? "true" : "false"} onClick={() => props.onShift(shift)}>
            {shift > 0 ? `+${shift}` : String(shift)}
          </button>
        ))}
      </div>
      <div className="row-wrap">
        <button type="button" className="btn btn-primary" onClick={props.onPreview}>
          Preview
        </button>
        <button type="button" className="btn btn-danger" onClick={props.onClear}>
          Hapus
        </button>
      </div>
    </div>
  );
}

export function FreePanel() {
  const explorerMidi = usePiano((state) => state.explorerMidi);
  const accidental = usePiano((state) => state.settings.accidental);
  const query = usePiano((state) => state.libraryQuery);
  const setQuery = usePiano((state) => state.setLibraryQuery);
  const category = usePiano((state) => state.libraryCategory);
  const setCategory = usePiano((state) => state.setLibraryCategory);
  const [more, setMore] = useState(false);
  const pc = explorerMidi === null ? null : pitchClass(explorerMidi);

  const rooted = useMemo(() => (pc === null ? [] : chordsWithRoot(pc, accidental)), [accidental, pc]);
  const containing = useMemo(() => (pc === null ? [] : chordsContaining(pc, accidental)), [accidental, pc]);

  const filter = (rows: ReturnType<typeof chordsWithRoot>) => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (category !== "Semua" && row.type.category !== category) return false;
      if (!q) return true;
      return `${row.symbol} ${row.fullName} ${row.type.formula} ${row.type.category}`.toLowerCase().includes(q);
    });
  };

  const rootedRows = filter(rooted);
  const containRows = filter(containing);
  const shownContain = more ? containRows : containRows.slice(0, 24);

  return (
    <section className="panel">
      <p className="eyebrow">Free / Chord Explorer</p>
      <h2 className="panel-title">{explorerMidi === null ? "Ketuk tuts, tanpa suara" : noteName(explorerMidi, accidental)}</h2>
      <p className="panel-copy">Mode ini tidak memainkan piano. Daftar di bawah dicari dari rumus interval.</p>
      <input className="search" value={query} placeholder="Saring nama atau rumus" onChange={(event) => setQuery(event.target.value)} aria-label="Saring chord" />
      <div className="chips">
        {CATEGORIES.map((item) => (
          <button key={item} type="button" className="chip" data-on={category === item ? "true" : "false"} onClick={() => setCategory(item)}>
            {item}
          </button>
        ))}
      </div>
      {pc === null ? null : (
        <>
          <h3 className="section-label">Root {noteName(explorerMidi!, accidental).replace(/\d/, "")}</h3>
          <ChordResultList rows={rootedRows} />
          <h3 className="section-label">Mengandung nada ini</h3>
          <ChordResultList rows={shownContain} />
          {containRows.length > shownContain.length ? (
            <button type="button" className="btn" onClick={() => setMore(true)}>
              Tampilkan {containRows.length - shownContain.length} lagi
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

function ChordResultList({ rows }: { rows: ReturnType<typeof chordsWithRoot> }) {
  const accidental = usePiano((state) => state.settings.accidental);
  if (rows.length === 0) return <p className="panel-copy">Tidak ada yang cocok.</p>;
  return (
    <ul className="result-list">
      {rows.map((row) => (
        <li key={`${row.rootPc}-${row.type.id}`}>
          <div>
            <strong>{row.symbol}</strong>
            <span className="muted">{row.type.category}</span>
          </div>
          <p>{row.type.formula}</p>
          <p>{row.pitchClasses.map((pc) => pcName(pc, accidental)).join(" – ")}</p>
        </li>
      ))}
    </ul>
  );
}

function ChordDiagram({ notesLabel }: { notesLabel: string }) {
  const notes = notesLabel.split(" – ").filter(Boolean);
  return (
    <div className="diagram" aria-hidden="true">
      {notes.map((note) => (
        <span key={note}>{note}</span>
      ))}
    </div>
  );
}
