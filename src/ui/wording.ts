import type { Condition } from "../data/generate";
import type { Policy } from "../engine/types";
import type { WeekLimit } from "../reporting/limits";
import type { KpiRow, TierRow } from "../reporting/reports";
import { cartons, number, percent, rupiah } from "./format";

export const POLICY_RULE: Record<Policy, string> = {
  fcfs: "The earliest order goes first.",
  key: "Key customers, then Standard, then Small.",
  proportional: "Everyone gets a share of what they asked for.",
  margin: "The carton that earns the most goes first.",
};

export const CONDITION_NAME: Record<Condition, string> = {
  peak: "Peak season",
  shortage: "Stock shortage",
  normal: "Normal week",
};

export const CONDITION_RULE: Record<Condition, string> = {
  peak: "Too little stock and too few pickers.",
  shortage: "Too little stock, enough pickers.",
  normal: "Enough of both.",
};

const best = <T>(items: T[], value: (item: T) => number): T | null => {
  const top = Math.max(...items.map(value));
  const winners = items.filter((item) => value(item) === top);
  return winners.length === 1 ? winners[0]! : null;
};

/** One stamp per policy, for the one thing it does more than the others. Ties earn no stamp. */
export function comparisonStamps(kpis: KpiRow[], tiers: TierRow[]): Partial<Record<Policy, string>> {
  const stamps: Partial<Record<Policy, string>> = {};
  const mostOnTime = best(kpis, (k) => k.otifOrders);
  if (mostOnTime) stamps[mostOnTime.policy] = "Most on time";
  const worstTier = best(tiers, (t) => -t.fillRate);
  if (worstTier) stamps[worstTier.policy] ??= `${worstTier.tier} shops lose`;
  const bestMargin = best(kpis, (k) => k.grossMargin);
  if (bestMargin) stamps[bestMargin.policy] ??= "Best margin";
  return stamps;
}

/** The main finding in one sentence, written from the results. Every clause is only there if it is true. */
export function mainFinding(kpis: KpiRow[]): string {
  const shipped = new Set(kpis.map((k) => k.shippedCartons));
  const total =
    shipped.size === 1
      ? `All four policies ship the same ${cartons(kpis[0]!.shippedCartons)}`
      : `The four policies ship between ${number(Math.min(...shipped))} and ${cartons(Math.max(...shipped))}`;
  const richest = best(kpis, (k) => k.grossMargin);
  const punctual = best(kpis, (k) => k.otifOrders);
  if (!richest || !punctual || richest === punctual) return `${total}.`;
  const late = punctual.otifOrders - richest.otifOrders;
  return `${total}, but the one that earns the most leaves ${number(late)} more ${late === 1 ? "order" : "orders"} late or incomplete than the most punctual one.`;
}

/** What the choice costs, with the exact figures. */
export function takeaway(kpis: KpiRow[], tiers: TierRow[]): string[] {
  const sentences: string[] = [];
  const richest = best(kpis, (k) => k.grossMargin);
  const punctual = best(kpis, (k) => k.otifOrders);
  if (richest && punctual && richest !== punctual) {
    const extra = rupiah(richest.grossMargin - punctual.grossMargin);
    const late = punctual.otifOrders - richest.otifOrders;
    sentences.push(
      `“${richest.policyName}” earns ${extra} more than “${punctual.policyName}”, and leaves ${number(late)} more orders late or incomplete.`,
    );
  }

  const worst = best(tiers, (t) => -t.fillRate);
  if (worst) {
    const name = kpis.find((k) => k.policy === worst.policy)!.policyName;
    const favoured = tiers.filter((t) => t.policy === worst.policy).reduce((a, b) => (b.fillRate > a.fillRate ? b : a));
    sentences.push(
      `“${name}” delivers ${percent(favoured.fillRate)} of what ${favoured.tier} customers ordered, and ${percent(worst.fillRate)} of what ${worst.tier} ones did.`,
    );
  }
  return sentences;
}

/** Which constraint sets the total, and the test runs that show it. */
export function limitExplained({ limit, ...week }: WeekLimit): string {
  const most = week.capacityPerDay * week.days;
  const pickers = `The pickers can take ${number(week.capacityPerDay)} cartons a day, ${number(most)} in ${week.days} days`;
  const more = `${week.extraPercent}% more`;
  switch (limit) {
    case "picking":
      return (
        `Picking is the limit. ${pickers}, ${week.shipped === most ? "and exactly that many ship" : `and ${number(week.shipped)} ship`}. ` +
        `A test run with ${more} stock ships nothing extra. With ${more} picking capacity it ships ${cartons(week.extraWithPicking)} more.`
      );
    case "stock":
      return (
        `Stock is the limit. ${week.shipped === week.stock ? `All ${cartons(week.stock)} in stock ship` : `${cartons(week.shipped)} ship out of ${number(week.stock)} in stock`}, ` +
        `and ${number(week.ordered)} were ordered. A test run with ${more} picking capacity ships nothing extra. With ${more} stock it ships ${cartons(week.extraWithStock)} more.`
      );
    case "both":
      return (
        `Stock and picking are both a limit. A test run ships ${cartons(week.extraWithStock)} more with ${more} stock, ` +
        `${number(week.extraWithPicking)} more with ${more} picking capacity, and ${number(week.extraWithBoth)} more with both.`
      );
    case "neither":
      return week.shipped === week.ordered
        ? `Neither is a limit. All ${cartons(week.ordered)} ordered are shipped.`
        : `${cartons(week.shipped)} ship. ${more} of stock, picking capacity or both does not change that.`;
  }
}

/** The same in a few words, for a week that is not the subject of the page. */
export function limitInShort({ condition, limit }: WeekLimit): string {
  const what = { stock: "stock is the limit", picking: "picking is the limit", both: "both are a limit", neither: "neither is" }[limit];
  return `In a ${CONDITION_NAME[condition].toLowerCase()}, ${what}.`;
}

/** The one stamp on the week's ledger page. */
export function weekVerdict(kpi: KpiRow, tiers: TierRow[]): string {
  const late = kpi.orders - kpi.otifOrders;
  if (late === 0) return "Everyone served on time";
  const worst = tiers.reduce((a, b) => (b.fillRate < a.fillRate ? b : a));
  if (worst.fillRate < 0.5) return `${worst.tier} shops got ${percent(worst.fillRate)}`;
  return `${number(late)} ${late === 1 ? "order" : "orders"} late or short`;
}

/** The same pairs as in docs/process-mapping.md. */
export const SAP_CONCEPTS: [string, string][] = [
  ["Sales order", "SD sales order"],
  ["Tier and volume discount", "SD pricing (condition technique)"],
  ["Stock allocation, backorder", "Availability check (ATP), backorder processing"],
  ["Delivery", "Outbound delivery"],
  ["Picking", "EWM warehouse task and warehouse order"],
  ["FIFO bin selection", "EWM stock removal strategy"],
  ["Goods issue", "Post goods issue"],
  ["Invoice", "SD billing document"],
];
