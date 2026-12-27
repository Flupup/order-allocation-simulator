import { describe, expect, it } from "vitest";
import { allocate, type OpenLine } from "../../src/engine/allocation";
import type { Tier } from "../../src/engine/types";

const line = (sequence: number, open: number, tier: Tier = "Small", unitMargin = 0, lineNo = 1): OpenLine => ({
  open,
  line: {
    orderId: `SO${sequence}`,
    sequence,
    lineNo,
    tier,
    unitMargin,
    productId: "P1",
    customerId: "C",
    quantity: open,
    orderDay: 1,
    netUnitPrice: 0,
  },
});

describe("allocation", () => {
  it("first come, first served follows order sequence, whatever order the lines are passed in", () => {
    expect(allocate(10, [line(2, 8), line(1, 8)], "fcfs")).toEqual([2, 8]);
  });

  it("key customers first ranks by tier, then by order sequence", () => {
    const lines = [line(1, 5, "Small"), line(2, 5, "Standard"), line(3, 5, "Key"), line(4, 5, "Key")];
    expect(allocate(12, lines, "key")).toEqual([0, 2, 5, 5]);
  });

  it("highest margin first ranks by unit margin, then by order sequence", () => {
    const lines = [line(1, 5, "Key", 10), line(2, 5, "Key", 30), line(3, 5, "Key", 30)];
    expect(allocate(8, lines, "margin")).toEqual([0, 5, 3]);
  });

  it("the line number breaks the last tie", () => {
    const lines = [line(1, 5, "Key", 10, 2), line(1, 5, "Key", 10, 1)];
    for (const policy of ["fcfs", "key", "margin"] as const) expect(allocate(6, lines, policy)).toEqual([1, 5]);
    expect(allocate(3, lines, "proportional")).toEqual([1, 2]);
  });

  it("proportional gives leftover cartons to the largest remainders", () => {
    // Shares of 10 over 3, 4, 8 are 2.00, 2.67, 5.33. The leftover carton goes to 2.67.
    expect(allocate(10, [line(1, 3), line(2, 4), line(3, 8)], "proportional")).toEqual([2, 3, 5]);
  });

  it("proportional breaks remainder ties by the earlier order sequence", () => {
    expect(allocate(4, [line(3, 5), line(1, 5), line(2, 5)], "proportional")).toEqual([1, 2, 1]);
  });

  it("proportional gives everyone everything when stock covers it", () => {
    expect(allocate(99, [line(1, 3), line(2, 4)], "proportional")).toEqual([3, 4]);
  });
});
