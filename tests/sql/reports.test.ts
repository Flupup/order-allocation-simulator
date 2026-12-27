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
    const rows = runReport(db, REPORTS.worstServed);
    for (const r of results) {
      const own = rows.filter((row) => row.policy === r.policy);
      const kpis = calculateKpis(scenario, r);
      expect(own).toHaveLength(Math.min(5, new Set(scenario.orders.map((o) => o.customerId)).size));
      expect(own[0]).toMatchObject({ customerId: kpis.worstCustomerId, fillRate: kpis.worstCustomerFillRate });
      expect(own.map((row) => row.fillRate)).toEqual(own.map((row) => row.fillRate).sort((a, b) => a - b));
    }
  });

  it("orders, picks, shipments and invoices reconcile, with prices calculated again in SQL", () => {
    for (const [i, row] of runReport(db, REPORTS.reconciliation).entries()) {
      const kpis = calculateKpis(scenario, results[i]!);
      expect(row).toEqual({
        policy: results[i]!.policy,
        orderedCartons: kpis.orderedCartons,
        pickedCartons: kpis.shippedCartons,
        shippedCartons: kpis.shippedCartons,
        invoicedCartons: kpis.shippedCartons,
        invoicedAmount: kpis.revenue,
        expectedAmount: kpis.revenue,
        orderLines: results[i]!.lines.length,
        linesWithDifferences: 0,
      });
    }
  });

  it("daily backorders end at the KPI values", () => {
    const rows = runReport(db, REPORTS.dailyBackorder);
    expect(rows).toHaveLength(results.length * scenario.days);
    for (const r of results) {
      const kpis = calculateKpis(scenario, r);
      const own = rows.filter((row) => row.policy === r.policy);
      expect(own.at(-1)).toMatchObject({
        day: scenario.days,
        waitingForStock: kpis.waitingForStock,
        waitingForPicking: kpis.waitingForPicking,
        backorderCartons: kpis.backorderCartons,
      });
      for (const row of own) {
        const shipped = r.shipments.filter((s) => s.day === row.day).flatMap((s) => s.lines);
        expect(row.shippedCartons).toBe(shipped.reduce((sum, l) => sum + l.quantity, 0));
      }
    }
  });
});

it("the reconciliation report notices a wrong invoice", () => {
  const { db } = goldenRun(GOLDEN.S3);
  db.exec("UPDATE invoice_line SET amount = amount + 1 WHERE policy_id = 'key' AND invoice_id = 'INV-A-1'");
  const rows = runReport(db, REPORTS.reconciliation);
  expect(rows.map((r) => r.linesWithDifferences)).toEqual([0, 1, 0, 0]);
  db.close();
});
