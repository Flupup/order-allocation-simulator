import { TIERS, type Scenario, type SimulationResult, type Tier } from "./types";

export interface Kpis {
  orderedCartons: number;
  allocatedCartons: number;
  shippedCartons: number;
  fillRate: number;
  orders: number;
  otifOrders: number;
  otif: number;
  revenue: number;
  grossMargin: number;
  backorderCartons: number;
  /** Ordered but never allocated. */
  waitingForStock: number;
  /** Allocated but never picked. */
  waitingForPicking: number;
  worstCustomerId: string;
  worstCustomerFillRate: number;
  baselineDistance: number;
  optimisedDistance: number;
  distanceSaved: number;
}

export interface TierKpis {
  tier: Tier;
  orderedCartons: number;
  shippedCartons: number;
  fillRate: number;
  /** Reserved cartons still in the racks when the simulation ends. */
  waitingForPicking: number;
  /** One reserved carton left in the racks overnight counts as one carton-day. */
  reservedCartonDays: number;
  /** Average nights an allocated carton stays in the racks. Never picked: counted until the last night. */
  averagePickingDelay: number;
}

interface LineTotals {
  allocated: number;
  shipped: number;
  shippedOnTime: number;
  reservedCartonDays: number;
}

const lineKey = (orderId: string, lineNo: number) => `${orderId}#${lineNo}`;
const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);
const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

function totalsByLine(scenario: Scenario, result: SimulationResult): Map<string, LineTotals> {
  const requestedDay = new Map(scenario.orders.map((o) => [o.id, o.requestedDay]));
  const totals = new Map<string, LineTotals>(
    result.lines.map((l) => [
      lineKey(l.orderId, l.lineNo),
      { allocated: 0, shipped: 0, shippedOnTime: 0, reservedCartonDays: 0 },
    ]),
  );
  // A carton allocated on day d would wait (days - d + 1) nights if never picked. Shipping gives nights back.
  const nightsFrom = (day: number) => scenario.days - day + 1;
  for (const { orderId, lineNo, day, quantity } of result.allocations) {
    const line = totals.get(lineKey(orderId, lineNo))!;
    line.allocated += quantity;
    line.reservedCartonDays += quantity * nightsFrom(day);
  }
  for (const { orderId, day, lines } of result.shipments) {
    for (const { lineNo, quantity } of lines) {
      const line = totals.get(lineKey(orderId, lineNo))!;
      line.shipped += quantity;
      line.reservedCartonDays -= quantity * nightsFrom(day);
      if (day <= requestedDay.get(orderId)!) line.shippedOnTime += quantity;
    }
  }
  return totals;
}

export function calculateKpis(scenario: Scenario, result: SimulationResult): Kpis {
  const totals = totalsByLine(scenario, result);
  const of = (line: { orderId: string; lineNo: number }) => totals.get(lineKey(line.orderId, line.lineNo))!;

  const orderedCartons = sum(result.lines, (l) => l.quantity);
  const allocatedCartons = sum(result.lines, (l) => of(l).allocated);
  const shippedCartons = sum(result.lines, (l) => of(l).shipped);
  const lateOrders = new Set(result.lines.filter((l) => of(l).shippedOnTime < l.quantity).map((l) => l.orderId));
  const otifOrders = scenario.orders.length - lateOrders.size;
  const baselineDistance = sum(result.tours, (t) => t.baselineDistance);
  const optimisedDistance = sum(result.tours, (t) => t.optimisedDistance);

  const worst = scenario.customers
    .map(({ id }) => {
      const own = result.lines.filter((l) => l.customerId === id);
      return { id, ordered: sum(own, (l) => l.quantity), shipped: sum(own, (l) => of(l).shipped) };
    })
    .filter(({ ordered }) => ordered > 0)
    .sort((a, b) => a.shipped * b.ordered - b.shipped * a.ordered || (a.id < b.id ? -1 : 1))[0];

  return {
    orderedCartons,
    allocatedCartons,
    shippedCartons,
    fillRate: ratio(shippedCartons, orderedCartons),
    orders: scenario.orders.length,
    otifOrders,
    otif: ratio(otifOrders, scenario.orders.length),
    revenue: sum(result.invoices, (i) => i.amount),
    grossMargin: sum(result.lines, (l) => l.unitMargin * of(l).shipped),
    backorderCartons: orderedCartons - shippedCartons,
    waitingForStock: orderedCartons - allocatedCartons,
    waitingForPicking: allocatedCartons - shippedCartons,
    worstCustomerId: worst?.id ?? "",
    worstCustomerFillRate: worst ? worst.shipped / worst.ordered : 0,
    baselineDistance,
    optimisedDistance,
    distanceSaved: ratio(baselineDistance - optimisedDistance, baselineDistance),
  };
}

export function calculateTierKpis(scenario: Scenario, result: SimulationResult): TierKpis[] {
  const totals = totalsByLine(scenario, result);
  return TIERS.map((tier) => {
    const own = result.lines.filter((l) => l.tier === tier);
    const of = (l: (typeof own)[number]) => totals.get(lineKey(l.orderId, l.lineNo))!;
    const orderedCartons = sum(own, (l) => l.quantity);
    const allocated = sum(own, (l) => of(l).allocated);
    const shippedCartons = sum(own, (l) => of(l).shipped);
    const reservedCartonDays = sum(own, (l) => of(l).reservedCartonDays);
    return {
      tier,
      orderedCartons,
      shippedCartons,
      fillRate: ratio(shippedCartons, orderedCartons),
      waitingForPicking: allocated - shippedCartons,
      reservedCartonDays,
      averagePickingDelay: ratio(reservedCartonDays, allocated),
    };
  });
}
