import { MIDI_B7, isBlackKey, noteName, octaveStartMidi, type Accidental } from "@/lib/chordpiano/notes";
import type { KeyMapping } from "@/lib/chordpiano/mapping";
import { chordSymbol, getChordType } from "@/lib/chordpiano/chords";

type Props = {
  startOctave: number;
  endOctave: number;
  pressed: ReadonlySet<number>;
  mappings: Record<string, KeyMapping> | undefined;
  accidental: Accidental;
  showChords: boolean;
  onDown: (midi: number, pointerId: number) => void;
  onUp: (pointerId: number) => void;
};

export function PianoKeyboard({
  startOctave,
  endOctave,
  pressed,
  mappings,
  accidental,
  showChords,
  onDown,
  onUp,
}: Props) {
  const whites: number[] = [];
  const blacks: { midi: number; after: number }[] = [];
  for (let octave = startOctave; octave <= endOctave; octave += 1) {
    const base = octaveStartMidi(octave);
    for (let step = 0; step < 12; step += 1) {
      const midi = base + step;
      if (midi > MIDI_B7) continue;
      if (isBlackKey(midi)) blacks.push({ midi, after: whites.length });
      else whites.push(midi);
    }
  }

  return (
    <div className="piano-well">
      <div className="piano-scroll">
        <div className="piano-row" style={{ ["--keys" as string]: whites.length }}>
          {whites.map((midi) => {
            const mapping = mappings?.[String(midi)];
            const type = mapping ? getChordType(mapping.typeId) : undefined;
            const label = mapping && type ? chordSymbol(mapping.rootPc, type, accidental) : "";
            return (
              <button
                key={midi}
                type="button"
                className="piano-white"
                data-pressed={pressed.has(midi) ? "true" : "false"}
                data-map={mapping?.status ?? "none"}
                aria-label={mapping ? `${noteName(midi, accidental)} ${label}` : noteName(midi, accidental)}
                onPointerDown={(event) => onDown(midi, event.pointerId)}
                onPointerUp={(event) => onUp(event.pointerId)}
                onPointerCancel={(event) => onUp(event.pointerId)}
                onContextMenu={(event) => event.preventDefault()}
              >
                {showChords && label ? <span className="key-chord">{label}</span> : <span className="key-chord" />}
                <span className="key-name">{noteName(midi, accidental)}</span>
              </button>
            );
          })}
          {blacks.map(({ midi, after }) => {
            const mapping = mappings?.[String(midi)];
            const type = mapping ? getChordType(mapping.typeId) : undefined;
            const label = mapping && type ? chordSymbol(mapping.rootPc, type, accidental) : "";
            return (
              <button
                key={midi}
                type="button"
                className="piano-black"
                style={{ ["--i" as string]: after }}
                data-pressed={pressed.has(midi) ? "true" : "false"}
                data-map={mapping?.status ?? "none"}
                aria-label={noteName(midi, accidental)}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onDown(midi, event.pointerId);
                }}
                onPointerUp={(event) => onUp(event.pointerId)}
                onPointerCancel={(event) => onUp(event.pointerId)}
                onContextMenu={(event) => event.preventDefault()}
              >
                <span className="key-name key-name-black">{noteName(midi, accidental).replace(/\d/, "")}</span>
                {showChords && label ? <span className="key-dot" /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
