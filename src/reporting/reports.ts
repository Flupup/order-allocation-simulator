import type { BindParams, Database } from "sql.js";
import type { Kpis, TierKpis } from "../engine/kpis";
import type { Policy, Tier } from "../engine/types";
import dailyBackorderSql from "./queries/daily_backorder.sql?raw";
import kpiByPolicySql from "./queries/kpi_by_policy.sql?raw";
import reconciliationSql from "./queries/reconciliation.sql?raw";
import serviceByTierSql from "./queries/service_by_tier.sql?raw";
import worstServedSql from "./queries/worst_served.sql?raw";

export type KpiRow = Kpis & { policy: Policy; policyName: string };
export type TierRow = TierKpis & { policy: Policy };

export interface WorstServedRow {
  policy: Policy;
  position: number;
  customerId: string;
  customerName: string;
  tier: Tier;
  orders: number;
  orderedCartons: number;
  shippedCartons: number;
  fillRate: number;
}

export interface ReconciliationRow {
  policy: Policy;
  orderedCartons: number;
  pickedCartons: number;
  shippedCartons: number;
  invoicedCartons: number;
  invoicedAmount: number;
  expectedAmount: number;
  /** Order lines delivered, counted once per delivery day. */
  deliveryLines: number;
  differences: number;
}

export interface DailyBackorderRow {
  policy: Policy;
  day: number;
  orderedCartons: number;
  allocatedCartons: number;
  shippedCartons: number;
  waitingForStock: number;
  waitingForPicking: number;
  backorderCartons: number;
}

/** A report is a query plus the shape of its rows. The UI shows `sql` exactly as it ran. */
export interface Report<Row> {
  sql: string;
  /** Type only, never set. */
  row?: Row;
}

export const REPORTS = {
  kpiByPolicy: { sql: kpiByPolicySql } as Report<KpiRow>,
  serviceByTier: { sql: serviceByTierSql } as Report<TierRow>,
  worstServed: { sql: worstServedSql } as Report<WorstServedRow>,
  reconciliation: { sql: reconciliationSql } as Report<ReconciliationRow>,
  dailyBackorder: { sql: dailyBackorderSql } as Report<DailyBackorderRow>,
};

const camelCase = (name: string) => name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Runs a report. Column names go from snake_case to camelCase, values stay as SQLite returned them. */
export function runReport<Row>(db: Database, report: Report<Row>, params: BindParams = null): Row[] {
  const [table] = db.exec(report.sql, params);
  if (!table) return [];
  const names = table.columns.map(camelCase);
  return table.values.map((values) => Object.fromEntries(values.map((value, i) => [names[i], value])) as Row);
}
