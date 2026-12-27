import { binCode } from "../engine/routing";
import { TIERS, type PickTour, type Scenario, type SimulationResult, type Tier } from "../engine/types";

/** The order in which each day plays. */
export type StepKind = "receive" | "orders" | "pick" | "load" | "note";

const STEP_MS: Record<StepKind, number> = { receive: 3000, orders: 1800, pick: 3400, load: 1500, note: 2000 };

export interface Step {
  kind: StepKind;
  start: number;
  end: number;
}

export type StockByBin = Record<string, number>;

/** One of the few shops the scene draws. Cartons cover all of its orders. */
export interface ShopDay {
  customerId: string;
  name: string;
  tier: Tier;
  ordered: number;
  sent: number;
  /** Still owed before today's delivery, today's order included. */
  owedBefore: number;
  owedAfter: number;
}

export interface DayPlan {
  day: number;
  received: number;
  orders: number;
  ordered: number;
  picked: number;
  shipped: number;
  shippedOrders: number;
  invoiced: number;
  invoicedAmount: number;
  /** Cartons all customers still wait for at the end of the day. */
  owedAfter: number;
  stockAtStart: StockByBin;
  receivedByBin: StockByBin;
  pickedByBin: StockByBin;
  shops: ShopDay[];
  /** The one pick tour the scene follows. */
  tour: PickTour | null;
  steps: Step[];
}

export interface Timeline {
  days: DayPlan[];
  duration: number;
}

const total = <T>(items: T[], value: (item: T) => number) => items.reduce((sum, item) => sum + value(item), 0);
const linesOf = (o: { lines: { quantity: number }[] }) => total(o.lines, (l) => l.quantity);

/** One shop per tier: the one with the most orders, so the choice does not depend on how it was served. */
export function representativeShops({ customers, orders }: Scenario): string[] {
  const orderCount = (id: string) => orders.filter((o) => o.customerId === id).length;
  return TIERS.flatMap((tier) => {
    const [first, ...others] = customers.filter((c) => c.tier === tier);
    if (!first) return [];
    return [others.reduce((best, c) => (orderCount(c.id) > orderCount(best.id) ? c : best), first).id];
  });
}

/** Rearranges an engine result into what happens on screen. It only adds up, it never decides anything. */
export function buildTimeline(scenario: Scenario, result: SimulationResult): Timeline {
  const binOf = new Map(scenario.batches.map((b) => [b.id, binCode(b)]));
  const customerOf = new Map(scenario.orders.map((o) => [o.id, o.customerId]));
  const shopIds = representativeShops(scenario);

  const stock: StockByBin = {};
  for (const batch of scenario.batches) {
    stock[binCode(batch)] ??= 0;
    if (batch.receiptDay < 1) stock[binCode(batch)]! += batch.quantity;
  }
  const owed = new Map(scenario.customers.map((c) => [c.id, 0]));

  const days: DayPlan[] = [];
  let clock = 0;
  for (let day = 1; day <= scenario.days; day++) {
    const receipts = scenario.batches.filter((b) => b.receiptDay === day);
    const orders = scenario.orders.filter((o) => o.orderDay === day);
    const picks = result.picks.filter((p) => p.day === day);
    const shipments = result.shipments.filter((s) => s.day === day);
    const invoices = result.invoices.filter((i) => i.day === day);

    const stockAtStart = { ...stock };
    const receivedByBin: StockByBin = {};
    for (const b of receipts) addTo(receivedByBin, binCode(b), b.quantity);
    const pickedByBin: StockByBin = {};
    for (const p of picks) addTo(pickedByBin, binOf.get(p.batchId)!, p.quantity);
    for (const [bin, quantity] of Object.entries(receivedByBin)) addTo(stock, bin, quantity);
    for (const [bin, quantity] of Object.entries(pickedByBin)) addTo(stock, bin, -quantity);

    const ownOrders = (id: string) => total(orders.filter((o) => o.customerId === id), linesOf);
    const ownShipments = (id: string) => total(shipments.filter((s) => customerOf.get(s.orderId) === id), linesOf);
    const shops: ShopDay[] = [];
    for (const { id, name, tier } of scenario.customers) {
      const ordered = ownOrders(id);
      const sent = ownShipments(id);
      const owedBefore = owed.get(id)! + ordered;
      owed.set(id, owedBefore - sent);
      if (shopIds.includes(id)) {
        shops.push({ customerId: id, name, tier, ordered, sent, owedBefore, owedAfter: owedBefore - sent });
      }
    }

    const received = total(receipts, (b) => b.quantity);
    const picked = total(picks, (p) => p.quantity);
    const kinds: StepKind[] = [
      ...(received > 0 ? (["receive"] as const) : []),
      "orders",
      ...(picked > 0 ? (["pick", "load"] as const) : []),
      "note",
    ];
    const steps = kinds.map((kind) => {
      const start = clock;
      clock += STEP_MS[kind];
      return { kind, start, end: clock };
    });

    days.push({
      day,
      received,
      orders: orders.length,
      ordered: total(orders, linesOf),
      picked,
      shipped: total(shipments, linesOf),
      shippedOrders: shipments.length,
      invoiced: total(invoices, linesOf),
      invoicedAmount: total(invoices, (i) => i.amount),
      owedAfter: total([...owed.values()], (cartons) => cartons),
      stockAtStart,
      receivedByBin,
      pickedByBin,
      shops,
      tour: chooseTour(result.tours.filter((t) => t.day === day), (t) => shopIds.includes(customerOf.get(t.orderId)!)),
      steps,
    });
  }
  return { days, duration: clock };
}

function addTo(stock: StockByBin, bin: string, quantity: number) {
  stock[bin] = (stock[bin] ?? 0) + quantity;
}

/** Follow a drawn shop's order if one is picked today, and prefer the tour with the most stops. */
function chooseTour(tours: PickTour[], isDrawn: (t: PickTour) => boolean): PickTour | null {
  const drawn = tours.filter(isDrawn);
  const candidates = drawn.length > 0 ? drawn : tours;
  return candidates.reduce<PickTour | null>(
    (best, t) => (best && best.optimisedStops.length >= t.optimisedStops.length ? best : t),
    null,
  );
}

export interface Totals {
  received: number;
  picked: number;
  shipped: number;
  invoiced: number;
  invoicedAmount: number;
}

export interface Frame {
  plan: DayPlan;
  step: StepKind;
  /** 0 at the start of the step, 1 at the end. */
  progress: number;
  /** Cartons in each bin at this moment. */
  stock: StockByBin;
  pickedToday: number;
  /** Everything that has happened since the start of day 1. */
  totals: Totals;
}

/** The moment today's delivery note is finished. From there it is the next day's. */
export function endOfNextDay({ days, duration }: Timeline, time: number): number {
  return days.map((d) => d.steps.at(-1)!.end).find((end) => end > time) ?? duration;
}

/** What the scene shows at a moment in time. The same moment always gives the same picture. */
export function frameAt({ days, duration }: Timeline, time: number): Frame {
  const now = Math.min(Math.max(time, 0), duration);
  const plan = days.find((d) => now <= d.steps.at(-1)!.end)!;
  const step = plan.steps.find((s) => now <= s.end)!;
  const progress = (now - step.start) / (step.end - step.start);

  /** How far a step of this day has come: 0 before it, 1 after it. */
  const done = (kind: StepKind) => {
    const own = plan.steps.find((s) => s.kind === kind);
    if (!own) return 0;
    return own === step ? progress : own.start < step.start ? 1 : 0;
  };
  const received = done("receive");
  const picked = done("pick");
  const shipped = done("load");
  const invoiced = done("note");

  const stock: StockByBin = {};
  for (const [bin, atStart] of Object.entries(plan.stockAtStart)) {
    stock[bin] =
      atStart + Math.round((plan.receivedByBin[bin] ?? 0) * received) - Math.round((plan.pickedByBin[bin] ?? 0) * picked);
  }

  const before = days.filter((d) => d.day < plan.day);
  const soFar = (value: (d: DayPlan) => number, share: number) => total(before, value) + Math.round(value(plan) * share);
  return {
    plan,
    step: step.kind,
    progress,
    stock,
    pickedToday: Math.round(plan.picked * picked),
    totals: {
      received: soFar((d) => d.received, received),
      picked: soFar((d) => d.picked, picked),
      shipped: soFar((d) => d.shipped, shipped),
      invoiced: soFar((d) => d.invoiced, invoiced),
      invoicedAmount: soFar((d) => d.invoicedAmount, invoiced),
    },
  };
}

export type Mood = "full" | "part" | "none";

/** How a shop feels about today's delivery. Null when it was not waiting for anything. */
export function moodOf({ owedBefore, owedAfter, sent }: ShopDay): Mood | null {
  if (owedBefore === 0) return null;
  if (owedAfter === 0) return "full";
  return sent > 0 ? "part" : "none";
}
