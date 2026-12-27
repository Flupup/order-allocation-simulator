// Writes the figures in README.md and docs/uat-scenarios.md. The expected results are typed in by hand, the actual ones come from a run.
import initSqlJs from "sql.js";
import { DEMO_SEED, generateScenario } from "../src/data/generate";
import { GOLDEN } from "../src/data/golden";
import { calculateKpis, type Kpis } from "../src/engine/kpis";
import { simulate } from "../src/engine/simulate";
import { POLICIES, type Policy } from "../src/engine/types";
import { POLICY_NAMES } from "../src/reporting/database";
import { testLimit, weekLimit } from "../src/reporting/limits";
import { REPORTS, runReport } from "../src/reporting/reports";
import { runCondition } from "../src/reporting/run";
import { limitExplained } from "../src/ui/wording";
import { SEEDS, count, isTop, kpis, median, millions, of, percent, tier, writeBlocks, type Row } from "./shared";

const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
const table = (header: string[], rows: (string | number)[][]) => [row(header), row(header.map(() => "---")), ...rows.map(row)].join("\n");
const rp = (value: number) => `Rp ${count(value)}`;

// UAT, business rules. The expected texts are the hand calculations. Never adjust them to fit the simulator.

/** The five golden scenarios, plus one for decision D3: a later and more important order cannot take reserved stock. */
const SCENARIOS = {
  ...GOLDEN,
  D3: {
    ...GOLDEN.S4,
    batches: [{ ...GOLDEN.S4.batches[0]!, quantity: 40 }],
    orders: [
      { ...GOLDEN.S4.orders[0]!, requestedDay: 2, lines: [{ lineNo: 1, productId: "P1", quantity: 30 }] },
      { ...GOLDEN.S4.orders[2]!, orderDay: 2, requestedDay: 3, lines: [{ lineNo: 1, productId: "P1", quantity: 20 }] },
    ],
    capacityPerDay: 10,
    days: 3,
  },
};
type Scenario = keyof typeof SCENARIOS;

function run(id: Scenario, policy: Policy) {
  const result = simulate(SCENARIOS[id], policy);
  return { result, kpis: calculateKpis(SCENARIOS[id], result) };
}
type Run = ReturnType<typeof run>;

const cartonsOf = (s: Run["result"]["shipments"][number]) => s.lines.reduce((sum, l) => sum + l.quantity, 0);
const perOrder = ({ result }: Run, day: number) =>
  ["A", "B", "C"].map((id) => `${id} ${result.shipments.filter((s) => s.day === day && s.orderId === id).reduce((sum, s) => sum + cartonsOf(s), 0)}`).join(", ");
const money = ({ kpis }: Run) => `revenue ${rp(kpis.revenue)}, margin ${rp(kpis.grossMargin)}`;
const onTime = ({ kpis }: Run) => `${kpis.otifOrders} of ${kpis.orders} on time in full`;

const RULES: { requirement: string; scenario: Scenario; policies: Policy[]; steps: string; expected: string; actual: (r: Run) => string }[] = [
  {
    requirement: "BR-01 to BR-03, BR-14, BR-15",
    scenario: "S1",
    policies: [...POLICIES],
    steps: "Three orders, enough stock and capacity. One product costs Rp 35,000 and lists at Rp 50,000",
    expected: "100% shipped, 3 of 3 on time in full, revenue Rp 8,153,000, margin Rp 1,603,000, walk 48 m",
    actual: (r) => `${100 * r.kpis.fillRate}% shipped, ${onTime(r)}, ${money(r)}, walk ${r.kpis.optimisedDistance} m`,
  },
  ...(
    [
      ["fcfs", "A 60, B 40, C 0, revenue Rp 9,820,000, margin Rp 1,820,000, 1 of 3 on time in full"],
      ["key", "A 55, B 0, C 45, revenue Rp 9,610,000, margin Rp 1,610,000, 1 of 3 on time in full"],
      ["proportional", "A 40, B 30, C 30, revenue Rp 9,730,000, margin Rp 1,730,000, 0 of 3 on time in full"],
      ["margin", "A 55, B 45, C 0, revenue Rp 9,835,000, margin Rp 1,835,000, 1 of 3 on time in full"],
    ] as const
  ).map(([policy, expected]) => ({
    requirement: policy === "key" ? "BR-04, BR-05, BR-06" : "BR-04, BR-06",
    scenario: "S2" as const,
    policies: [policy],
    steps: "100 cartons in stock. A (Small) orders 60, B (Small) 45, C (Key) 45",
    expected,
    actual: (r: Run) => `${perOrder(r, 1)}, ${money(r)}, ${onTime(r)}`,
  })),
  {
    requirement: "BR-02, BR-07, BR-09, BR-15",
    scenario: "S3",
    policies: [...POLICIES],
    steps: "A Standard customer orders 100 cartons for day 2. 60 are in stock, 40 arrive on day 3",
    expected: "60 cartons on day 1 for Rp 5,703,600, 40 on day 3 for Rp 3,802,400, 0 of 1 on time in full",
    actual: (r) =>
      `${r.result.shipments.map((s, i) => `${cartonsOf(s)}${i === 0 ? " cartons" : ""} on day ${s.day} for ${rp(r.result.invoices.find((x) => x.shipmentId === s.id)!.amount)}`).join(", ")}, ${onTime(r)}`,
  },
  {
    requirement: "BR-10, BR-11",
    scenario: "S4",
    policies: ["fcfs", "proportional", "margin"],
    steps: "Enough stock, 70 cartons picked per day. A (Small), B (Standard) and C (Key) order 40 each",
    expected: "Day 1: A 40, B 30, C 0. Day 2: A 0, B 10, C 40. 1 of 3 on time in full",
    actual: (r) => `Day 1: ${perOrder(r, 1)}. Day 2: ${perOrder(r, 2)}. ${onTime(r)}`,
  },
  {
    requirement: "BR-10, BR-11",
    scenario: "S4",
    policies: ["key"],
    steps: "The same",
    expected: "Day 1: A 0, B 30, C 40. Day 2: A 40, B 10, C 0. 1 of 3 on time in full",
    actual: (r) => `Day 1: ${perOrder(r, 1)}. Day 2: ${perOrder(r, 2)}. ${onTime(r)}`,
  },
  {
    requirement: "BR-12, BR-13",
    scenario: "S5",
    policies: [...POLICIES],
    steps: "One order of four products. The first product has old stock in A04-08 and newer stock in A01-02",
    expected: "6 cartons from A04-08, then 4 from A01-02. Walk 164 m in list order, 76 m by the shortest route",
    actual: ({ result, kpis }) => {
      const [first, second] = result.picks.filter((p) => p.lineNo === 1);
      const bin = (batchId: string) => /\/(\d+)-(\d+)\//.exec(batchId)!.slice(1).map((n) => n.padStart(2, "0")).join("-");
      return `${first!.quantity} cartons from A${bin(first!.batchId)}, then ${second!.quantity} from A${bin(second!.batchId)}. Walk ${kpis.baselineDistance} m in list order, ${kpis.optimisedDistance} m by the shortest route`;
    },
  },
  {
    requirement: "BR-08, BR-11",
    scenario: "D3",
    policies: ["key"],
    steps: "40 cartons in stock, 10 picked per day. A (Small) orders 30 on day 1, C (Key) orders 20 on day 2",
    expected: "Reserved: A 30 on day 1, C 10 on day 2, nothing taken back. Picked: A 10 on day 1, C 10 on day 2, A 10 on day 3",
    actual: ({ result }) => {
      const steps = (items: { day: number; orderId: string; quantity: number }[]) => items.map((i) => `${i.orderId} ${i.quantity} on day ${i.day}`).join(", ");
      const takenBack = result.allocations.some((a) => a.quantity < 0);
      return `Reserved: ${steps(result.allocations)}, ${takenBack ? "some" : "nothing"} taken back. Picked: ${steps(result.picks)}`;
    },
  },
];

const golden = RULES.map(({ requirement, scenario, policies, steps, expected, actual }, i) => {
  const actuals = new Set(policies.map((policy) => actual(run(scenario, policy))));
  if (actuals.size !== 1 || !actuals.has(expected)) throw new Error(`${scenario} should be "${expected}" but is "${[...actuals].join('" or "')}"`);
  const which = policies.length === POLICIES.length ? "All four" : policies.map((p) => POLICY_NAMES[p]).join("; ");
  return [`UAT-${String(i + 1).padStart(2, "0")}`, requirement, steps, which, expected, [...actuals][0]!, "Automated"];
});

// UAT, main dataset

const peak = kpis("peak", DEMO_SEED);
const id = (n: number) => `UAT-${String(golden.length + n).padStart(2, "0")}`;
const sameShipped = [...new Set(peak.map((r) => r.shippedCartons))];
if (sameShipped.length !== 1) throw new Error("The policies no longer ship the same");
const nightsSmall = (policy: Policy) => tier("Small")(of(peak, policy)).averagePickingDelay.toFixed(2);
const normal = kpis("normal", DEMO_SEED);
if (!normal.every((r) => r.otif === 1)) throw new Error("The normal week is no longer fully on time");
if (Number(nightsSmall("key")) <= Number(nightsSmall("fcfs"))) throw new Error("Small customers no longer wait longer under key customers first");

const { db } = runCondition(await initSqlJs(), "peak");
const fromSql = runReport(db, REPORTS.kpiByPolicy);
db.close();
const measures = Object.keys(fromSql[0]!).filter((name) => name !== "policy" && name !== "policyName") as (keyof Kpis)[];
for (const sql of fromSql) {
  for (const name of measures) if (sql[name] !== of(peak, sql.policy)[name]) throw new Error(`SQL and TypeScript differ: ${sql.policy} ${name}`);
}

const dataset = [
  [id(1), "BR-16", "Run peak season under all four policies", "All four are measured against the same ordered cartons", `${count(peak[0]!.orderedCartons)} cartons ordered and ${count(sameShipped[0]!)} shipped under each policy`, "Automated"],
  [id(2), "BR-18", "Compare how long reserved cartons wait for picking in peak season", "Small customers wait longer under Key customers first than under First come, first served", `${nightsSmall("key")} nights against ${nightsSmall("fcfs")}`, "Automated"],
  [id(3), "BR-17", "Run the normal week under all four policies", "Every order arrives on time and in full", `${normal[0]!.otifOrders} of ${normal[0]!.orders} orders under every policy`, "Automated"],
  [id(4), "BR-23", "Calculate every measure of peak season in TypeScript and in SQL", "Both agree exactly, for every policy", `${measures.length} measures for each of ${fromSql.length} policies are equal`, "Automated"],
];
if (golden.length + dataset.length !== 14) throw new Error("The tests in docs/uat-scenarios.md are numbered from UAT-15");

writeBlocks("docs/uat-scenarios.md", {
  golden: [table(["Test", "Requirement", "Steps", "Policy", "Expected result", "Actual result", "Status"], golden)],
  dataset: [table(["Test", "Requirement", "Steps", "Expected result", "Actual result", "Status"], dataset)],
});

// README

const runs = SEEDS.map((seed) => kpis("peak", seed));
const facts: [string, (rows: Row[]) => boolean][] = [
  ["first come has the most orders on time", (rows) => isTop(rows, "fcfs", (r) => r.otif)],
  ["highest margin first earns the most", (rows) => isTop(rows, "margin", (r) => r.grossMargin)],
  ["key customers first is worst for Small customers", (rows) => isTop(rows, "key", (r) => -tier("Small")(r).fillRate)],
  ["key customers first is best for Key customers", (rows) => isTop(rows, "key", (r) => tier("Key")(r).fillRate)],
  ["all policies ship the same", (rows) => new Set(rows.map((r) => r.shippedCartons)).size === 1],
];
for (const [fact, holds] of facts) if (![peak, ...runs].every(holds)) throw new Error(`Not true in every seed: ${fact}`);

const limits = SEEDS.map((seed) => POLICIES.map((policy) => testLimit(generateScenario("peak", seed), policy).limit));
const pickingOnly = limits.filter((four) => four.every((limit) => limit === "picking")).length;
if (limits.flat().some((limit) => limit !== "picking" && limit !== "stock")) throw new Error("Some seeds have another limit than picking or stock");
const saved = runs.map((rows) => of(rows, "fcfs").distanceSaved);
const margin = of(peak, "margin");
const first = of(peak, "fcfs");
const key = of(peak, "key");
writeBlocks("README.md", {
  finding: [
    `**In peak season, the policy decides who gets the goods, not how much leaves.** All four policies ship the same ${count(first.shippedCartons)} of ${count(first.orderedCartons)} cartons. What changes is who waits, and what the week earns.`,
    table(
      ["Peak season", ...POLICIES.map((p) => POLICY_NAMES[p])],
      (
        [
          ["Orders on time, in full", (r) => `${r.otifOrders} of ${r.orders}`],
          ["Gross margin", (r) => millions(r.grossMargin).replace(/ m$/, " million")],
          ["Small customers received", (r) => percent(tier("Small")(r).fillRate)],
          ["Worst-served customer received", (r) => percent(r.worstCustomerFillRate)],
        ] as [string, (r: Row) => string][]
      ).map(([name, value]) => [name, ...peak.map(value)]),
    ),
    [
      `- "First come, first served" delivers the most orders on time. "Highest margin first" earns ${rp(margin.grossMargin - first.grossMargin)} more and leaves ${first.otifOrders - margin.otifOrders} more orders late or incomplete.`,
      `- "Key customers first" gives Key customers ${percent(tier("Key")(key).fillRate)} of their order, and Small customers ${percent(tier("Small")(key).fillRate)}.`,
      `- ${limitExplained(weekLimit("peak"))}`,
      `- The shortest picking route saves ${percent(median(saved))} of the walking distance under "First come, first served" (median of ${SEEDS.length} datasets, range ${percent(Math.min(...saved))} to ${percent(Math.max(...saved))}).`,
    ].join("\n"),
    `The first two patterns also hold in all ${SEEDS.length} further datasets, with other amounts. Picking is the only limit in ${pickingOnly} of the ${SEEDS.length}: in the rest, stock is.`,
  ],
});
