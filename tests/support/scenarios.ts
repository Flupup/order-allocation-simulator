import * as fc from "fast-check";
import { TIERS, type Scenario } from "../../src/engine/types";

/** Random scenarios: tight or ample stock, late receipts, shared bins, repeated products, any capacity. */
export const scenarioArbitrary: fc.Arbitrary<Scenario> = fc
  .record({ productCount: fc.integer({ min: 1, max: 4 }), days: fc.integer({ min: 1, max: 5 }) })
  .chain(({ productCount, days }) => {
    const productId = fc.integer({ min: 1, max: productCount }).map((n) => `P${n}`);
    return fc.record({
      days: fc.constant(days),
      capacityPerDay: fc.integer({ min: 0, max: 200 }),
      products: fc
        .array(fc.record({ listPrice: fc.integer({ min: 1, max: 300_000 }), cost: fc.integer({ min: 70, max: 88 }) }), {
          minLength: productCount,
          maxLength: productCount,
        })
        .map((items) =>
          items.map(({ listPrice, cost }, i) => ({
            id: `P${i + 1}`,
            name: `Product ${i + 1}`,
            listPrice,
            unitCost: Math.floor((listPrice * cost) / 100),
          })),
        ),
      customers: fc
        .array(fc.constantFrom(...TIERS), { minLength: 4, maxLength: 4 })
        .map((tiers) => tiers.map((tier, i) => ({ id: `C${i + 1}`, name: `Customer ${i + 1}`, tier }))),
      batches: fc
        .array(
          fc.record({
            productId,
            aisle: fc.integer({ min: 1, max: 4 }),
            bay: fc.integer({ min: 1, max: 10 }),
            receiptDay: fc.integer({ min: -3, max: days + 1 }),
            quantity: fc.integer({ min: 0, max: 60 }),
          }),
          { maxLength: 10 },
        )
        .map((items) => items.map((item, i) => ({ id: `B${i + 1}`, ...item }))),
      orders: fc
        .array(
          fc.record({
            customerId: fc.integer({ min: 1, max: 4 }).map((n) => `C${n}`),
            orderDay: fc.integer({ min: 1, max: days }),
            wait: fc.integer({ min: 0, max: 2 }),
            items: fc.array(fc.record({ productId, quantity: fc.integer({ min: 1, max: 80 }) }), {
              minLength: 1,
              maxLength: 5,
            }),
          }),
          { maxLength: 8 },
        )
        .map((items) =>
          items.map(({ customerId, orderDay, wait, items: lines }, i) => ({
            id: `SO${i + 1}`,
            sequence: i + 1,
            customerId,
            orderDay,
            requestedDay: orderDay + wait,
            lines: lines.map((line, j) => ({ lineNo: j + 1, ...line })),
          })),
        ),
    });
  });
