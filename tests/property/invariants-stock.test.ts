import { describe, expect, it } from "vitest";
import { always, daysOf, shipmentLines, total } from "../support/always";

describe("invariants, stock and documents", () => {
  it("1. shipped <= allocated <= ordered, for every line, every day", async () => {
    await always((scenario, result) => {
      const shipped = shipmentLines(result);
      for (const line of result.lines) {
        for (const day of daysOf(scenario)) {
          const soFar = <T extends { day: number; orderId: string; lineNo: number; quantity: number }>(items: T[]) =>
            total(items.filter((x) => x.day <= day && x.orderId === line.orderId && x.lineNo === line.lineNo));
          expect(soFar(shipped)).toBeLessThanOrEqual(soFar(result.allocations));
          expect(soFar(result.allocations)).toBeLessThanOrEqual(line.quantity);
        }
      }
    });
  });

  it("2. stock in any bin is never negative, and nothing is picked before it is received", async () => {
    await always(({ batches }, { picks }) => {
      for (const batch of batches) {
        const taken = picks.filter((p) => p.batchId === batch.id);
        expect(total(taken)).toBeLessThanOrEqual(batch.quantity);
        for (const { day } of taken) expect(day).toBeGreaterThanOrEqual(batch.receiptDay);
      }
    });
  });

  it("3. received stock = shipped + remaining, per product", async () => {
    await always((scenario, result) => {
      const productOf = new Map(result.lines.map((l) => [`${l.orderId}#${l.lineNo}`, l.productId]));
      for (const { id } of scenario.products) {
        const batches = scenario.batches.filter((b) => b.productId === id && b.receiptDay <= scenario.days);
        const remaining = batches.map((b) => b.quantity - total(result.picks.filter((p) => p.batchId === b.id)));
        const shipped = total(shipmentLines(result).filter((l) => productOf.get(`${l.orderId}#${l.lineNo}`) === id));
        expect(shipped + remaining.reduce((a, b) => a + b, 0)).toBe(total(batches));
      }
    });
  });

  it("4. cartons picked per day <= capacity", async () => {
    await always((scenario, { picks }) => {
      for (const day of daysOf(scenario)) {
        expect(total(picks.filter((p) => p.day === day))).toBeLessThanOrEqual(scenario.capacityPerDay);
      }
    });
  });

  it("5. invoiced quantity = shipped quantity, at the net unit price", async () => {
    await always((_, { shipments, invoices, lines }) => {
      expect(invoices.map((i) => [i.day, i.orderId, i.lines.map((l) => [l.lineNo, l.quantity])])).toEqual(
        shipments.map((s) => [s.day, s.orderId, s.lines.map((l) => [l.lineNo, l.quantity])]),
      );
      for (const invoice of invoices) {
        const amounts = invoice.lines.map((l) => {
          const priced = lines.find((p) => p.orderId === invoice.orderId && p.lineNo === l.lineNo)!;
          return priced.netUnitPrice * l.quantity;
        });
        expect(invoice.amount).toBe(amounts.reduce((a, b) => a + b, 0));
      }
    });
  });

  it("6. nothing is allocated before the order day or before the stock is received", async () => {
    await always((scenario, { allocations, lines }) => {
      const lineOf = new Map(lines.map((l) => [`${l.orderId}#${l.lineNo}`, l]));
      for (const a of allocations) {
        expect(a.day).toBeGreaterThanOrEqual(lineOf.get(`${a.orderId}#${a.lineNo}`)!.orderDay);
      }
      for (const { id } of scenario.products) {
        for (const day of daysOf(scenario)) {
          const received = total(scenario.batches.filter((b) => b.productId === id && b.receiptDay <= day));
          const allocated = total(
            allocations.filter((a) => a.day <= day && lineOf.get(`${a.orderId}#${a.lineNo}`)!.productId === id),
          );
          expect(allocated).toBeLessThanOrEqual(received);
        }
      }
    });
  });
});
