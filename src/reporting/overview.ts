import type { SqlJsStatic } from "sql.js";
import { weekLimits, type WeekLimit } from "./limits";
import { REPORTS, runReport, type KpiRow, type TierRow } from "./reports";
import { runCondition } from "./run";

export interface OverviewData {
  orders: number;
  customers: number;
  days: number;
  orderedCartons: number;
  capacityPerDay: number;
  kpis: KpiRow[];
  tiers: TierRow[];
  /** What stops more cartons from leaving, in each of the three conditions. */
  limits: WeekLimit[];
}

/** Peak season with the demo seed, straight from the SQL reports, plus the limit of every condition. */
export function overviewData(sql: SqlJsStatic): OverviewData {
  const { scenario, db } = runCondition(sql, "peak");
  const kpis = runReport(db, REPORTS.kpiByPolicy);
  const tiers = runReport(db, REPORTS.serviceByTier);
  db.close();
  return {
    orders: scenario.orders.length,
    customers: scenario.customers.length,
    days: scenario.days,
    orderedCartons: kpis[0]!.orderedCartons,
    capacityPerDay: scenario.capacityPerDay,
    kpis,
    tiers,
    limits: weekLimits(),
  };
}
