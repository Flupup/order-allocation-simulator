import { describe, expect, it } from "vitest";
import { DEPOT, binCode, binPoint, distance, shortestTour, tourDistance } from "../../src/engine/routing";

const at = (aisle: number, bay: number) => binPoint({ aisle, bay });

describe("walking distance", () => {
  it("formats bin codes", () => expect(binCode({ aisle: 4, bay: 8 })).toBe("A04-08"));
  it("walks straight within an aisle", () => expect(distance(at(2, 3), at(2, 9))).toBe(12));
  it("changes aisle at the front when that is shorter", () => expect(distance(at(1, 2), at(3, 1))).toBe(14));
  it("changes aisle at the back when that is shorter", () => expect(distance(at(1, 9), at(2, 9))).toBe(12));
  it("starts at the front of aisle 1", () => expect(distance(DEPOT, at(4, 8))).toBe(28));

  it("adds up the S5 baseline tour leg by leg", () => {
    const stops = [at(4, 8), at(1, 2), at(2, 9), at(4, 1), at(1, 9)];
    const legs = [DEPOT, ...stops].map((from, i) => distance(from, stops[i] ?? DEPOT));
    expect(legs).toEqual([28, 32, 26, 28, 32, 18]);
    expect(tourDistance(stops)).toBe(164);
  });

  it("handles an empty tour and refuses more than ten stops", () => {
    expect(shortestTour([])).toEqual({ stops: [], distance: 0 });
    expect(() => shortestTour(Array.from({ length: 11 }, () => ({ aisle: 1, bay: 1 })))).toThrow("at most 10");
  });
});
