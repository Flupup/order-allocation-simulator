import { describe, expect, it } from "vitest";
import { CONDITIONS, generateScenario } from "../../src/data/generate";
import { calculateKpis } from "../../src/engine/kpis";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Scenario } from "../../src/engine/types";
import { limitFrom, testLimit, weekLimits, withMore } from "../../src/reporting/limits";
import { limitExplained, limitInShort } from "../../src/ui/wording";

/** One product, one customer, one order line. */
const week = (ordered: number, stock: number, capacityPerDay: number): Scenario => ({
  products: [{ id: "P1", name: "P1", listPrice: 100, unitCost: 80 }],
  customers: [{ id: "A", name: "A", tier: "Small" }],
  batches: [{ id: "B1", productId: "P1", aisle: 1, bay: 1, receiptDay: 0, quantity: stock }],
  orders: [{ id: "SO1", sequence: 1, customerId: "A", orderDay: 1, requestedDay: 1, lines: [{ lineNo: 1, productId: "P1", quantity: ordered }] }],
  capacityPerDay,
  days: 1,
});

describe("the limit is found by trying", () => {
  it.each([
    ["picking", week(500, 300, 100), 0, 10, 10],
    ["stock", week(500, 100, 300), 10, 0, 10],
    ["both", week(500, 100, 100), 0, 0, 10],
    ["neither", week(50, 100, 100), 0, 0, 0],
  ] as const)("%s", (limit, scenario, extraWithStock, extraWithPicking, extraWithBoth) => {
    for (const policy of POLICIES) {
      expect(testLimit(scenario, policy)).toMatchObject({ limit, extraWithStock, extraWithPicking, extraWithBoth });
    }
  });

  it("is both when each one helps by itself", () => expect(limitFrom(5, 3, 9)).toBe("both"));

  it("adds only what was asked for and leaves the original week alone", () => {
    const before = week(500, 100, 200);
    expect(withMore(before, { stock: true })).toMatchObject({ capacityPerDay: 200, batches: [{ quantity: 110 }] });
    expect(withMore(before, { picking: true })).toMatchObject({ capacityPerDay: 220, batches: [{ quantity: 100 }] });
    expect(before).toEqual(week(500, 100, 200));
  });
});

describe("the three conditions", () => {
  const limits = weekLimits();

  it("agree with what every policy ships", () => {
    expect(limits.map((l) => l.condition).sort()).toEqual([...CONDITIONS].sort());
    for (const { condition, shipped, ordered, stock, capacityPerDay, days, limit } of limits) {
      const scenario = generateScenario(condition);
      for (const policy of POLICIES) {
        const result = simulate(scenario, policy);
        expect(calculateKpis(scenario, result).shippedCartons).toBe(shipped);
        if (limit !== "picking") continue;
        for (let day = 1; day <= days; day++) {
          expect(result.picks.filter((p) => p.day === day).reduce((sum, p) => sum + p.quantity, 0)).toBe(capacityPerDay);
        }
      }
      expect(shipped).toBeLessThanOrEqual(Math.min(ordered, stock, capacityPerDay * days));
    }
  });

  it("are explained with their own numbers, and never promise that more stock helps when it does not", () => {
    for (const week of limits) {
      const text = limitExplained(week);
      if (week.extraWithStock === 0) expect(text).not.toMatch(/more stock it ships/);
      if (week.limit === "picking") expect(text).toContain("more stock ships nothing extra");
      expect(text).toContain(week.shipped.toLocaleString("en-US"));
      expect(limitInShort(week)).toMatch(/limit|neither/);
    }
  });
});
