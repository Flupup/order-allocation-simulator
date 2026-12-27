/** Business rules broken on purpose. Each `find` must occur exactly once in its file. */
export const MUTANTS = [
  {
    rule: "FIFO: newest stock is picked first",
    file: "src/engine/simulate.ts",
    find: "a.receiptDay - b.receiptDay",
    replace: "b.receiptDay - a.receiptDay",
  },
  {
    rule: "Capacity: the daily picking limit is never used up",
    file: "src/engine/simulate.ts",
    find: "capacityLeft -= quantity;",
    replace: "",
  },
  {
    rule: "Volume discount: starts at 51 cartons instead of 50",
    file: "src/engine/pricing.ts",
    find: "orderedQuantity >= VOLUME_THRESHOLD",
    replace: "orderedQuantity > VOLUME_THRESHOLD",
  },
  {
    rule: "Backorder: the remainder is cancelled the same day",
    file: "src/engine/simulate.ts",
    find: "line.orderDay <= day &&",
    replace: "line.orderDay === day &&",
  },
  {
    rule: "Reserved stock: cartons waiting for picking are given away again",
    file: "src/engine/simulate.ts",
    find: "allocate(onHand - reserved,",
    replace: "allocate(onHand + 0 * reserved,",
  },
  {
    rule: "Key customers first: the tier is ignored",
    file: "src/engine/policy.ts",
    find: "TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) ||",
    replace: "",
  },
  {
    rule: "Proportional: leftover cartons are not handed out",
    file: "src/engine/allocation.ts",
    find: "= quantity + 1;",
    replace: "= quantity;",
  },
  {
    rule: "Walking: the back cross-aisle does not exist",
    file: "src/engine/routing.ts",
    find: "Math.min(viaFront, viaBack)",
    replace: "(viaFront + 0 * viaBack)",
  },
  {
    rule: "Picking queue: highest margin first is picked in order sequence",
    file: "src/engine/simulate.ts",
    find: "RANKING[policy](a.line, b.line)",
    replace: 'RANKING[policy === "margin" ? "fcfs" : policy](a.line, b.line)',
  },
  {
    rule: "Picking queue: proportional is picked by margin",
    file: "src/engine/simulate.ts",
    find: "RANKING[policy](a.line, b.line)",
    replace: 'RANKING[policy === "proportional" ? "margin" : policy](a.line, b.line)',
  },
  {
    rule: "FIFO: the bin code tie-breaker is reversed",
    file: "src/engine/simulate.ts",
    find: "compareText(binCode(a), binCode(b))",
    replace: "compareText(binCode(b), binCode(a))",
  },
  {
    rule: "KPI: an order is on time when any part of it is",
    file: "src/engine/kpis.ts",
    find: "of(l).shippedOnTime < l.quantity",
    replace: "of(l).shippedOnTime === 0",
  },
];
