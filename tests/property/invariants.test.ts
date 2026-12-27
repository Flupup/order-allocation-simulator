import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RANKING } from "../../src/engine/policy";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Scenario, type SimulationResult } from "../../src/engine/types";
import { scenarioArbitrary } from "../support/scenarios";

const RUNS = 1000;

/** Checks a rule on 1,000 random scenarios, each under all four policies. */
async function always(rule: (scenario: Scenario, result: SimulationResult) => void): Promise<void> {
  await fc.assert(
    fc.property(scenarioArbitrary, (scenario) => {
      for (const policy of POLICIES) rule(scenario, simulate(scenario, policy));
    }),
    { numRuns: RUNS, seed: 2027 },
  );
}

const total = (items: { quantity: number }[]) => items.reduce((sum, { quantity }) => sum + quantity, 0);
const shipmentLines = (r: SimulationResult) =>
  r.shipments.flatMap((s) => s.lines.map((l) => ({ ...l, day: s.day, orderId: s.orderId })));
const daysOf = (s: Scenario) => Array.from({ length: s.days }, (_, i) => i + 1);

describe("invariants", () => {
  it("1. shipped <= allocated <= ordered, for every line, every day", async () => {
    await always((scenario, result) => {
      const shipped = shipmentLines(result);
      for (const line of result.lines) {
        for (const day of daysOf(scenario)) {
          const soFar = <T extends { day: number; orderId: string; lineNo: number; quantity: number }>(items: T[]) =>
            total(items.filter((x) => x.day <= day && x.orderId === line.orderId && x.lineNo === line.lineNo));
          expect(soFar(shipped)).toBeLessThanOrEqual(soFar(result.allocations));
          expect(soFar(result.allocations)).toBeLessThanOrEqual(line.quantity);
        }
      }
    });
  });

  it("2. stock in any bin is never negative, and nothing is picked before it is received", async () => {
    await always(({ batches }, { picks }) => {
      for (const batch of batches) {
        const taken = picks.filter((p) => p.batchId === batch.id);
        expect(total(taken)).toBeLessThanOrEqual(batch.quantity);
        for (const { day } of taken) expect(day).toBeGreaterThanOrEqual(batch.receiptDay);
      }
    });
  });

  it("3. received stock = shipped + remaining, per product", async () => {
    await always((scenario, result) => {
      const productOf = new Map(result.lines.map((l) => [`${l.orderId}#${l.lineNo}`, l.productId]));
      for (const { id } of scenario.products) {
        const batches = scenario.batches.filter((b) => b.productId === id && b.receiptDay <= scenario.days);
        const remaining = batches.map((b) => b.quantity - total(result.picks.filter((p) => p.batchId === b.id)));
        const shipped = total(shipmentLines(result).filter((l) => productOf.get(`${l.orderId}#${l.lineNo}`) === id));
        expect(shipped + remaining.reduce((a, b) => a + b, 0)).toBe(total(batches));
      }
    });
  });

  it("4. cartons picked per day <= capacity", async () => {
    await always((scenario, { picks }) => {
      for (const day of daysOf(scenario)) {
        expect(total(picks.filter((p) => p.day === day))).toBeLessThanOrEqual(scenario.capacityPerDay);
      }
    });
  });

  it("5. invoiced quantity = shipped quantity, at the net unit price", async () => {
    await always((_, { shipments, invoices, lines }) => {
      expect(invoices.map((i) => [i.day, i.orderId, i.lines.map((l) => [l.lineNo, l.quantity])])).toEqual(
        shipments.map((s) => [s.day, s.orderId, s.lines.map((l) => [l.lineNo, l.quantity])]),
      );
      for (const invoice of invoices) {
        const amounts = invoice.lines.map((l) => {
          const priced = lines.find((p) => p.orderId === invoice.orderId && p.lineNo === l.lineNo)!;
          return priced.netUnitPrice * l.quantity;
        });
        expect(invoice.amount).toBe(amounts.reduce((a, b) => a + b, 0));
      }
    });
  });

  it("6. nothing is allocated before the order day or before the stock is received", async () => {
    await always((scenario, { allocations, lines }) => {
      const lineOf = new Map(lines.map((l) => [`${l.orderId}#${l.lineNo}`, l]));
      for (const a of allocations) {
        expect(a.day).toBeGreaterThanOrEqual(lineOf.get(`${a.orderId}#${a.lineNo}`)!.orderDay);
      }
      for (const { id } of scenario.products) {
        for (const day of daysOf(scenario)) {
          const received = total(scenario.batches.filter((b) => b.productId === id && b.receiptDay <= day));
          const allocated = total(
            allocations.filter((a) => a.day <= day && lineOf.get(`${a.orderId}#${a.lineNo}`)!.productId === id),
          );
          expect(allocated).toBeLessThanOrEqual(received);
        }
      }
    });
  });

  it("7. a newer batch is never picked while an older batch of the same product still has stock", async () => {
    await always(({ batches }, { picks }) => {
      const batchById = new Map(batches.map((b) => [b.id, b]));
      for (const day of new Set(picks.map((p) => p.day))) {
        for (const picked of picks.filter((p) => p.day === day)) {
          const { productId, receiptDay } = batchById.get(picked.batchId)!;
          for (const older of batches.filter((b) => b.productId === productId && b.receiptDay < receiptDay)) {
            const taken = total(picks.filter((p) => p.batchId === older.id && p.day <= day));
            expect(taken).toBe(older.quantity);
          }
        }
      }
    });
  });

  it("8. optimised distance <= baseline distance, over the same bins", async () => {
    await always((_, { tours }) => {
      for (const t of tours) {
        expect(t.optimisedDistance).toBeLessThanOrEqual(t.baselineDistance);
        expect([...t.optimisedStops].sort()).toEqual([...t.baselineStops].sort());
        expect(new Set(t.baselineStops).size).toBe(t.baselineStops.length);
        expect(t.baselineStops.length).toBeLessThanOrEqual(10);
      }
    });
  });

  it("9. the same input gives an identical result, and the input is not changed", async () => {
    await always((scenario, result) => {
      const before = structuredClone(scenario);
      expect(simulate(scenario, result.policy)).toEqual(result);
      expect(scenario).toEqual(before);
    });
  });

  it("10. with ample stock and capacity, all policies ship the same quantities", async () => {
    await fc.assert(
      fc.property(scenarioArbitrary, (scenario) => {
        const ample: Scenario = {
          ...scenario,
          capacityPerDay: 1_000_000,
          batches: scenario.products.map((p, i) => ({
            id: `X${i}`, productId: p.id, aisle: 1, bay: i + 1, receiptDay: 0, quantity: 1_000_000,
          })),
        };
        const [first, ...others] = POLICIES.map((policy) => simulate(ample, policy).shipments);
        for (const other of others) expect(other).toEqual(first);
        expect(total(first!.flatMap((s) => s.lines))).toBe(total(scenario.orders.flatMap((o) => o.lines)));
      }),
      { numRuns: RUNS, seed: 2027 },
    );
  });

  it("11. no stock and no capacity is left idle while someone is waiting for it", async () => {
    await always((scenario, result) => {
      const productOf = new Map(result.lines.map((l) => [`${l.orderId}#${l.lineNo}`, l]));
      for (const day of daysOf(scenario)) {
        const pickedToday = total(result.picks.filter((p) => p.day === day));
        const reserved =
          total(result.allocations.filter((a) => a.day <= day)) - total(result.picks.filter((p) => p.day <= day));
        expect(Math.min(reserved, scenario.capacityPerDay - pickedToday)).toBe(0);
        for (const { id } of scenario.products) {
          const received = total(scenario.batches.filter((b) => b.productId === id && b.receiptDay <= day));
          const demand = total(result.lines.filter((l) => l.productId === id && l.orderDay <= day));
          const allocated = total(
            result.allocations.filter((a) => a.day <= day && productOf.get(`${a.orderId}#${a.lineNo}`)!.productId === id),
          );
          expect(Math.min(received - allocated, demand - allocated)).toBe(0);
        }
      }
    });
  });

  it("12. ranking policies never serve a lower ranked line while a higher ranked one goes short", async () => {
    await always((_, { policy, lines, allocations }) => {
      if (policy === "proportional") return;
      const allocatedBy = (orderId: string, lineNo: number, day: number) =>
        total(allocations.filter((a) => a.orderId === orderId && a.lineNo === lineNo && a.day <= day));
      const lineOf = new Map(lines.map((l) => [`${l.orderId}#${l.lineNo}`, l]));
      for (const a of allocations) {
        const served = lineOf.get(`${a.orderId}#${a.lineNo}`)!;
        for (const other of lines) {
          const competes = other.productId === served.productId && other.orderDay <= a.day;
          if (!competes || RANKING[policy](other, served) >= 0) continue;
          expect(allocatedBy(other.orderId, other.lineNo, a.day)).toBe(other.quantity);
        }
      }
    });
  });
});
