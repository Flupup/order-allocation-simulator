import { CONDITIONS, generateScenario, type Condition } from "../data/generate";
import { calculateKpis } from "../engine/kpis";
import { simulate } from "../engine/simulate";
import { POLICIES, type Policy, type Scenario } from "../engine/types";

/** What stops more cartons from leaving. "both" means that each one helps, or that only the two together do. */
export type Limit = "stock" | "picking" | "both" | "neither";

export const EXTRA_PERCENT = 10;

/** The same week with more goods in every batch, more cartons picked per day, or both. */
export function withMore(scenario: Scenario, more: { stock?: boolean; picking?: boolean }): Scenario {
  const factor = (100 + EXTRA_PERCENT) / 100;
  return {
    ...scenario,
    batches: more.stock ? scenario.batches.map((b) => ({ ...b, quantity: Math.round(b.quantity * factor) })) : scenario.batches,
    capacityPerDay: more.picking ? Math.floor(scenario.capacityPerDay * factor) : scenario.capacityPerDay,
  };
}

export interface LimitTest {
  limit: Limit;
  shipped: number;
  /** Cartons shipped on top of that in the three test runs. */
  extraWithStock: number;
  extraWithPicking: number;
  extraWithBoth: number;
}

/** Finds the limit by trying: add stock, add pickers, and see whether more is shipped. */
export function testLimit(scenario: Scenario, policy: Policy): LimitTest {
  const shippedIn = (week: Scenario) => calculateKpis(week, simulate(week, policy)).shippedCartons;
  const shipped = shippedIn(scenario);
  const extraWithStock = shippedIn(withMore(scenario, { stock: true })) - shipped;
  const extraWithPicking = shippedIn(withMore(scenario, { picking: true })) - shipped;
  const extraWithBoth = shippedIn(withMore(scenario, { stock: true, picking: true })) - shipped;
  return { limit: limitFrom(extraWithStock, extraWithPicking, extraWithBoth), shipped, extraWithStock, extraWithPicking, extraWithBoth };
}

export function limitFrom(extraWithStock: number, extraWithPicking: number, extraWithBoth: number): Limit {
  if (extraWithStock > 0 && extraWithPicking > 0) return "both";
  if (extraWithStock > 0) return "stock";
  if (extraWithPicking > 0) return "picking";
  return extraWithBoth > 0 ? "both" : "neither";
}

export type WeekLimit = LimitTest & {
  condition: Condition;
  ordered: number;
  /** All stock of the week, opening and received. */
  stock: number;
  capacityPerDay: number;
  days: number;
  /** How much was added in the test runs. */
  extraPercent: number;
};

/** The limit of one condition. It only has one answer if all four policies agree. */
export function weekLimit(condition: Condition, seed?: number): WeekLimit {
  const scenario = generateScenario(condition, seed);
  const [first, ...others] = POLICIES.map((policy) => testLimit(scenario, policy));
  if (others.some((t) => JSON.stringify(t) !== JSON.stringify(first))) throw new Error(`The policies have different limits: ${condition}`);
  return {
    condition,
    ...first!,
    ordered: scenario.orders.flatMap((o) => o.lines).reduce((sum, l) => sum + l.quantity, 0),
    stock: scenario.batches.reduce((sum, b) => sum + b.quantity, 0),
    capacityPerDay: scenario.capacityPerDay,
    days: scenario.days,
    extraPercent: EXTRA_PERCENT,
  };
}

export const weekLimits = () => [...CONDITIONS].reverse().map((condition) => weekLimit(condition));
