// Runs every condition and policy for the demo seed and for 20 further seeds, and writes the tables in docs/results.md.
import { readFileSync, writeFileSync } from "node:fs";
import { CONDITIONS, DEMO_SEED, generateScenario, type Condition } from "../src/data/generate";
import { calculateKpis, calculateTierKpis, type Kpis, type TierKpis } from "../src/engine/kpis";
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

let text = readFileSync(FILE, "utf8");
for (const [name, lines] of Object.entries({ demo, consistency, range })) {
  const block = new RegExp(`(<!-- ${name}:start -->\n)[^]*?(<!-- ${name}:end -->)`);
  if (!block.test(text)) throw new Error(`${FILE} has no ${name} block`);
  text = text.replace(block, (_, start: string, end: string) => `${start}\n${lines.join("\n\n")}\n\n${end}`);
}
/** Every figure quoted in the text must also be in the generated tables. */
const tables = [...demo, ...consistency, ...range].join("\n");
const prose = text.replace(/<!-- (\w+):start -->[^]*?<!-- \1:end -->/g, "");
const quoted = prose.match(/Rp [\d,.]+ m|[\d.]+%|[\d.]+(?= nights)|[\d.]+ km/g) ?? [];
const unknown = quoted.filter((figure) => !tables.includes(` ${figure} `));
if (unknown.length > 0) throw new Error(`Figures in the text that are not in the tables: ${unknown.join(", ")}`);
console.log(`${quoted.length} figures in the text found in the tables`);

if (process.argv.includes("--check")) {
  if (text !== readFileSync(FILE, "utf8")) throw new Error(`${FILE} is out of date. Run npm run results`);
  console.log(`${FILE} matches the current output`);
} else {
  writeFileSync(FILE, text);
  console.log(`${FILE} written`);
}
