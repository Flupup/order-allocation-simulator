import { AISLES, BAYS } from "./routing";
import type { Scenario } from "./types";

/** Rejects input the business rules do not define, instead of returning quietly wrong numbers. */
export function validateScenario(scenario: Scenario): void {
  const { products, customers, batches, orders, capacityPerDay, days } = scenario;
  const productIds = uniqueIds("product", products);
  const customerIds = uniqueIds("customer", customers);
  uniqueIds("batch", batches);
  uniqueIds("order", orders);

  whole("capacityPerDay", capacityPerDay, 0);
  whole("days", days, 1);
  for (const p of products) {
    whole(`${p.id} list price`, p.listPrice, 0);
    whole(`${p.id} unit cost`, p.unitCost, 0);
  }
  for (const b of batches) {
    check(productIds.has(b.productId), `${b.id} has unknown product ${b.productId}`);
    whole(`${b.id} quantity`, b.quantity, 0);
    whole(`${b.id} receipt day`, b.receiptDay, -Infinity);
    whole(`${b.id} aisle`, b.aisle, 1, AISLES);
    whole(`${b.id} bay`, b.bay, 1, BAYS);
  }
  check(new Set(orders.map((o) => o.sequence)).size === orders.length, "Order sequence numbers must be unique");
  for (const o of orders) {
    check(customerIds.has(o.customerId), `${o.id} has unknown customer ${o.customerId}`);
    check(o.lines.length > 0, `${o.id} has no lines`);
    check(new Set(o.lines.map((l) => l.lineNo)).size === o.lines.length, `${o.id} repeats a line number`);
    whole(`${o.id} order day`, o.orderDay, 1, days);
    whole(`${o.id} requested day`, o.requestedDay, o.orderDay);
    for (const l of o.lines) {
      check(productIds.has(l.productId), `${o.id} has unknown product ${l.productId}`);
      whole(`${o.id} line ${l.lineNo} quantity`, l.quantity, 1);
    }
  }
}

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(`Invalid scenario: ${message}`);
}

function whole(label: string, value: number, min: number, max = Infinity): void {
  check(Number.isSafeInteger(value) && value >= min && value <= max, `${label} is ${value}`);
}

function uniqueIds(kind: string, items: { id: string }[]): Set<string> {
  const ids = new Set(items.map((item) => item.id));
  check(ids.size === items.length, `duplicate ${kind} id`);
  return ids;
}
