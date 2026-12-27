// Runs every condition and policy for the demo seed and for 20 further seeds, and writes the tables in docs/results.md.
import { readFileSync, writeFileSync } from "node:fs";
import { CONDITIONS, DEMO_SEED, generateScenario, type Condition } from "../src/data/generate";
import { calculateKpis, calculateTierKpis, type Kpis, type TierKpis } from "../src/engine/kpis";
import { VOLUME_THRESHOLD } from "../src/engine/pricing";
import { simulate } from "../src/engine/simulate";
import { POLICIES, type Policy } from "../src/engine/types";
import { POLICY_NAMES } from "../src/reporting/database";

const FILE = "docs/results.md";
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const CONDITION_NAMES: Record<Condition, string> = {
  peak: "Peak season",
  shortage: "Stock shortage",
  normal: "Normal week",
};
const ORDERED_CONDITIONS = Object.keys(CONDITION_NAMES) as Condition[];
if (ORDERED_CONDITIONS.length !== CONDITIONS.length) throw new Error("A condition is missing");

// The TypeScript KPIs are used here because they are quicker. tests/sql proves that the SQL ones are identical.
type Row = Kpis & { policy: Policy; tiers: TierKpis[] };

function kpis(condition: Condition, seed: number): Row[] {
  const scenario = generateScenario(condition, seed);
  return POLICIES.map((policy) => {
    const result = simulate(scenario, policy);
    return { policy, ...calculateKpis(scenario, result), tiers: calculateTierKpis(scenario, result) };
  });
}

const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
const count = (value: number) => Math.round(value).toLocaleString("en-US");
const millions = (value: number) => `Rp ${(value / 1e6).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
const nights = (value: number) => value.toFixed(2);

const tier = (name: string) => (r: Row) => r.tiers.find((t) => t.tier === name)!;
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

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Statements about peak season, counted over the 20 seeds. */
const of = (rows: Row[], policy: Policy) => rows.find((r) => r.policy === policy)!;
const isTop = (rows: Row[], policy: Policy, value: (r: Row) => number) =>
  rows.every((r) => r.policy === policy || value(of(rows, policy)) > value(r));
const CLAIMS: [string, (rows: Row[]) => boolean][] = [
  ["Total fill rate is the same under all four policies", (rows) => new Set(rows.map((r) => r.shippedCartons)).size === 1],
  ["First come, first served has the most orders on time, in full", (rows) => isTop(rows, "fcfs", (r) => r.otif)],
  ["Key customers first has the fewest orders on time, in full", (rows) => isTop(rows, "key", (r) => -r.otif)],
  ["Highest margin first has the highest gross margin", (rows) => isTop(rows, "margin", (r) => r.grossMargin)],
  ["Key customers first has the lowest gross margin", (rows) => isTop(rows, "key", (r) => -r.grossMargin)],
  ["Key customers first gives Key customers their highest fill rate", (rows) => isTop(rows, "key", (r) => tier("Key")(r).fillRate)],
  ["Key customers first gives Small customers their lowest fill rate", (rows) => isTop(rows, "key", (r) => -tier("Small")(r).fillRate)],
  ["Highest margin first gives Key customers their lowest fill rate", (rows) => isTop(rows, "margin", (r) => -tier("Key")(r).fillRate)],
  ["Highest margin first needs the most walking", (rows) => isTop(rows, "margin", (r) => r.optimisedDistance)],
];

const demo: string[] = [];
const range: string[] = [];
const consistency: string[] = [];
for (const condition of ORDERED_CONDITIONS) {
  const own = kpis(condition, DEMO_SEED);
  demo.push(`### ${CONDITION_NAMES[condition]}`, table((m, p) => m.format(m.value(own.find((r) => r.policy === p)!))));

  const runs = SEEDS.map((seed) => kpis(condition, seed));
  if (condition === "peak") {
    const counted = CLAIMS.map(([claim, holds]) => `| ${claim} | ${runs.filter(holds).length} of ${runs.length} |`);
    consistency.push(["| Peak season | Seeds |", "| --- | --- |", ...counted].join("\n"));
  }
  range.push(
    `### ${CONDITION_NAMES[condition]}, 20 seeds`,
    table((m, p) => {
      const values = runs.map((rows) => m.value(rows.find((r) => r.policy === p)!));
      return `${m.format(median(values))} (${m.format(Math.min(...values))} to ${m.format(Math.max(...values))})`;
    }),
  );
}

const TIER_OF = new Map(generateScenario("peak").customers.map((c) => [c.id, c.tier]));

function findings(rows: Row[]): string {
  const r = Object.fromEntries(rows.map((row) => [row.policy, row])) as Record<Policy, Row>;
  const fill = (policy: Policy, name: string) => percent(tier(name)(r[policy]).fillRate);
  const delay = (policy: Policy) => nights(tier("Small")(r[policy]).averagePickingDelay);
  const km = (policy: Policy) => `${(r[policy].optimisedDistance / 1000).toFixed(1)} km`;

  // The sentences below only hold while these facts do.
  const facts = {
    "every policy ships the same": new Set(rows.map((row) => row.shippedCartons)).size === 1,
    "picking is full, with allocated cartons left over": rows.every((row) => row.waitingForPicking > 0),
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
    `**1. No policy ships more than another.** All four end with a fill rate of ${percent(r.fcfs.fillRate)}. In this dataset the pickers set that limit: they work at full capacity every day, and ${count(r.fcfs.waitingForPicking)} cartons that were allocated are still in the racks at the end. The capacity is an assumption of the peak season condition. The policy only decides who gets the cartons that leave.`,
    `**2. The extra margin costs punctuality.** "Highest margin first" earns ${millions(r.margin.grossMargin)} gross margin, against ${millions(r.fcfs.grossMargin)} for "First come, first served". It delivers ${percent(r.margin.otif)} of orders on time and in full, against ${percent(r.fcfs.otif)}.`,
    `**3. Protecting Key customers is paid for by Small ones.** "Key customers first" lifts the Key fill rate to ${fill("key", "Key")}, from ${fill("fcfs", "Key")} under "First come, first served". Small customers drop from ${fill("fcfs", "Small")} to ${fill("key", "Small")}, and at least one customer receives nothing. It also earns the lowest margin, ${millions(r.key.grossMargin)}, mainly because Key customers get the largest tier discount and all of the volume discounts.`,
    `**4. A confirmed carton can still arrive too late.** Allocations are final, but the picking queue is ranked again every day. Under "Key customers first", a carton reserved for a Small customer stays in the racks for ${delay("key")} nights on average. Under "First come, first served" it stays ${delay("fcfs")} nights.`,
    `**5. The policy changes how far pickers walk.** The shortest possible routes add up to ${km("margin")} under "Highest margin first" and ${km("fcfs")} under "First come, first served". Ranking by margin splits orders over more days, so pickers go back for the same order more often. Compared with walking in order line sequence, the shortest route saves ${percent(r.fcfs.distanceSaved)} under "First come, first served" and ${percent(r.margin.distanceSaved)} under "Highest margin first".`,
  ].join("\n\n");
}

const found = [findings(kpis("peak", DEMO_SEED))];

let text = readFileSync(FILE, "utf8");
for (const [name, lines] of Object.entries({ findings: found, demo, consistency, range })) {
  const block = new RegExp(`(<!-- ${name}:start -->\n)[^]*?(<!-- ${name}:end -->)`);
  if (!block.test(text)) throw new Error(`${FILE} has no ${name} block`);
  text = text.replace(block, (_, start: string, end: string) => `${start}\n${lines.join("\n\n")}\n\n${end}`);
}
if (process.argv.includes("--check")) {
  if (text !== readFileSync(FILE, "utf8")) throw new Error(`${FILE} is out of date. Run npm run results`);
  console.log(`${FILE} matches the current output`);
} else {
  writeFileSync(FILE, text);
  console.log(`${FILE} written`);
}
