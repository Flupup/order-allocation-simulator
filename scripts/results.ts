// Runs every condition and policy for the demo seed and for 20 further seeds, and writes the tables in docs/results.md.
import { CONDITIONS, DEMO_SEED, generateScenario, type Condition } from "../src/data/generate";
import { VOLUME_THRESHOLD } from "../src/engine/pricing";
import { POLICIES, type Policy } from "../src/engine/types";
import { POLICY_NAMES } from "../src/reporting/database";
import { EXTRA_PERCENT, testLimit, weekLimits, withMore, type LimitTest } from "../src/reporting/limits";
import { limitExplained } from "../src/ui/wording";
import { SEEDS, count, isTop, kpis, kpisOf, listed, median, millions, nights, of, percent, signed, tier, writeBlocks, type Row } from "./shared";

const CONDITION_NAMES: Record<Condition, string> = {
  peak: "Peak season",
  shortage: "Stock shortage",
  normal: "Normal week",
};
const ORDERED_CONDITIONS = Object.keys(CONDITION_NAMES) as Condition[];
if (ORDERED_CONDITIONS.length !== CONDITIONS.length) throw new Error("A condition is missing");

const MEASURES: { name: string; value: (r: Row) => number; format: (v: number) => string }[] = [
  { name: "Fill rate", value: (r) => r.fillRate, format: percent },
  { name: "On time, in full", value: (r) => r.otif, format: percent },
  { name: "Revenue", value: (r) => r.revenue, format: millions },
  { name: "Gross margin", value: (r) => r.grossMargin, format: millions },
  { name: "Fill rate, Key", value: (r) => tier("Key")(r).fillRate, format: percent },
  { name: "Fill rate, Standard", value: (r) => tier("Standard")(r).fillRate, format: percent },
  { name: "Fill rate, Small", value: (r) => tier("Small")(r).fillRate, format: percent },
  { name: "Worst-served customer", value: (r) => r.worstCustomerFillRate, format: percent },
  { name: "Waiting for stock, cartons", value: (r) => r.waitingForStock, format: count },
  { name: "Waiting for picking, cartons", value: (r) => r.waitingForPicking, format: count },
  { name: "Picking delay, Key, nights", value: (r) => tier("Key")(r).averagePickingDelay, format: nights },
  { name: "Picking delay, Standard, nights", value: (r) => tier("Standard")(r).averagePickingDelay, format: nights },
  { name: "Picking delay, Small, nights", value: (r) => tier("Small")(r).averagePickingDelay, format: nights },
  { name: "Shortest walking distance", value: (r) => r.optimisedDistance / 1000, format: (v) => `${v.toFixed(1)} km` },
  { name: "Walking distance saved", value: (r) => r.distanceSaved, format: percent },
];

function table(cell: (measure: (typeof MEASURES)[number], policy: Policy) => string): string {
  const header = ["Measure", ...POLICIES.map((p) => POLICY_NAMES[p])];
  const rows = MEASURES.map((m) => [m.name, ...POLICIES.map((p) => cell(m, p))]);
  return [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
}

/** Statements that are counted over the 20 seeds. */
const CLAIMS: [string, (rows: Row[]) => boolean][] = [
  ["Total fill rate is the same under all four policies", (rows) => new Set(rows.map((r) => r.shippedCartons)).size === 1],
  ["First come, first served has the most orders on time, in full", (rows) => isTop(rows, "fcfs", (r) => r.otif)],
  ["Key customers first has the fewest orders on time, in full", (rows) => isTop(rows, "key", (r) => -r.otif)],
  ["Highest margin first has the fewest orders on time, in full", (rows) => isTop(rows, "margin", (r) => -r.otif)],
  ["Highest margin first has the highest gross margin", (rows) => isTop(rows, "margin", (r) => r.grossMargin)],
  ["Key customers first has the lowest gross margin", (rows) => isTop(rows, "key", (r) => -r.grossMargin)],
  ["Key customers first gives Key customers their highest fill rate", (rows) => isTop(rows, "key", (r) => tier("Key")(r).fillRate)],
  ["Key customers first gives Small customers their lowest fill rate", (rows) => isTop(rows, "key", (r) => -tier("Small")(r).fillRate)],
  ["Highest margin first gives Key customers their lowest fill rate", (rows) => isTop(rows, "margin", (r) => -tier("Key")(r).fillRate)],
  ["Highest margin first needs the most walking", (rows) => isTop(rows, "margin", (r) => r.optimisedDistance)],
  ["Highest margin first saves the smallest share of walking", (rows) => isTop(rows, "margin", (r) => -r.distanceSaved)],
];

const demo: string[] = [];
const range: string[] = [];
for (const condition of ORDERED_CONDITIONS) {
  const own = kpis(condition, DEMO_SEED);
  demo.push(`### ${CONDITION_NAMES[condition]}`, table((m, p) => m.format(m.value(own.find((r) => r.policy === p)!))));

  const runs = SEEDS.map((seed) => kpis(condition, seed));
  range.push(
    `### ${CONDITION_NAMES[condition]}, 20 seeds`,
    table((m, p) => {
      const values = runs.map((rows) => m.value(rows.find((r) => r.policy === p)!));
      return `${m.format(median(values))} (${m.format(Math.min(...values))} to ${m.format(Math.max(...values))})`;
    }),
  );
}

const PEAK = generateScenario("peak");
const holdsIn = (condition: Condition, holds: (rows: Row[]) => boolean) =>
  `${SEEDS.filter((seed) => holds(kpis(condition, seed))).length} of ${SEEDS.length}`;
const consistency = [
  [
    "| Statement | Peak season | Stock shortage |",
    "| --- | --- | --- |",
    ...CLAIMS.map(([claim, holds]) => `| ${claim} | ${holdsIn("peak", holds)} | ${holdsIn("shortage", holds)} |`),
  ].join("\n"),
];

const TIER_OF = new Map(PEAK.customers.map((c) => [c.id, c.tier]));

function findings(rows: Row[]): string {
  const r = Object.fromEntries(rows.map((row) => [row.policy, row])) as Record<Policy, Row>;
  const fill = (policy: Policy, name: string) => percent(tier(name)(r[policy]).fillRate);
  const delay = (policy: Policy) => nights(tier("Small")(r[policy]).averagePickingDelay);
  const km = (policy: Policy) => `${(r[policy].optimisedDistance / 1000).toFixed(1)} km`;

  // The sentences below only hold while these facts do.
  const facts = {
    "every policy ships the same": new Set(rows.map((row) => row.shippedCartons)).size === 1,
    "picking is full every day, with allocated cartons left over": rows.every(
      (row) => row.waitingForPicking > 0 && row.shippedCartons === PEAK.capacityPerDay * PEAK.days,
    ),
    "margin first earns most and is late more often": isTop(rows, "margin", (x) => x.grossMargin) && r.margin.otif < r.fcfs.otif,
    "key first serves Key best, Small worst, and earns least":
      isTop(rows, "key", (x) => tier("Key")(x).fillRate) &&
      isTop(rows, "key", (x) => -tier("Small")(x).fillRate) &&
      isTop(rows, "key", (x) => -x.grossMargin),
    "only Key customers order enough for the volume discount": generateScenario("peak").orders.every(
      (o) => TIER_OF.get(o.customerId) === "Key" || o.lines.every((l) => l.quantity < VOLUME_THRESHOLD),
    ),
    "a customer gets nothing under key first": r.key.worstCustomerFillRate === 0,
    "key first delays Small customers": delay("key") > delay("fcfs"),
    "margin first walks further and saves less":
      r.margin.optimisedDistance > r.fcfs.optimisedDistance && r.margin.distanceSaved < r.fcfs.distanceSaved,
  };
  for (const [fact, holds] of Object.entries(facts)) if (!holds) throw new Error(`No longer true: ${fact}`);

  return [
    `**1. No policy ships more than another.** All four end with a fill rate of ${percent(r.fcfs.fillRate)}. In this dataset picking sets that limit: the warehouse picks its full ${count(PEAK.capacityPerDay)} cartons on each of the ${PEAK.days} days, ${count(PEAK.capacityPerDay * PEAK.days)} in total, and ${count(r.fcfs.waitingForPicking)} cartons that were allocated are still in the racks at the end. The capacity is an assumption of the peak season condition. The policy only decides who gets the cartons that leave.`,
    `**2. The extra margin costs punctuality.** "Highest margin first" earns ${millions(r.margin.grossMargin)} gross margin, against ${millions(r.fcfs.grossMargin)} for "First come, first served". It delivers ${percent(r.margin.otif)} of orders on time and in full, against ${percent(r.fcfs.otif)}.`,
    `**3. Protecting Key customers is paid for by Small ones.** "Key customers first" lifts the Key fill rate to ${fill("key", "Key")}, from ${fill("fcfs", "Key")} under "First come, first served". Small customers drop from ${fill("fcfs", "Small")} to ${fill("key", "Small")}, and at least one customer receives nothing. It also earns the lowest margin, ${millions(r.key.grossMargin)}, mainly because Key customers get the largest tier discount and all of the volume discounts.`,
    `**4. A confirmed carton can still arrive too late.** Allocations are final, but the picking queue is ranked again every day. Under "Key customers first", a carton reserved for a Small customer stays in the racks for ${delay("key")} nights on average. Under "First come, first served" it stays ${delay("fcfs")} nights.`,
    `**5. The policy changes how far pickers walk.** The shortest possible routes add up to ${km("margin")} under "Highest margin first" and ${km("fcfs")} under "First come, first served". Ranking by margin splits orders over more days, so pickers go back for the same order more often. Compared with walking in order line sequence, the shortest route saves ${percent(r.fcfs.distanceSaved)} under "First come, first served" and ${percent(r.margin.distanceSaved)} under "Highest margin first".`,
  ].join("\n\n");
}

/** What limits the total in each condition, found by test runs, first for the main dataset and then for the 20 seeds. */
function limits(): string[] {
  const inSeeds = (condition: Condition) => {
    const tests = SEEDS.map((seed) => {
      const scenario = generateScenario(condition, seed);
      return POLICIES.map((policy) => testLimit(scenario, policy));
    });
    const all = (holds: (t: LimitTest) => boolean) => `${tests.filter((four) => four.every(holds)).length} of ${SEEDS.length}`;
    return [
      ...(["picking", "stock", "both", "neither"] as const).map((limit) => all((t) => t.limit === limit)),
      all((t) => t.extraWithStock <= 0),
      all((t) => t.extraWithPicking > 0),
    ];
  };
  const week = weekLimits();
  const seeds = Object.fromEntries(week.map((w) => [w.condition, inSeeds(w.condition)])) as Record<Condition, string[]>;
  const inPeak = Number.parseInt(seeds.peak[0]!);
  const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
  const seedHeader = ["Condition", "Picking only", "Stock only", "Both", "Neither", `${EXTRA_PERCENT}% more stock alone ships nothing extra`, `${EXTRA_PERCENT}% more picking capacity alone ships more`];
  return [
    week.map((w) => `- **${CONDITION_NAMES[w.condition]}.** ${limitExplained(w)}`).join("\n"),
    [
      row(["Cartons", ...week.map((w) => CONDITION_NAMES[w.condition])]),
      row(["---", ...week.map(() => "---")]),
      row(["Ordered", ...week.map((w) => count(w.ordered))]),
      row(["In stock over the week", ...week.map((w) => count(w.stock))]),
      row(["Picking capacity over the week", ...week.map((w) => `${count(w.capacityPerDay)} x ${w.days} = ${count(w.capacityPerDay * w.days)}`)]),
      row(["Shipped, under every policy", ...week.map((w) => count(w.shipped))]),
      row([`Extra with ${EXTRA_PERCENT}% more stock only`, ...week.map((w) => count(w.extraWithStock))]),
      row([`Extra with ${EXTRA_PERCENT}% more picking capacity only`, ...week.map((w) => count(w.extraWithPicking))]),
      row([`Extra with ${EXTRA_PERCENT}% more of both`, ...week.map((w) => count(w.extraWithBoth))]),
      row(["**Limit**", ...week.map((w) => `**${w.limit}**`)]),
    ].join("\n"),
    "The same test on the 20 other seeds. A seed counts only if the statement holds under all four policies.",
    [row(seedHeader), row(seedHeader.map(() => "---")), ...week.map((w) => row([CONDITION_NAMES[w.condition], ...seeds[w.condition]]))].join("\n"),
    inPeak === SEEDS.length
      ? "Picking is the only limit of peak season in every seed."
      : `So picking is the usual limit of peak season, but not a certain one: it is the only limit in ${inPeak} of ${SEEDS.length} seeds. When stock happens to be scarcer, more pickers do not help.`,
  ];
}

/** More picking capacity alone improves shipments, punctuality and margin under every policy. */
function pickingHelps(seed: number): boolean {
  const before = kpis("peak", seed);
  const after = kpisOf(withMore(generateScenario("peak", seed), { picking: true }));
  const better = (value: (r: Row) => number) => POLICIES.every((p) => value(of(after, p)) > value(of(before, p)));
  return better((r) => r.shippedCartons) && better((r) => r.otifOrders) && better((r) => r.grossMargin);
}

/** Peak season again with a little more stock, a little more picking capacity, and both. */
function whatIf(): string[] {
  const scenario = generateScenario("peak");
  const cases = {
    "As it is": scenario,
    [`${EXTRA_PERCENT}% more stock only`]: withMore(scenario, { stock: true }),
    [`${EXTRA_PERCENT}% more picking only`]: withMore(scenario, { picking: true }),
    [`${EXTRA_PERCENT}% more of both`]: withMore(scenario, { stock: true, picking: true }),
  };
  const runs = Object.entries(cases).map(([name, week]) => ({ name, rows: kpisOf(week) }));
  const [asItIs, stock, picking, both] = runs.map((run) => run.rows) as [Row[], Row[], Row[], Row[]];
  const measures: [string, (r: Row) => string][] = [
    ["Cartons shipped", (r) => count(r.shippedCartons)],
    ["On time, in full", (r) => percent(r.otif)],
    ["Gross margin", (r) => millions(r.grossMargin)],
  ];
  const table = [
    `| Peak season | Measure | ${POLICIES.map((p) => POLICY_NAMES[p]).join(" | ")} |`,
    `| --- | --- | ${POLICIES.map(() => "---").join(" | ")} |`,
    ...runs.flatMap(({ name, rows }) => measures.map(([measure, show], i) => `| ${i === 0 ? name : ""} | ${measure} | ${rows.map(show).join(" | ")} |`)),
  ].join("\n");

  // The sentences below only hold while these facts do.
  const all = (test: (policy: Policy) => boolean) => POLICIES.every(test);
  const gain = (rows: Row[], from: Row[], value: (r: Row) => number) => POLICIES.map((p) => value(of(rows, p)) - value(of(from, p)));
  const facts = {
    "more stock alone ships nothing extra": all((p) => of(stock, p).shippedCartons === of(asItIs, p).shippedCartons),
    "the extra stock stays in the racks": all((p) => of(stock, p).waitingForPicking > of(asItIs, p).waitingForPicking),
    "more stock alone gets more orders out complete and on time": all((p) => of(stock, p).otifOrders > of(asItIs, p).otifOrders),
    "more stock alone lowers the margin of some policies": gain(stock, asItIs, (r) => r.grossMargin).some((g) => g < 0),
    "more picking helps every policy on every measure": all(
      (p) =>
        of(picking, p).shippedCartons > of(asItIs, p).shippedCartons &&
        of(picking, p).otifOrders > of(asItIs, p).otifOrders &&
        of(picking, p).grossMargin > of(asItIs, p).grossMargin,
    ),
    "both together ship no more than picking alone": all((p) => of(both, p).shippedCartons === of(picking, p).shippedCartons),
  };
  for (const [fact, holds] of Object.entries(facts)) if (!holds) throw new Error(`No longer true: ${fact}`);

  const range = (values: number[], show: (v: number) => string) => `${show(Math.min(...values))} to ${show(Math.max(...values))}`;
  const fewerMargin = POLICIES.filter((p) => of(stock, p).grossMargin < of(asItIs, p).grossMargin).map((p) => `"${POLICY_NAMES[p]}"`);
  return [
    table,
    [
      `- **More stock alone does not ship more.** The total stays at ${count(of(asItIs, "fcfs").shippedCartons)} cartons, and the reserved cartons left in the racks grow from ${count(of(asItIs, "fcfs").waitingForPicking)} to ${count(of(stock, "fcfs").waitingForPicking)}. What changes is which cartons are picked. ${range(gain(stock, asItIs, (r) => r.otifOrders), count)} more orders arrive on time and in full, because more orders have all their cartons reserved in time. The margin falls slightly under ${listed(fewerMargin)}, where the cartons that are picked earn less on average.`,
      `- **More picking capacity alone does.** Every policy ships ${count(of(picking, "fcfs").shippedCartons - of(asItIs, "fcfs").shippedCartons)} more cartons, delivers ${range(gain(picking, asItIs, (r) => r.otifOrders), count)} more orders on time and in full, and earns ${range(gain(picking, asItIs, (r) => r.grossMargin), millions)} more.`,
      `- **Both together ship no more than picking capacity alone.** The extra stock changes the mix: compared with more picking capacity alone, on time and in full moves by ${range(gain(both, picking, (r) => r.otifOrders), signed)} orders and the margin by ${range(gain(both, picking, (r) => r.grossMargin), (v) => (v < 0 ? "-" : "+") + millions(Math.abs(v)))}, depending on the policy.`,
    ].join("\n"),
    `More picking capacity improves all three measures under every policy in ${SEEDS.filter(pickingHelps).length} of the ${SEEDS.length} other seeds.`,
    "The cost of extra stock or extra pickers is not in these figures, so they do not say which one pays for itself.",
  ];
}

/** Walking saved in peak season as one line per policy, the figures to quote. */
function walking(runs: Row[][]): string[] {
  const line = (policy: Policy) => {
    const saved = runs.map((rows) => of(rows, policy).distanceSaved);
    return `| ${POLICY_NAMES[policy]} | ${percent(median(saved))} | ${percent(Math.min(...saved))} to ${percent(Math.max(...saved))} |`;
  };
  return [["| Peak season, 20 seeds | Median saved | Range |", "| --- | --- | --- |", ...POLICIES.map(line)].join("\n")];
}

const found = [findings(kpis("peak", DEMO_SEED))];
const walkingSaved = walking(SEEDS.map((seed) => kpis("peak", seed)));

writeBlocks("docs/results.md", {
  findings: found,
  limits: limits(),
  "what-if": whatIf(),
  walking: walkingSaved,
  demo,
  consistency,
  range,
});
