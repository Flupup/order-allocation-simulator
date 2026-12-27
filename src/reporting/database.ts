import type { Database, SqlJsStatic, SqlValue } from "sql.js";
import { TIER_DISCOUNT_BPS } from "../engine/pricing";
import { binCode } from "../engine/routing";
import { TIERS, type Policy, type Scenario, type SimulationResult } from "../engine/types";
import schema from "./schema.sql?raw";

export const POLICY_NAMES: Record<Policy, string> = {
  fcfs: "First come, first served",
  key: "Key customers first",
  proportional: "Proportional",
  margin: "Highest margin first",
};

/** Loads one scenario and its results, one per policy, into a fresh in-memory database. */
export function createDatabase(sql: SqlJsStatic, scenario: Scenario, results: SimulationResult[]): Database {
  const db = new sql.Database();
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(schema);
  db.exec("BEGIN;");

  const insert = (table: string, rows: SqlValue[][]) => {
    if (rows.length === 0) return;
    const statement = db.prepare(`INSERT INTO ${table} VALUES (${rows[0]!.map(() => "?").join(", ")})`);
    for (const row of rows) statement.run(row);
    statement.free();
  };

  insert("product", scenario.products.map((p) => [p.id, p.name, p.listPrice, p.unitCost]));
  insert("customer_tier", TIERS.map((tier, rank) => [tier, rank + 1, TIER_DISCOUNT_BPS[tier]]));
  insert("customer", scenario.customers.map((c) => [c.id, c.name, c.tier]));
  insert("policy", results.map(({ policy }, i) => [policy, POLICY_NAMES[policy], i + 1]));
  insert("calendar", Array.from({ length: scenario.days }, (_, i) => [i + 1]));
  insert("stock_batch", scenario.batches.map((b) => [b.id, b.productId, binCode(b), b.receiptDay, b.quantity]));
  insert("sales_order", scenario.orders.map((o) => [o.id, o.sequence, o.customerId, o.orderDay, o.requestedDay]));
  insert("sales_order_line", scenario.orders.flatMap((o) => o.lines.map((l) => [o.id, l.lineNo, l.productId, l.quantity])));

  for (const { policy, allocations, tours, picks, shipments, invoices } of results) {
    insert("allocation", allocations.map((a) => [policy, a.day, a.orderId, a.lineNo, a.quantity]));
    insert("pick_tour", tours.map((t) => [policy, t.day, t.orderId, t.tourNo, t.baselineDistance, t.optimisedDistance]));
    insert("pick", picks.map((p) => [policy, p.day, p.orderId, p.lineNo, p.batchId, p.tourNo, p.quantity]));
    insert("shipment", shipments.map((s) => [policy, s.id, s.day, s.orderId]));
    insert("shipment_line", shipments.flatMap((s) => s.lines.map((l) => [policy, s.id, l.lineNo, l.quantity])));
    insert("invoice", invoices.map((i) => [policy, i.id, i.shipmentId, i.day]));
    insert(
      "invoice_line",
      invoices.flatMap((i) => i.lines.map((l) => [policy, i.id, l.lineNo, l.quantity, l.netUnitPrice, l.amount])),
    );
  }
  db.exec("COMMIT;");
  return db;
}
