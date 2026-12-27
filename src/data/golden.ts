import type { Batch, Customer, Order, Product, Scenario, Tier } from "../engine/types";

/** Small hand-calculated scenarios. The expected results live in tests/golden. */

const P1: Product = { id: "P1", name: "Product 1", listPrice: 100_000, unitCost: 80_000 };

const customer = (id: string, tier: Tier): Customer => ({ id, name: `Customer ${id}`, tier });

const batch = (productId: string, aisle: number, bay: number, receiptDay: number, quantity: number): Batch => ({
  id: `${productId}/${aisle}-${bay}/${receiptDay}`,
  productId,
  aisle,
  bay,
  receiptDay,
  quantity,
});

function order(sequence: number, id: string, customerId: string, requestedDay: number, items: [string, number][]): Order {
  const lines = items.map(([productId, quantity], i) => ({ lineNo: i + 1, productId, quantity }));
  return { id, sequence, customerId, orderDay: 1, requestedDay, lines };
}

const S1: Scenario = {
  products: [P1, { id: "P2", name: "Product 2", listPrice: 50_000, unitCost: 35_000 }],
  customers: [customer("K", "Key"), customer("T", "Standard"), customer("S", "Small")],
  batches: [batch("P1", 1, 1, 0, 100), batch("P2", 2, 3, 0, 100)],
  orders: [
    order(1, "SO1", "K", 1, [["P1", 10], ["P2", 20]]),
    order(2, "SO2", "T", 2, [["P1", 50]]),
    order(3, "SO3", "S", 2, [["P2", 30]]),
  ],
  capacityPerDay: 1000,
  days: 2,
};

const S2: Scenario = {
  products: [P1],
  customers: [customer("A", "Small"), customer("B", "Small"), customer("C", "Key")],
  batches: [batch("P1", 1, 1, 0, 100)],
  orders: [
    order(1, "A", "A", 1, [["P1", 60]]),
    order(2, "B", "B", 1, [["P1", 45]]),
    order(3, "C", "C", 1, [["P1", 45]]),
  ],
  capacityPerDay: 1000,
  days: 1,
};

const S3: Scenario = {
  products: [P1],
  customers: [customer("A", "Standard")],
  batches: [batch("P1", 1, 1, 0, 60), batch("P1", 1, 2, 3, 40)],
  orders: [order(1, "A", "A", 2, [["P1", 100]])],
  capacityPerDay: 1000,
  days: 3,
};

const S4: Scenario = {
  products: [P1],
  customers: [customer("A", "Small"), customer("B", "Standard"), customer("C", "Key")],
  batches: [batch("P1", 1, 1, 0, 500)],
  orders: [
    order(1, "A", "A", 1, [["P1", 40]]),
    order(2, "B", "B", 1, [["P1", 40]]),
    order(3, "C", "C", 1, [["P1", 40]]),
  ],
  capacityPerDay: 70,
  days: 2,
};

const S5: Scenario = {
  products: ["P1", "P2", "P3", "P4"].map((id) => ({ ...P1, id, name: `Product ${id.slice(1)}` })),
  customers: [customer("A", "Small")],
  batches: [
    batch("P1", 4, 8, -5, 6),
    batch("P1", 1, 2, -2, 20),
    batch("P2", 2, 9, 0, 50),
    batch("P3", 4, 1, 0, 50),
    batch("P4", 1, 9, 0, 50),
  ],
  orders: [order(1, "A", "A", 1, [["P1", 10], ["P2", 5], ["P3", 8], ["P4", 6]])],
  capacityPerDay: 1000,
  days: 1,
};

export const GOLDEN = { S1, S2, S3, S4, S5 };
