import initSqlJs from "sql.js";
import { afterAll, describe, expect, it } from "vitest";
import { CONDITIONS } from "../../src/data/generate";
import { GOLDEN } from "../../src/data/golden";
import { calculateKpis, calculateTierKpis } from "../../src/engine/kpis";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Scenario } from "../../src/engine/types";
import { createDatabase, POLICY_NAMES } from "../../src/reporting/database";
import { REPORTS, runReport } from "../../src/reporting/reports";
import { runCondition, type ConditionRun } from "../../src/reporting/run";

const sql = await initSqlJs();
const cartons = (items: { quantity: number }[]) => items.reduce((sum, { quantity }) => sum + quantity, 0);

const goldenRun = (scenario: Scenario): ConditionRun => {
  const results = POLICIES.map((policy) => simulate(scenario, policy));
  return { scenario, results, db: createDatabase(sql, scenario, results) };
};

const RUNS: [string, ConditionRun][] = [
  ...CONDITIONS.map((c): [string, ConditionRun] => [c, runCondition(sql, c)]),
  ...[1, 7, 20].map((seed): [string, ConditionRun] => [`peak, seed ${seed}`, runCondition(sql, "peak", seed)]),
  ...Object.entries(GOLDEN).map(([id, s]): [string, ConditionRun] => [id, goldenRun(s)]),
  ["nothing can be picked", goldenRun({ ...GOLDEN.S2, capacityPerDay: 0 })],
  ["no stock at all", goldenRun({ ...GOLDEN.S2, batches: [] })],
];
afterAll(() => RUNS.forEach(([, { db }]) => db.close()));

describe.each(RUNS)("SQL equals TypeScript, %s", (_, { scenario, results, db }) => {
  it("KPIs by policy", () => {
    const expected = results.map((r) => ({
      policy: r.policy,
      policyName: POLICY_NAMES[r.policy],
      ...calculateKpis(scenario, r),
    }));
    expect(runReport(db, REPORTS.kpiByPolicy)).toEqual(expected);
  });

  it("fill rate and picking delay by tier", () => {
    const expected = results.flatMap((r) => calculateTierKpis(scenario, r).map((t) => ({ policy: r.policy, ...t })));
    expect(runReport(db, REPORTS.serviceByTier)).toEqual(expected);
  });

  it("worst-served customers", () => {
    const expected = results.flatMap((r) =>
      scenario.customers
        .map(({ id, name, tier }) => {
          const own = r.lines.filter((l) => l.customerId === id);
          const orderIds = new Set(own.map((l) => l.orderId));
          const orderedCartons = cartons(own);
          const shippedCartons = cartons(r.shipments.filter((s) => orderIds.has(s.orderId)).flatMap((s) => s.lines));
          const fillRate = shippedCartons / orderedCartons;
          return { customerId: id, customerName: name, tier, orders: orderIds.size, orderedCartons, shippedCartons, fillRate };
        })
        .filter((row) => row.orders > 0)
        .sort((x, y) => x.fillRate - y.fillRate || (x.customerId < y.customerId ? -1 : 1))
        .slice(0, 5)
        .map((row, i) => ({ policy: r.policy, position: i + 1, ...row })),
    );
    expect(runReport(db, REPORTS.worstServed)).toEqual(expected);
  });

  it("orders, picks, shipments and invoices reconcile", () => {
    const expected = results.map((r) => {
      const { orderedCartons, shippedCartons, revenue } = calculateKpis(scenario, r);
      return {
        policy: r.policy,
        orderedCartons,
        pickedCartons: shippedCartons,
        shippedCartons,
        invoicedCartons: shippedCartons,
        invoicedAmount: revenue,
        expectedAmount: revenue,
        deliveryLines: r.shipments.flatMap((s) => s.lines).length,
        differences: 0,
      };
    });
    expect(runReport(db, REPORTS.reconciliation)).toEqual(expected);
  });

  it("daily backorders, every day", () => {
    const expected = results.flatMap((r) => {
      const upTo = (day: number) => ({
        ordered: cartons(r.lines.filter((l) => l.orderDay <= day)),
        allocated: cartons(r.allocations.filter((x) => x.day <= day)),
        shipped: cartons(r.shipments.filter((s) => s.day <= day).flatMap((s) => s.lines)),
      });
      return Array.from({ length: scenario.days }, (_, i) => {
        const before = upTo(i);
        const now = upTo(i + 1);
        return {
          policy: r.policy,
          day: i + 1,
          orderedCartons: now.ordered - before.ordered,
          allocatedCartons: now.allocated - before.allocated,
          shippedCartons: now.shipped - before.shipped,
          waitingForStock: now.ordered - now.allocated,
          waitingForPicking: now.allocated - now.shipped,
          backorderCartons: now.ordered - now.shipped,
        };
      });
    });
    expect(runReport(db, REPORTS.dailyBackorder)).toEqual(expected);
  });
});

describe("the reconciliation report notices", () => {
  it.each([
    ["a wrong amount", "UPDATE invoice_line SET amount = amount + 1 WHERE policy_id = 'key' AND invoice_id = 'INV-A-1'", 1],
    ["cartons invoiced on the wrong delivery", "UPDATE invoice_line SET quantity = 50, amount = 4753000 WHERE policy_id = 'key'", 2],
    ["an invoice on the wrong day", "UPDATE invoice SET day = 1 WHERE policy_id = 'key' AND invoice_id = 'INV-A-3'", 2],
    ["an invoice line nobody ordered", "INSERT INTO invoice_line VALUES ('key', 'INV-A-1', 99, 500, 100000, 50000000)", 1],
    ["more cartons than ordered", "UPDATE sales_order_line SET quantity = 99", 1],
  ])("%s", (_, change, differences) => {
    const { db } = goldenRun(GOLDEN.S3);
    db.exec(change);
    const row = runReport(db, REPORTS.reconciliation).find((r) => r.policy === "key")!;
    expect(row.differences).toBe(differences);
    db.close();
  });
});
