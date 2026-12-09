import { useState } from "react";
import { APP_META } from "@/lib/chordpiano/app-meta";
import { SHARP_NAMES } from "@/lib/chordpiano/notes";
import { parseBackup } from "@/lib/chordpiano/profiles";
import { usePiano } from "@/lib/chordpiano/store";
import type { HarmonyKind, ScaleKind } from "@/lib/chordpiano/notes";
import { getPianoEngine } from "@/lib/chordpiano/audio";

export function SettingsSheet() {
  const open = usePiano((state) => state.settingsOpen);
  const settings = usePiano((state) => state.settings);
  const profiles = usePiano((state) => state.profiles);
  const setSettingsOpen = usePiano((state) => state.setSettingsOpen);
  const setTheme = usePiano((state) => state.setTheme);
  const setAccidental = usePiano((state) => state.setAccidental);
  const setVolume = usePiano((state) => state.setVolume);
  const setSustain = usePiano((state) => state.setSustain);
  const createNamedProfile = usePiano((state) => state.createNamedProfile);
  const renameActive = usePiano((state) => state.renameActive);
  const duplicateActive = usePiano((state) => state.duplicateActive);
  const ask = usePiano((state) => state.ask);
  const exportJson = usePiano((state) => state.exportJson);
  const notify = usePiano((state) => state.notify);
  const [name, setName] = useState("Profil baru");
  const [root, setRoot] = useState(0);
  const [scale, setScale] = useState<ScaleKind>("major");
  const [harmony, setHarmony] = useState<HarmonyKind>("triad");
  const [rename, setRename] = useState("");

  if (!open) return null;
  const active = profiles.find((profile) => profile.id === settings.activeProfileId);

  return (
    <div className="sheet-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="sheet" role="dialog" aria-label="Pengaturan" onClick={(event) => event.stopPropagation()}>
        <header className="sheet-head">
          <h2>Pengaturan</h2>
          <button type="button" className="btn" onClick={() => setSettingsOpen(false)}>
            Tutup
          </button>
        </header>
        <div className="sheet-body">
          <div className="row-wrap">
            <button type="button" className="chip" data-on={settings.theme === "dark" ? "true" : "false"} onClick={() => setTheme("dark")}>
              Gelap
            </button>
            <button type="button" className="chip" data-on={settings.theme === "light" ? "true" : "false"} onClick={() => setTheme("light")}>
              Terang
            </button>
            <button type="button" className="chip" data-on={settings.accidental === "sharp" ? "true" : "false"} onClick={() => setAccidental("sharp")}>
              Sharp
            </button>
            <button type="button" className="chip" data-on={settings.accidental === "flat" ? "true" : "false"} onClick={() => setAccidental("flat")}>
              Flat
            </button>
          </div>
          <label className="volume">
            <span>Volume {Math.round(settings.volume * 100)}</span>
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
          <button type="button" className="btn" data-on={settings.sustain ? "true" : "false"} onClick={() => {
            const next = !settings.sustain;
            setSustain(next);
            getPianoEngine().setSustain(next);
          }}>
            Sustain {settings.sustain ? "nyala" : "mati"}
          </button>
          <button type="button" className="btn" onClick={() => getPianoEngine().panic()}>
            Hentikan semua nada
          </button>

          <h3 className="section-label">Profil</h3>
          <p className="panel-copy">Aktif: {active?.name ?? "—"}</p>
          <div className="row-wrap">
            <input className="search" value={rename} placeholder="Nama baru" onChange={(event) => setRename(event.target.value)} aria-label="Ubah nama profil" />
            <button type="button" className="btn" onClick={() => { renameActive(rename); setRename(""); }}>
              Ubah nama
            </button>
            <button type="button" className="btn" onClick={() => duplicateActive()}>
              Duplikat
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={profiles.length < 2}
              onClick={() => active && ask({ kind: "delete-profile", id: active.id })}
            >
              Hapus
            </button>
          </div>
          <div className="editor">
            <h3>Profil baru</h3>
            <input className="search" value={name} onChange={(event) => setName(event.target.value)} aria-label="Nama profil" />
            <div className="row-wrap">
              <select value={root} onChange={(event) => setRoot(Number(event.target.value))} aria-label="Key profil">
                {SHARP_NAMES.map((note, index) => (
                  <option key={note} value={index}>
                    {note}
                  </option>
                ))}
              </select>
              <select value={scale} onChange={(event) => setScale(event.target.value as ScaleKind)} aria-label="Tangga nada">
                <option value="major">Mayor</option>
                <option value="natural-minor">Minor natural</option>
              </select>
              <select value={harmony} onChange={(event) => setHarmony(event.target.value as HarmonyKind)} aria-label="Harmoni">
                <option value="triad">Triad</option>
                <option value="seventh">Seventh</option>
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => createNamedProfile({ name, keyRoot: root, scale, harmony, generate: true })}
            >
              Buat profil
            </button>
          </div>

          <h3 className="section-label">Cadangan</h3>
          <div className="row-wrap">
            <button
              type="button"
              className="btn"
              onClick={() => {
                const blob = new Blob([exportJson()], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "chordpiano-backup.json";
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export JSON
            </button>
            <label className="btn">
              Import JSON
              <input
                className="file-input"
                type="file"
                accept="application/json"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try {
                    ask({ kind: "restore", backup: parseBackup(await file.text()) });
                  } catch (error) {
                    notify(error instanceof Error ? error.message : "Import gagal.");
                  }
                }}
              />
            </label>
          </div>
          <p className="panel-copy">
            {APP_META.name} {APP_META.version} · {APP_META.packageId}
          </p>
          <p className="panel-copy">
            Piano SoundFont: Upright Piano KW (FreePats), CC0. Direkam Gonzalo dan Roberto, 2017. Mesin audio SpessaSynth.
          </p>
        </div>
      </div>
    </div>
  );
}
