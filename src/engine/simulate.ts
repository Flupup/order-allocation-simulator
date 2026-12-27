import { allocate, type OpenLine } from "./allocation";
import { RANKING } from "./policy";
import { netUnitPrice } from "./pricing";
import { MAX_STOPS_PER_TOUR, binCode, binPoint, shortestTour, tourDistance } from "./routing";
import type {
  Allocation,
  Batch,
  Invoice,
  InvoiceLine,
  Order,
  Pick,
  PickTour,
  Policy,
  PricedLine,
  Scenario,
  Shipment,
  SimulationResult,
} from "./types";
import { validateScenario } from "./validate";

interface LineState {
  line: PricedLine;
  allocated: number;
  picked: number;
}

interface BatchState {
  batch: Batch;
  remaining: number;
}

type UntouredPick = Omit<Pick, "tourNo"> & { batch: Batch };

export function simulate(scenario: Scenario, policy: Policy): SimulationResult {
  validateScenario(scenario);

  const lines = priceLines(scenario);
  const priceOf = new Map(lines.map((l) => [lineKey(l), l.netUnitPrice]));
  const states: LineState[] = lines.map((line) => ({ line, allocated: 0, picked: 0 }));
  const pickQueue = [...states].sort((a, b) => RANKING[policy](a.line, b.line));
  const shelves = stockByProduct(scenario);
  const orders = [...scenario.orders].sort((a, b) => a.sequence - b.sequence);

  const result: SimulationResult = { policy, lines, allocations: [], picks: [], tours: [], shipments: [], invoices: [] };

  for (let day = 1; day <= scenario.days; day++) {
    result.allocations.push(...allocateDay(day, policy, states, shelves));
    const picksOf = Map.groupBy(pickDay(day, scenario.capacityPerDay, pickQueue, shelves), (pick) => pick.orderId);

    for (const order of orders) {
      const orderPicks = picksOf.get(order.id);
      if (!orderPicks) continue;
      orderPicks.sort((a, b) => a.lineNo - b.lineNo);

      const { tours, tourOfBin } = planTours(day, order.id, orderPicks);
      result.tours.push(...tours);
      for (const { batch, ...pick } of orderPicks) {
        result.picks.push({ ...pick, tourNo: tourOfBin.get(binCode(batch))! });
      }
      const shipment = ship(day, order, orderPicks);
      result.shipments.push(shipment);
      result.invoices.push(invoice(shipment, priceOf));
    }
  }
  return result;
}

function priceLines({ orders, products, customers }: Scenario): PricedLine[] {
  const productById = new Map(products.map((p) => [p.id, p]));
  const customerById = new Map(customers.map((c) => [c.id, c]));
  return [...orders]
    .sort((a, b) => a.sequence - b.sequence)
    .flatMap((order) => {
      const { tier } = customerById.get(order.customerId)!;
      return [...order.lines]
        .sort((a, b) => a.lineNo - b.lineNo)
        .map((line) => {
          const product = productById.get(line.productId)!;
          const price = netUnitPrice(product.listPrice, tier, line.quantity);
          return {
            ...line,
            orderId: order.id,
            sequence: order.sequence,
            customerId: order.customerId,
            tier,
            orderDay: order.orderDay,
            netUnitPrice: price,
            unitMargin: price - product.unitCost,
          };
        });
    });
}

/** Batches per product in FIFO order: oldest receipt first, then bin code. */
function stockByProduct({ products, batches }: Scenario): Map<string, BatchState[]> {
  return new Map(
    products.map(({ id }) => [
      id,
      batches
        .filter((batch) => batch.productId === id)
        .sort((a, b) => a.receiptDay - b.receiptDay || compareText(binCode(a), binCode(b)) || compareText(a.id, b.id))
        .map((batch) => ({ batch, remaining: batch.quantity })),
    ]),
  );
}

const lineKey = ({ orderId, lineNo }: { orderId: string; lineNo: number }) => `${orderId}#${lineNo}`;

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function allocateDay(
  day: number,
  policy: Policy,
  states: LineState[],
  shelves: Map<string, BatchState[]>,
): Allocation[] {
  const allocations: Allocation[] = [];
  for (const [productId, shelf] of shelves) {
    const ofProduct = states.filter(({ line }) => line.productId === productId);
    const onHand = shelf.reduce((sum, { batch, remaining }) => sum + (batch.receiptDay <= day ? remaining : 0), 0);
    const reserved = ofProduct.reduce((sum, { allocated, picked }) => sum + allocated - picked, 0);

    const waiting = ofProduct.filter(({ line, allocated }) => line.orderDay <= day && allocated < line.quantity);
    const openLines: OpenLine[] = waiting.map(({ line, allocated }) => ({ line, open: line.quantity - allocated }));
    const granted = allocate(onHand - reserved, openLines, policy);

    waiting.forEach((state, i) => {
      const quantity = granted[i]!;
      if (quantity === 0) return;
      state.allocated += quantity;
      allocations.push({ day, orderId: state.line.orderId, lineNo: state.line.lineNo, quantity });
    });
  }
  return allocations;
}

function pickDay(
  day: number,
  capacity: number,
  queue: LineState[],
  shelves: Map<string, BatchState[]>,
): UntouredPick[] {
  const picks: UntouredPick[] = [];
  let capacityLeft = capacity;
  for (const state of queue) {
    let toPick = Math.min(state.allocated - state.picked, capacityLeft);
    for (const slot of shelves.get(state.line.productId)!) {
      if (toPick === 0) break;
      if (slot.batch.receiptDay > day || slot.remaining === 0) continue;
      const quantity = Math.min(slot.remaining, toPick);
      slot.remaining -= quantity;
      state.picked += quantity;
      toPick -= quantity;
      capacityLeft -= quantity;
      const { orderId, lineNo } = state.line;
      picks.push({ day, orderId, lineNo, quantity, batchId: slot.batch.id, batch: slot.batch });
    }
  }
  return picks;
}

/** One tour per order per day, visiting each bin once, split when it has more than ten stops. */
function planTours(day: number, orderId: string, picks: UntouredPick[]) {
  const stops = [...new Map(picks.map(({ batch }) => [binCode(batch), batch])).values()];
  const tours: PickTour[] = [];
  const tourOfBin = new Map<string, number>();
  for (let start = 0; start < stops.length; start += MAX_STOPS_PER_TOUR) {
    const baseline = stops.slice(start, start + MAX_STOPS_PER_TOUR);
    const optimised = shortestTour(baseline);
    const tourNo = tours.length + 1;
    for (const stop of baseline) tourOfBin.set(binCode(stop), tourNo);
    tours.push({
      day,
      orderId,
      tourNo,
      baselineStops: baseline.map(binCode),
      optimisedStops: optimised.stops.map(binCode),
      baselineDistance: tourDistance(baseline.map(binPoint)),
      optimisedDistance: optimised.distance,
    });
  }
  return { tours, tourOfBin };
}

function ship(day: number, order: Order, picks: UntouredPick[]): Shipment {
  const perLine = new Map<number, number>();
  for (const { lineNo, quantity } of picks) perLine.set(lineNo, (perLine.get(lineNo) ?? 0) + quantity);
  return {
    id: `DN-${order.id}-${day}`,
    day,
    orderId: order.id,
    lines: [...perLine].map(([lineNo, quantity]) => ({ lineNo, quantity })),
  };
}

function invoice(shipment: Shipment, priceOf: Map<string, number>): Invoice {
  const lines: InvoiceLine[] = shipment.lines.map(({ lineNo, quantity }) => {
    const netUnitPrice = priceOf.get(lineKey({ orderId: shipment.orderId, lineNo }))!;
    return { lineNo, quantity, netUnitPrice, amount: netUnitPrice * quantity };
  });
  return {
    id: shipment.id.replace("DN-", "INV-"),
    shipmentId: shipment.id,
    day: shipment.day,
    orderId: shipment.orderId,
    lines,
    amount: lines.reduce((sum, line) => sum + line.amount, 0),
  };
}
