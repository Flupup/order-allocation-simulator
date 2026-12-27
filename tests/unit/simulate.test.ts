import { describe, expect, it } from "vitest";
import { GOLDEN } from "../../src/data/golden";
import { calculateTierKpis } from "../../src/engine/kpis";
import { simulate } from "../../src/engine/simulate";
import type { Policy, Scenario } from "../../src/engine/types";

describe("daily cycle", () => {
  it("splits a tour of more than ten stops and visits every bin once", () => {
    const lines = Array.from({ length: 12 }, (_, i) => ({ lineNo: i + 1, productId: `P${i}`, quantity: 1 }));
    const scenario: Scenario = {
      products: lines.map((l) => ({ id: l.productId, name: l.productId, listPrice: 100, unitCost: 80 })),
      customers: [{ id: "A", name: "A", tier: "Small" }],
      batches: lines.map((l, i) => ({
        id: `B${i}`, productId: l.productId, aisle: 1 + (i % 4), bay: 1 + (i % 10), receiptDay: 0, quantity: 1,
      })),
      orders: [{ id: "A", sequence: 1, customerId: "A", orderDay: 1, requestedDay: 1, lines }],
      capacityPerDay: 100,
      days: 1,
    };
    const { tours, picks } = simulate(scenario, "fcfs");
    expect(tours.map((t) => t.baselineStops.length)).toEqual([10, 2]);
    expect(new Set(tours.flatMap((t) => t.baselineStops)).size).toBe(12);
    expect(picks.map((p) => p.tourNo)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2]);
  });

  it("keeps an allocation final, but lets a later Key order be picked first", () => {
    // Small orders 30 on day 1, Key orders 20 on day 2. 10 cartons are picked per day.
    const scenario: Scenario = {
      ...GOLDEN.S4,
      batches: [{ ...GOLDEN.S4.batches[0]!, quantity: 40 }],
      orders: [
        { id: "small", sequence: 1, customerId: "A", orderDay: 1, requestedDay: 2, lines: [{ lineNo: 1, productId: "P1", quantity: 30 }] },
        { id: "key", sequence: 2, customerId: "C", orderDay: 2, requestedDay: 3, lines: [{ lineNo: 1, productId: "P1", quantity: 20 }] },
      ],
      capacityPerDay: 10,
      days: 3,
    };
    const result = simulate(scenario, "key");
    expect(result.allocations.map((a) => [a.day, a.orderId, a.quantity])).toEqual([[1, "small", 30], [2, "key", 10]]);
    expect(result.picks.map((p) => [p.day, p.orderId, p.quantity])).toEqual([[1, "small", 10], [2, "key", 10], [3, "small", 10]]);

    // Small holds 20, 20 and 10 reserved cartons overnight: 50 carton-days over 30 allocated cartons.
    const small = calculateTierKpis(scenario, result).find((t) => t.tier === "Small")!;
    expect(small).toMatchObject({ waitingForPicking: 10, reservedCartonDays: 50, averagePickingDelay: 50 / 30 });
  });

  it("ranks the picking queue by the policy, and proportional by order sequence", () => {
    // Everything is in stock, but only one of the two orders can be picked per day. Small pays more than Key.
    const line = [{ lineNo: 1, productId: "P1", quantity: 10 }];
    const scenario: Scenario = {
      ...GOLDEN.S4,
      orders: [
        { id: "standard", sequence: 1, customerId: "B", orderDay: 1, requestedDay: 1, lines: line },
        { id: "small", sequence: 2, customerId: "A", orderDay: 1, requestedDay: 1, lines: line },
        { id: "key", sequence: 3, customerId: "C", orderDay: 1, requestedDay: 1, lines: line },
      ],
      capacityPerDay: 10,
      days: 3,
    };
    const pickedOrder = (policy: Policy) => simulate(scenario, policy).picks.map((p) => p.orderId);
    expect(pickedOrder("fcfs")).toEqual(["standard", "small", "key"]);
    expect(pickedOrder("key")).toEqual(["key", "standard", "small"]);
    expect(pickedOrder("proportional")).toEqual(["standard", "small", "key"]);
    expect(pickedOrder("margin")).toEqual(["small", "standard", "key"]);
  });

  it("picks batches received on the same day by bin code", () => {
    const batch = { productId: "P1", receiptDay: 0, quantity: 10 };
    const scenario: Scenario = {
      ...GOLDEN.S3,
      batches: [
        { ...batch, id: "listed first", aisle: 4, bay: 8 },
        { ...batch, id: "lower bin code", aisle: 1, bay: 2 },
      ],
      orders: [{ ...GOLDEN.S3.orders[0]!, lines: [{ lineNo: 1, productId: "P1", quantity: 5 }] }],
    };
    expect(simulate(scenario, "fcfs").picks.map((p) => p.batchId)).toEqual(["lower bin code"]);
  });

  it.each([
    ["negative stock", { batches: [{ ...GOLDEN.S2.batches[0]!, quantity: -1 }] }],
    ["fractional capacity", { capacityPerDay: 1.5 }],
    ["unknown product", { products: [] }],
    ["repeated sequence", { orders: GOLDEN.S2.orders.map((o) => ({ ...o, sequence: 1 })) }],
  ])("rejects %s", (_, change) => {
    expect(() => simulate({ ...GOLDEN.S2, ...change }, "fcfs")).toThrow("Invalid scenario");
  });
});
