import type { MIDIController } from "spessasynth_core";
import { assetUrl } from "./asset-url.ts";

export type AudioStatus = "idle" | "loading" | "ready" | "error";

type SynthLike = {
  noteOn: (channel: number, midi: number, velocity: number) => void;
  noteOff: (channel: number, midi: number) => void;
  controllerChange: (channel: number, controller: MIDIController, value: number) => void;
  programChange: (channel: number, program: number) => void;
  connect: (node: AudioNode) => void;
  soundBankManager: { addSoundBank: (buffer: ArrayBuffer, id: string) => Promise<void> };
  isReady: Promise<unknown>;
};

const SUSTAIN: MIDIController = 64 as MIDIController;
const ALL_NOTES_OFF: MIDIController = 123 as MIDIController;
const CHANNEL_VOLUME: MIDIController = 7 as MIDIController;

/**
 * SpessaSynth + local SF2. The context is created on the first user gesture
 * so Android WebView is allowed to play.
 */
export class PianoEngine {
  status: AudioStatus = "idle";
  error = "";
  progress = 0;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private synth: SynthLike | null = null;
  private loading: Promise<boolean> | null = null;
  private held = new Map<number, number>();
  private sustained = new Set<number>();
  private sustainOn = false;
  private volume = 0.85;
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  async ensureReady(): Promise<boolean> {
    if (this.status === "ready") {
      if (this.context?.state === "suspended") await this.context.resume();
      return true;
    }
    if (!this.loading) this.loading = this.boot();
    return this.loading;
  }

  private async boot(): Promise<boolean> {
    this.status = "loading";
    this.error = "";
    this.progress = 0;
    this.emit();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const context = new AudioCtx();
      this.context = context;
      if (context.state === "suspended") await context.resume();
      const buffer = await this.fetchSoundFont(assetUrl("/soundfonts/piano.sf2"));
      await context.audioWorklet.addModule(assetUrl("/spessasynth_processor.min.js"));
      const { WorkletSynthesizer } = await import("spessasynth_lib");
      const synth = new WorkletSynthesizer(context) as unknown as SynthLike;
      await synth.soundBankManager.addSoundBank(buffer, "piano");
      await synth.isReady;
      synth.programChange(0, 0);
      const master = context.createGain();
      master.gain.value = this.volume;
      synth.connect(master);
      master.connect(context.destination);
      synth.controllerChange(0, CHANNEL_VOLUME, Math.round(this.volume * 127));
      if (this.sustainOn) synth.controllerChange(0, SUSTAIN, 127);
      this.synth = synth;
      this.master = master;
      this.status = "ready";
      this.progress = 1;
      this.emit();
      return true;
    } catch (error) {
      this.status = "error";
      this.error = error instanceof Error ? error.message : "Piano gagal dimuat.";
      this.loading = null;
      this.emit();
      return false;
    }
  }

  private async fetchSoundFont(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("SoundFont tidak ditemukan. File piano.sf2 harus ada di dalam aplikasi.");
    }
    const length = Number(response.headers.get("content-length") || 0);
    if (!response.body || !length) {
      this.progress = 0.4;
      this.emit();
      return response.arrayBuffer();
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        this.progress = Math.min(0.95, received / length);
        this.emit();
      }
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged.buffer;
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.master) this.master.gain.value = this.volume;
    this.synth?.controllerChange(0, CHANNEL_VOLUME, Math.round(this.volume * 127));
  }

  setSustain(on: boolean): void {
    this.sustainOn = on;
    this.synth?.controllerChange(0, SUSTAIN, on ? 127 : 0);
    if (!on) {
      for (const midi of this.sustained) this.synth?.noteOff(0, midi);
      this.sustained.clear();
    }
  }

  noteOn(midi: number, velocity = 104): void {
    if (!this.synth || midi < 0 || midi > 127) return;
    const count = this.held.get(midi) ?? 0;
    if (count === 0) {
      this.sustained.delete(midi);
      this.synth.noteOn(0, midi, Math.max(1, Math.min(127, velocity)));
    }
    this.held.set(midi, count + 1);
  }

  noteOff(midi: number): void {
    if (!this.synth) return;
    const count = this.held.get(midi) ?? 0;
    if (count > 1) {
      this.held.set(midi, count - 1);
      return;
    }
    this.held.delete(midi);
    if (this.sustainOn) this.sustained.add(midi);
    else this.synth.noteOff(0, midi);
  }

  stopNotes(notes: readonly number[]): void {
    notes.forEach((midi) => this.noteOff(midi));
  }

  panic(): void {
    this.held.clear();
    this.sustained.clear();
    this.sustainOn = false;
    if (!this.synth) return;
    this.synth.controllerChange(0, SUSTAIN, 0);
    this.synth.controllerChange(0, ALL_NOTES_OFF, 0);
    for (let midi = 0; midi < 128; midi += 1) this.synth.noteOff(0, midi);
  }
}

let singleton: PianoEngine | null = null;

export function getPianoEngine(): PianoEngine {
  if (!singleton) singleton = new PianoEngine();
  return singleton;
}
