export type AppMode = "piano" | "memory" | "chord" | "free";

export type BlockState = {
  /** The only trigger allowed to sound. Null when the hand is up. */
  activeMidi: number | null;
  pointerId: number | null;
};

export const IDLE_BLOCK: BlockState = { activeMidi: null, pointerId: null };

export function shouldSound(mode: AppMode): boolean {
  return mode !== "free";
}

/**
 * Chord mode is BLOCK: the first key down wins. Later keys are ignored
 * until that key is released.
 */
export function chordBlockOnPress(
  state: BlockState,
  midi: number,
  pointerId: number,
): { state: BlockState; accepted: boolean } {
  if (state.activeMidi !== null) return { state, accepted: false };
  return { state: { activeMidi: midi, pointerId }, accepted: true };
}

export function chordBlockOnRelease(state: BlockState, pointerId: number): BlockState {
  if (state.pointerId !== pointerId) return state;
  return IDLE_BLOCK;
}

/** Normal mode keeps every pressed note. */
export function pressNote(active: readonly number[], midi: number): number[] {
  return active.includes(midi) ? [...active] : [...active, midi];
}

export function releaseNotes(active: readonly number[], notes: readonly number[]): number[] {
  const drop = new Set(notes);
  return active.filter((midi) => !drop.has(midi));
}
