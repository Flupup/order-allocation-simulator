import { simulateCondition } from "../reporting/run";
import { buildTimeline, frameAt, type Frame } from "./timeline";

export interface StillData {
  frame: Frame;
  /** All shops, not only the drawn ones. */
  shops: number;
}

/** The day the second delivery of stock is in, while the truck is being loaded. */
const DAY = 3;

/** The picture on the overview: peak season, first come, first served. */
export function stillData(): StillData {
  const { scenario, results } = simulateCondition("peak");
  const timeline = buildTimeline(scenario, results.find((r) => r.policy === "fcfs")!);
  const { start, end } = timeline.days[DAY - 1]!.steps.find((s) => s.kind === "load")!;
  return { frame: frameAt(timeline, (start + end) / 2), shops: scenario.customers.length };
}
