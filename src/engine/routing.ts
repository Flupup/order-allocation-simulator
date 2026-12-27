import type { Bin } from "./types";

export const AISLES = 4;
export const BAYS = 10;
export const AISLE_SPACING_M = 4;
export const BAY_SPACING_M = 2;
export const AISLE_LENGTH_M = 22;
export const MAX_STOPS_PER_TOUR = 10;

export interface Point {
  x: number;
  y: number;
}

/** Every tour starts and ends at the front of aisle 1. */
export const DEPOT: Point = { x: 0, y: 0 };

export const binCode = ({ aisle, bay }: Bin): string =>
  `A${String(aisle).padStart(2, "0")}-${String(bay).padStart(2, "0")}`;

export const binPoint = ({ aisle, bay }: Bin): Point => ({
  x: (aisle - 1) * AISLE_SPACING_M,
  y: bay * BAY_SPACING_M,
});

/** Walking distance in metres. Changing aisle means going round the front or the back. */
export function distance(a: Point, b: Point): number {
  if (a.x === b.x) return Math.abs(a.y - b.y);
  const viaFront = a.y + b.y;
  const viaBack = AISLE_LENGTH_M - a.y + (AISLE_LENGTH_M - b.y);
  return Math.abs(a.x - b.x) + Math.min(viaFront, viaBack);
}

/** Length of a round trip from the depot through the stops in the given order. */
export function tourDistance(stops: Point[]): number {
  let total = 0;
  let here = DEPOT;
  for (const stop of stops) {
    total += distance(here, stop);
    here = stop;
  }
  return total + distance(here, DEPOT);
}

/**
 * Exact shortest round trip (Held-Karp). best[set][last] is the shortest walk that starts at the
 * depot, visits every stop in the set, and ends at `last`.
 */
export function shortestTour<T extends Bin>(bins: T[]): { stops: T[]; distance: number } {
  const n = bins.length;
  if (n === 0) return { stops: [], distance: 0 };
  if (n > MAX_STOPS_PER_TOUR) throw new Error(`A tour has at most ${MAX_STOPS_PER_TOUR} stops, got ${n}`);

  const points = bins.map(binPoint);
  const between = points.map((a) => points.map((b) => distance(a, b)));
  const fromDepot = points.map((p) => distance(DEPOT, p));
  const sets = 1 << n;
  const best = new Float64Array(sets * n).fill(Infinity);
  const previous = new Int8Array(sets * n).fill(-1);
  for (let i = 0; i < n; i++) best[(1 << i) * n + i] = fromDepot[i]!;

  for (let set = 1; set < sets; set++) {
    for (let last = 0; last < n; last++) {
      const walked = best[set * n + last]!;
      if (walked === Infinity) continue;
      for (let next = 0; next < n; next++) {
        if (set & (1 << next)) continue;
        const slot = (set | (1 << next)) * n + next;
        const candidate = walked + between[last]![next]!;
        if (candidate < best[slot]!) {
          best[slot] = candidate;
          previous[slot] = last;
        }
      }
    }
  }

  const everyStop = sets - 1;
  let last = 0;
  let shortest = Infinity;
  for (let i = 0; i < n; i++) {
    const total = best[everyStop * n + i]! + fromDepot[i]!;
    if (total < shortest) {
      shortest = total;
      last = i;
    }
  }

  const stops: T[] = [];
  for (let set = everyStop; last !== -1; ) {
    stops.unshift(bins[last]!);
    const before = previous[set * n + last]!;
    set &= ~(1 << last);
    last = before;
  }
  return { stops, distance: shortest };
}
