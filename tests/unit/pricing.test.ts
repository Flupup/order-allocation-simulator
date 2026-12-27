import { describe, expect, it } from "vitest";
import { discount, netUnitPrice } from "../../src/engine/pricing";

describe("pricing", () => {
  it.each([
    ["Key", 95_000, 92_150],
    ["Standard", 98_000, 95_060],
    ["Small", 100_000, 97_000],
  ] as const)("%s tier, below and at the volume threshold", (tier, below, at) => {
    expect(netUnitPrice(100_000, tier, 49)).toBe(below);
    expect(netUnitPrice(100_000, tier, 50)).toBe(at);
  });

  it("rounds half up to a whole rupiah", () => {
    expect(discount(10, 500)).toBe(10); // 9.5
    expect(discount(50, 300)).toBe(49); // 48.5
    expect(discount(49, 200)).toBe(48); // 48.02
    expect(discount(33, 200)).toBe(32); // 32.34
  });

  it("rounds after each step, not once at the end", () => {
    // 110 x 0.95 = 104.5 -> 105, 105 x 0.97 = 101.85 -> 102. Rounding once would give 101.365 -> 101.
    expect(netUnitPrice(110, "Key", 50)).toBe(102);
  });
});
