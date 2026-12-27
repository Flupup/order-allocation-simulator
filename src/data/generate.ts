import { AISLES, BAYS } from "../engine/routing";
import { TIERS, type Batch, type Bin, type Customer, type Order, type Product, type Scenario, type Tier } from "../engine/types";
import { CUSTOMER_NAMES, PRODUCT_NAMES } from "./catalogue";
import { createRandom, type Random } from "./random";

export const DEMO_SEED = 2027;
export const SIMULATION_DAYS = 6;
const ORDER_COUNT = 300;
const LAST_ORDER_DAY = 5;

export const CONDITIONS = ["normal", "shortage", "peak"] as const;
export type Condition = (typeof CONDITIONS)[number];

interface ConditionRule {
  /** Stock as a share of each product's demand, in whole percent. */
  stockPercent: [min: number, max: number];
  /** Share of the stock that is there from the start. The rest arrives on day 3. */
  openingPercent: number;
  /** Daily picking capacity as a share of (total demand / days). */
  capacityPercent: number;
}

export const CONDITION_RULES: Record<Condition, ConditionRule> = {
  normal: { stockPercent: [110, 140], openingPercent: 100, capacityPercent: 130 },
  shortage: { stockPercent: [60, 100], openingPercent: 60, capacityPercent: 110 },
  peak: { stockPercent: [64, 106], openingPercent: 60, capacityPercent: 80 },
};

export const SECOND_RECEIPT_DAY = 3;

/** How often a customer orders relative to the others, and the size of its order lines. */
const TIER_DEMAND: Record<Tier, { weight: number; cartons: [min: number, max: number] }> = {
  Key: { weight: 10, cartons: [10, 80] },
  Standard: { weight: 6, cartons: [5, 45] },
  Small: { weight: 3, cartons: [2, 20] },
};

/** The same seed gives the same products, customers and orders in every condition. Only supply differs. */
export function generateScenario(condition: Condition, seed: number = DEMO_SEED): Scenario {
  const random = createRandom(seed);
  const products = createProducts(random);
  const customers = createCustomers();
  const orders = createOrders(random, products, customers);

  // Supply has its own random stream, so changing it can never change the orders.
  const supplyRandom = createRandom(seed * 10 + CONDITIONS.indexOf(condition) + 1);
  const rule = CONDITION_RULES[condition];
  const totalDemand = orders.flatMap((o) => o.lines).reduce((sum, l) => sum + l.quantity, 0);
  return {
    products,
    customers,
    orders,
    batches: createBatches(supplyRandom, rule, products, orders, createBinPlan(random, products)),
    capacityPerDay: Math.floor((totalDemand * rule.capacityPercent) / (100 * SIMULATION_DAYS)),
    days: SIMULATION_DAYS,
  };
}

function createProducts(random: Random): Product[] {
  return PRODUCT_NAMES.map((name, i) => {
    const listPrice = random.int(80, 600) * 500;
    return {
      id: `P${pad(i + 1, 2)}`,
      name,
      listPrice,
      unitCost: Math.round((listPrice * random.int(700, 880)) / 1000),
    };
  });
}

function createCustomers(): Customer[] {
  return TIERS.flatMap((tier) => CUSTOMER_NAMES[tier].map((name) => ({ name, tier }))).map((customer, i) => ({
    id: `C${pad(i + 1, 2)}`,
    ...customer,
  }));
}

function createOrders(random: Random, products: Product[], customers: Customer[]): Order[] {
  const customerLottery = customers.flatMap((c) => Array<Customer>(TIER_DEMAND[c.tier].weight).fill(c));
  const orderDays = Array.from({ length: ORDER_COUNT }, () => random.int(1, LAST_ORDER_DAY)).sort((a, b) => a - b);
  return orderDays.map((orderDay, i) => {
    const customer = random.pick(customerLottery);
    const [min, max] = TIER_DEMAND[customer.tier].cartons;
    const chosen = random.shuffle(products).slice(0, random.int(1, 6));
    return {
      id: `SO${pad(i + 1, 3)}`,
      sequence: i + 1,
      customerId: customer.id,
      orderDay,
      requestedDay: orderDay + 1,
      lines: chosen.map(({ id }, j) => ({ lineNo: j + 1, productId: id, quantity: random.int(min, max) })),
    };
  });
}

/** Two bins per product, scattered over all 40 bins. */
function createBinPlan(random: Random, products: Product[]): Map<string, [Bin, Bin]> {
  const bins: Bin[] = [];
  for (let aisle = 1; aisle <= AISLES; aisle++) for (let bay = 1; bay <= BAYS; bay++) bins.push({ aisle, bay });
  const scattered = random.shuffle(bins);
  return new Map(products.map(({ id }, i) => [id, [scattered[2 * i]!, scattered[2 * i + 1]!]]));
}

function createBatches(
  random: Random,
  rule: ConditionRule,
  products: Product[],
  orders: Order[],
  binPlan: Map<string, [Bin, Bin]>,
): Batch[] {
  const batches: Batch[] = [];
  const add = (productId: string, bin: Bin, receiptDay: number, quantity: number) => {
    if (quantity > 0) batches.push({ id: `B${pad(batches.length + 1, 3)}`, productId, ...bin, receiptDay, quantity });
  };
  for (const { id } of products) {
    const lines = orders.flatMap((o) => o.lines).filter((l) => l.productId === id);
    const demand = lines.reduce((sum, l) => sum + l.quantity, 0);
    const stock = Math.round((demand * random.int(...rule.stockPercent)) / 100);
    const opening = Math.round((stock * rule.openingPercent) / 100);
    const older = Math.round(opening / 2);
    const [firstBin, secondBin] = binPlan.get(id)!;
    add(id, firstBin, -random.int(1, 9), older);
    add(id, secondBin, 0, opening - older);
    // The older half is picked first, so its bin is the one that gets refilled.
    add(id, firstBin, SECOND_RECEIPT_DAY, stock - opening);
  }
  return batches;
}

const pad = (n: number, width: number) => String(n).padStart(width, "0");
