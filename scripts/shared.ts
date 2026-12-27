// What the document scripts share: runs, formats, and writing generated blocks into a document.
import { readFileSync, writeFileSync } from "node:fs";
import { generateScenario, type Condition } from "../src/data/generate";
import { calculateKpis, calculateTierKpis, type Kpis, type TierKpis } from "../src/engine/kpis";
import { simulate } from "../src/engine/simulate";
import { POLICIES, type Policy, type Scenario } from "../src/engine/types";

/** The 20 further datasets, next to the demo seed. */
export const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

// The TypeScript KPIs are used here because they are quicker. tests/sql proves that the SQL ones are identical.
export type Row = Kpis & { policy: Policy; tiers: TierKpis[] };

const known = new Map<string, Row[]>();
export function kpis(condition: Condition, seed: number): Row[] {
  const key = `${condition} ${seed}`;
  if (!known.has(key)) known.set(key, kpisOf(generateScenario(condition, seed)));
  return known.get(key)!;
}

export function kpisOf(scenario: Scenario): Row[] {
  return POLICIES.map((policy) => {
    const result = simulate(scenario, policy);
    return { policy, ...calculateKpis(scenario, result), tiers: calculateTierKpis(scenario, result) };
  });
}

export const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
export const count = (value: number) => Math.round(value).toLocaleString("en-US");
export const millions = (value: number) => `Rp ${(value / 1e6).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
export const listed = (names: string[]) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
export const signed = (value: number) => (value > 0 ? `+${count(value)}` : count(value));
export const nights = (value: number) => value.toFixed(2);

export const tier = (name: string) => (r: Row) => r.tiers.find((t) => t.tier === name)!;
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export const of = (rows: Row[], policy: Policy) => rows.find((r) => r.policy === policy)!;
export const isTop = (rows: Row[], policy: Policy, value: (r: Row) => number) =>
  rows.every((r) => r.policy === policy || value(of(rows, policy)) > value(r));

/** Replaces the text between <!-- name:start --> and <!-- name:end -->. With --check it only compares. */
export function writeBlocks(file: string, blocks: Record<string, string[]>) {
  const before = readFileSync(file, "utf8");
  let text = before;
  for (const [name, parts] of Object.entries(blocks)) {
    const block = new RegExp(`(<!-- ${name}:start -->\n)[^]*?(<!-- ${name}:end -->)`);
    if (!block.test(text)) throw new Error(`${file} has no ${name} block`);
    text = text.replace(block, (_, start: string, end: string) => `${start}\n${parts.join("\n\n")}\n\n${end}`);
  }
  if (!process.argv.includes("--check")) {
    writeFileSync(file, text);
    console.log(`${file} written`);
  } else if (text !== before) {
    throw new Error(`${file} is out of date. Run npm run results and npm run documents`);
  } else {
    console.log(`${file} matches the current output`);
  }
}
