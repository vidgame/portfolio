// Track's estimated 1RM (docs/estimation-1rm.md in the Track repository), and the plates that make a load.

/** load × (1 + reps / 30), reps in reserve added to the reps done: 4 at most, and 12 in total. A single is worth its load. */
export function estimatedOneRepMax(load: number, reps: number, rir: number | null = null): number | null {
  if (!(load > 0) || reps < 1 || reps > 12) return null;
  const effective = Math.min(12, reps + Math.min(4, Math.max(0, rir ?? 0)));
  return effective === 1 ? load : load * (1 + effective / 30);
}

/** The load expected for a number of reps to failure: the same formula, read backwards. */
export const loadFor = (oneRepMax: number, reps: number): number => reps === 1 ? oneRepMax : oneRepMax / (1 + reps / 30);

export const BAR = 20;
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** Plates on one side of a 20 kg bar, heaviest first. */
export function platesFor(load: number): number[] {
  let side = (load - BAR) / 2;
  const plates: number[] = [];
  for (const plate of PLATES) while (side >= plate - 1e-9) { plates.push(plate); side -= plate; }
  return plates;
}
