import { TIERS, type Policy, type PricedLine } from "./types";

type Ranked = Pick<PricedLine, "sequence" | "lineNo" | "tier" | "unitMargin">;

const bySequence = (a: Ranked, b: Ranked) => a.sequence - b.sequence || a.lineNo - b.lineNo;

/** Proportional shares stock instead of ranking it, so its picking queue follows order sequence. */
export const RANKING: Record<Policy, (a: Ranked, b: Ranked) => number> = {
  fcfs: bySequence,
  key: (a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || bySequence(a, b),
  proportional: bySequence,
  margin: (a, b) => b.unitMargin - a.unitMargin || bySequence(a, b),
};
