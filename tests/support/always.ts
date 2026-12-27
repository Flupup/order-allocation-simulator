import * as fc from "fast-check";
import { simulate } from "../../src/engine/simulate";
import { POLICIES, type Scenario, type SimulationResult } from "../../src/engine/types";
import { scenarioArbitrary } from "./scenarios";

export const RUNS = 1000;

/** Checks a rule on 1,000 random scenarios, each under all four policies. */
export async function always(rule: (scenario: Scenario, result: SimulationResult) => void): Promise<void> {
  await fc.assert(
    fc.property(scenarioArbitrary, (scenario) => {
      for (const policy of POLICIES) rule(scenario, simulate(scenario, policy));
    }),
    { numRuns: RUNS, seed: 2027 },
  );
}

export const total = (items: { quantity: number }[]) => items.reduce((sum, { quantity }) => sum + quantity, 0);
export const shipmentLines = (r: SimulationResult) =>
  r.shipments.flatMap((s) => s.lines.map((l) => ({ ...l, day: s.day, orderId: s.orderId })));
export const daysOf = (s: Scenario) => Array.from({ length: s.days }, (_, i) => i + 1);
