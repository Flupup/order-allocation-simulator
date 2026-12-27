import { describe, expect, it } from "vitest";
import { CONDITIONS, generateScenario } from "../../src/data/generate";
import { createRandom } from "../../src/data/random";
import type { Scenario, Tier } from "../../src/engine/types";
import { binCode } from "../../src/engine/routing";

const cartons = (items: { quantity: number }[]) => items.reduce((sum, { quantity }) => sum + quantity, 0);
const demandOf = (s: Scenario, productId?: string) =>
  cartons(s.orders.flatMap((o) => o.lines).filter((l) => !productId || l.productId === productId));

/** Copied from the specification, not from the generator. */
const SPECIFICATION = {
  normal: { stockPercent: [110, 140], openingPercent: 100, capacityPercent: 130 },
  shortage: { stockPercent: [60, 100], openingPercent: 60, capacityPercent: 110 },
  peak: { stockPercent: [64, 106], openingPercent: 60, capacityPercent: 80 },
} as const;

describe("mulberry32", () => {
  it("matches the published reference sequence for seed 1", () => {
    const random = createRandom(1);
    const draws = [0, 1, 2].map(() => random.int(0, 2 ** 32 - 1));
    expect(draws).toEqual([2693262067, 11749833, 2265367787]);
  });
});

describe.each(CONDITIONS)("demo dataset, %s", (condition) => {
  const scenario = generateScenario(condition);
  const rule = SPECIFICATION[condition];

  it("is identical for the same seed and different for another", () => {
    expect(generateScenario(condition)).toEqual(scenario);
    expect(generateScenario(condition, 1)).not.toEqual(scenario);
  });

  it("has 20 products within the price and cost ranges", () => {
    expect(scenario.products).toHaveLength(20);
    for (const p of scenario.products) {
      expect(p.listPrice).toBeGreaterThanOrEqual(40_000);
      expect(p.listPrice).toBeLessThanOrEqual(300_000);
      expect(p.unitCost).toBeGreaterThanOrEqual(0.7 * p.listPrice);
      expect(p.unitCost).toBeLessThanOrEqual(0.88 * p.listPrice);
    }
  });

  it("has 5 Key, 10 Standard and 15 Small customers with unique names", () => {
    const count = (tier: Tier) => scenario.customers.filter((c) => c.tier === tier).length;
    expect([count("Key"), count("Standard"), count("Small")]).toEqual([5, 10, 15]);
    expect(new Set(scenario.customers.map((c) => c.name)).size).toBe(30);
  });

  it("has 300 orders that follow the order rules", () => {
    const tierOf = new Map(scenario.customers.map((c) => [c.id, c.tier]));
    const largest = { Key: 80, Standard: 45, Small: 20 };
    expect(scenario.orders).toHaveLength(300);
    expect(scenario.days).toBe(6);
    for (const o of scenario.orders) {
      expect(o.orderDay).toBeGreaterThanOrEqual(1);
      expect(o.orderDay).toBeLessThanOrEqual(5);
      expect(o.requestedDay).toBe(o.orderDay + 1);
      expect(o.lines.length).toBeGreaterThanOrEqual(1);
      expect(o.lines.length).toBeLessThanOrEqual(6);
      expect(new Set(o.lines.map((l) => l.productId)).size).toBe(o.lines.length);
      for (const l of o.lines) expect(l.quantity).toBeLessThanOrEqual(largest[tierOf.get(o.customerId)!]);
    }
  });

  it("lets Key customers order more per line", () => {
    const tierOf = new Map(scenario.customers.map((c) => [c.id, c.tier]));
    const perLine = (tier: Tier) => {
      const lines = scenario.orders.filter((o) => tierOf.get(o.customerId) === tier).flatMap((o) => o.lines);
      return cartons(lines) / lines.length;
    };
    expect(perLine("Key")).toBeGreaterThan(1.3 * perLine("Standard"));
    expect(perLine("Standard")).toBeGreaterThan(1.3 * perLine("Small"));
  });

  it("scatters the two bins of a product", () => {
    const neighbours = scenario.products.filter(({ id }) => {
      const [first, second] = [...new Map(scenario.batches.filter((b) => b.productId === id).map((b) => [binCode(b), b])).values()];
      return first!.aisle === second!.aisle && Math.abs(first!.bay - second!.bay) === 1;
    });
    expect(neighbours.length).toBeLessThan(5);
  });

  it("lets Key customers order most often", () => {
    const perCustomer = (tier: Tier) => {
      const ids = scenario.customers.filter((c) => c.tier === tier).map((c) => c.id);
      return scenario.orders.filter((o) => ids.includes(o.customerId)).length / ids.length;
    };
    expect(perCustomer("Key")).toBeGreaterThan(perCustomer("Standard"));
    expect(perCustomer("Standard")).toBeGreaterThan(perCustomer("Small"));
  });

  it("stocks two bins per product, within the condition's share of demand", () => {
    const [min, max] = rule.stockPercent;
    for (const { id } of scenario.products) {
      const own = scenario.batches.filter((b) => b.productId === id);
      expect(new Set(own.map(binCode)).size).toBe(2);
      const share = (100 * cartons(own)) / demandOf(scenario, id);
      const oneCarton = 100 / demandOf(scenario, id);
      expect(share).toBeGreaterThanOrEqual(min - oneCarton);
      expect(share).toBeLessThanOrEqual(max + oneCarton);
      const opening = cartons(own.filter((b) => b.receiptDay <= 0));
      expect(Math.abs(opening - (cartons(own) * rule.openingPercent) / 100)).toBeLessThanOrEqual(1);
      for (const b of own) if (b.receiptDay > 0) expect(b.receiptDay).toBe(3);
    }
    expect(new Set(scenario.batches.map(binCode)).size).toBe(40);
  });

  it("sets the daily picking capacity from total demand", () => {
    expect(scenario.capacityPerDay).toBe(Math.floor(((demandOf(scenario) / 6) * rule.capacityPercent) / 100));
  });
});

it("uses the same orders in every condition", () => {
  const [a, b, c] = CONDITIONS.map((condition) => generateScenario(condition).orders);
  expect(b).toEqual(a);
  expect(c).toEqual(a);
});
