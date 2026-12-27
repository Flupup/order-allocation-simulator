import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RANKING } from "../../src/engine/policy";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Scenario } from "../../src/engine/types";
import { RUNS, always, daysOf, total } from "../support/always";
import { scenarioArbitrary } from "../support/scenarios";

describe("invariants, picking and policies", () => {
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
