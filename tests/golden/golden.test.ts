import { describe, expect, it } from "vitest";
import { GOLDEN } from "../../src/data/golden";
import { calculateKpis } from "../../src/engine/kpis";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Policy, type SimulationResult } from "../../src/engine/types";

// Expected values were calculated by hand, outside this codebase. Never adjust them to fit the engine.

const run = (id: keyof typeof GOLDEN, policy: Policy) => {
  const result = simulate(GOLDEN[id], policy);
  return { result, kpis: calculateKpis(GOLDEN[id], result) };
};

/** { day: { order: cartons } } */
function shippedPerDay({ shipments }: SimulationResult) {
  const days: Record<number, Record<string, number>> = {};
  for (const s of shipments) (days[s.day] ??= {})[s.orderId] = s.lines.reduce((sum, l) => sum + l.quantity, 0);
  return days;
}

describe.each(POLICIES)("golden scenarios, %s", (policy) => {
  it("S1 normal day", () => {
    const { kpis } = run("S1", policy);
    expect(kpis).toMatchObject({
      fillRate: 1,
      otifOrders: 3,
      orders: 3,
      revenue: 8_153_000,
      grossMargin: 1_603_000,
      baselineDistance: 48,
      optimisedDistance: 48,
    });
  });

  it("S2 not enough stock", () => {
    const expected = {
      fcfs: { shipped: { A: 60, B: 40 }, revenue: 9_820_000, grossMargin: 1_820_000, otifOrders: 1 },
      key: { shipped: { A: 55, C: 45 }, revenue: 9_610_000, grossMargin: 1_610_000, otifOrders: 1 },
      proportional: { shipped: { A: 40, B: 30, C: 30 }, revenue: 9_730_000, grossMargin: 1_730_000, otifOrders: 0 },
      margin: { shipped: { A: 55, B: 45 }, revenue: 9_835_000, grossMargin: 1_835_000, otifOrders: 1 },
    }[policy];
    const { result, kpis } = run("S2", policy);
    const { shipped, ...figures } = expected;
    expect(shippedPerDay(result)).toEqual({ 1: shipped });
    expect(kpis).toMatchObject({ ...figures, orders: 3 });
    expect((kpis.fillRate * 100).toFixed(2)).toBe("66.67");
    expect(result.lines.map((l) => l.netUnitPrice)).toEqual([97_000, 100_000, 95_000]);
  });

  it("S3 backorder and partial delivery", () => {
    const { result, kpis } = run("S3", policy);
    expect(shippedPerDay(result)).toEqual({ 1: { A: 60 }, 3: { A: 40 } });
    expect(result.invoices.map((i) => i.amount)).toEqual([5_703_600, 3_802_400]);
    expect(kpis).toMatchObject({
      revenue: 9_506_000,
      grossMargin: 1_506_000,
      fillRate: 1,
      otifOrders: 0,
      orders: 1,
      optimisedDistance: 12,
    });
  });

  it("S4 enough stock, not enough pickers", () => {
    const { result, kpis } = run("S4", policy);
    const keyFirst = policy === "key";
    expect(shippedPerDay(result)).toEqual(
      keyFirst ? { 1: { C: 40, B: 30 }, 2: { B: 10, A: 40 } } : { 1: { A: 40, B: 30 }, 2: { B: 10, C: 40 } },
    );
    expect(kpis).toMatchObject({
      fillRate: 1,
      otifOrders: 1,
      orders: 3,
      revenue: 11_720_000,
      grossMargin: 2_120_000,
      optimisedDistance: 16,
    });
  });

  it("S5 FIFO and route", () => {
    const { result, kpis } = run("S5", policy);
    const p1 = result.picks.filter((p) => p.lineNo === 1).map((p) => [p.batchId, p.quantity]);
    expect(p1).toEqual([["P1/4-8/-5", 6], ["P1/1-2/-2", 4]]);
    expect(result.tours).toHaveLength(1);
    expect(kpis).toMatchObject({ baselineDistance: 164, optimisedDistance: 76 });
  });
});
