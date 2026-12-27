import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { binPoint, shortestTour, tourDistance } from "../../src/engine/routing";
import type { Bin } from "../../src/engine/types";

const bin = fc.record({ aisle: fc.integer({ min: 1, max: 4 }), bay: fc.integer({ min: 1, max: 10 }) });
const binsUpTo = (maxLength: number) =>
  fc.uniqueArray(bin, { minLength: 1, maxLength, selector: (b) => `${b.aisle}-${b.bay}` });

function bruteForce(todo: Bin[], done: Bin[] = []): number {
  if (todo.length === 0) return tourDistance(done.map(binPoint));
  return Math.min(...todo.map((next, i) => bruteForce(todo.toSpliced(i, 1), [...done, next])));
}

describe("shortest tour", () => {
  it("equals brute force for 500 random tours of up to 7 stops", async () => {
    await fc.assert(
      fc.property(binsUpTo(7), (bins) => {
        const best = shortestTour(bins);
        expect(best.distance).toBe(bruteForce(bins));
        expect(tourDistance(best.stops.map(binPoint))).toBe(best.distance);
      }),
      { numRuns: 500, seed: 2027 },
    );
  });

  it("reports the length of the route it returns, for up to 10 stops", async () => {
    await fc.assert(
      fc.property(binsUpTo(10), (bins) => {
        const best = shortestTour(bins);
        expect(best.stops).toHaveLength(bins.length);
        expect(tourDistance(best.stops.map(binPoint))).toBe(best.distance);
      }),
      { numRuns: 300, seed: 2027 },
    );
  });
});
