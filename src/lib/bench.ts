// The bench press of Track's demo data: 72 workouts, three sets each. The curve keeps the best set of each workout.
import data from "../data/bench.json" with { type: "json" };
import { estimatedOneRepMax } from "./e1rm.ts";

export interface Session { date: string; sets: [weight: number, reps: number][]; /** Index of the best set. */ best: number; /** Estimated 1RM, to the tenth. */ max: number; record: boolean }

let highest = 0;
export const sessions: Session[] = (data as [string, [number, number][]][]).map(([date, sets]) => {
  const estimates = sets.map(([weight, reps]) => estimatedOneRepMax(weight, reps)!), best = estimates.indexOf(Math.max(...estimates));
  const max = Math.round(estimates[best] * 10) / 10, record = max > highest;
  highest = Math.max(highest, max);
  return { date, sets, best, max, record };
});

const low = Math.min(...sessions.map(s => s.max)), high = highest;
/** Where a session stands on its chart, from 0 to 1, from the left and from the top. */
export const spot = (i: number): [x: number, y: number] => [i / (sessions.length - 1), .93 - (sessions[i].max - low) / (high - low) * .84];

/** On the large chart the first and last sessions stand a little away from the edges, within reach of a finger. */
export const START = .02, END = .965;
export const inset = (x: number): number => START + x * (END - START);
