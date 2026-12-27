import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GOLDEN } from "../../src/data/golden";
import { TIER_DISCOUNT_BPS, VOLUME_DISCOUNT_BPS, VOLUME_THRESHOLD, netUnitPrice } from "../../src/engine/pricing";
import { AISLES, BAYS, MAX_STOPS_PER_TOUR } from "../../src/engine/routing";
import { simulate } from "../../src/engine/simulate";
import { cartons, rupiah } from "../../src/ui/format";
import { SAP_CONCEPTS } from "../../src/ui/wording";

// The generated parts of the documents are checked by results:check and documents:check. These tests cover what was typed by hand.

const read = (file: string) => readFileSync(file, "utf8").replace(/\r/g, "");
const files = ["README.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];

describe("examples in the documents", () => {
  it("process-flow.md tells the backorder example as the engine plays it", () => {
    const { allocations, shipments, invoices } = simulate(GOLDEN.S3, "fcfs");
    let open = GOLDEN.S3.orders[0]!.lines[0]!.quantity;
    for (let day = 1; day <= GOLDEN.S3.days; day++) {
      const allocated = allocations.find((a) => a.day === day)?.quantity ?? 0;
      const shipped = shipments.find((s) => s.day === day)?.lines[0]!.quantity ?? 0;
      open -= shipped;
      const amount = invoices.find((i) => i.day === day)?.amount ?? 0;
      expect(read("docs/process-flow.md")).toContain(`| ${day} | ${cartons(allocated)} | ${cartons(shipped)} | ${rupiah(amount)} | ${cartons(open)} |`);
    }
  });

  it("decisions.md has the right price with and without decision D4", () => {
    const kept = netUnitPrice(100_000, "Standard", 100);
    const lost = netUnitPrice(100_000, "Standard", 40);
    const text = read("docs/decisions.md");
    expect(text).toContain(`invoiced at ${rupiah(kept)} per carton`);
    expect(text).toContain(`it would be ${rupiah(lost)}, which is ${rupiah((lost - kept) * 40)} more for the same 40 cartons`);
  });

  it("business-requirements.md has the rates and sizes the engine uses", () => {
    const text = read("docs/business-requirements.md");
    const share = (basisPoints: number) => `${basisPoints / 100}%`;
    expect(text).toContain(`Key ${share(TIER_DISCOUNT_BPS.Key)}, Standard ${share(TIER_DISCOUNT_BPS.Standard)}, Small ${share(TIER_DISCOUNT_BPS.Small)}.`);
    expect(text).toContain(`a further ${share(VOLUME_DISCOUNT_BPS)} to the discounted price when the ordered line quantity is ${VOLUME_THRESHOLD} cartons or more`);
    expect(text).toContain(`A tour has at most ${MAX_STOPS_PER_TOUR} stops.`);
    expect(text).toContain(`${AISLES} aisles of ${BAYS} bays`);
  });
});

describe("the documents hold together", () => {
  it("process-mapping.md and the Method page name the same SAP concepts", () => {
    const rows = read("docs/process-mapping.md").split("\n").filter((line) => line.startsWith("| "));
    expect(rows.slice(1).map((row) => row.split("|").slice(1, 3).map((cell) => cell.trim()))).toEqual(SAP_CONCEPTS);
  });

  it.each(files)("%s links only to files that exist", (file) => {
    const folder = file.includes("/") ? "docs/" : "";
    for (const [, target] of read(file).matchAll(/\]\(([^)#]+)\)/g)) expect(existsSync(folder + target!), target).toBe(true);
  });

  it("uat-scenarios.md numbers its tests in order and names automated tests that exist", () => {
    const text = read("docs/uat-scenarios.md");
    const ids = [...text.matchAll(/^\| UAT-(\d+) /gm)].map((m) => Number(m[1]));
    expect(ids).toEqual(ids.map((_, i) => i + 1));
    const tests = ["pages", "simulate", "playback"].map((name) => read(`tests/e2e/${name}.spec.ts`)).join();
    const named = [...text.matchAll(/\| Automated \| "([^"]+)" \|/g)].map((m) => m[1]!);
    expect(named.length).toBeGreaterThan(8);
    for (const name of named) expect(tests).toContain(`test("${name}"`);
  });

  it("uat-scenarios.md has an automated scenario for every requirement", () => {
    const automated = read("docs/uat-scenarios.md").split("\n").filter((line) => /\| Automated \|/.test(line));
    const covered = new Set<number>();
    for (const [, from, to] of automated.join("\n").matchAll(/BR-(\d+)(?: to BR-(\d+))?/g)) {
      for (let n = Number(from); n <= Number(to ?? from); n++) covered.add(n);
    }
    const required = [...read("docs/business-requirements.md").matchAll(/^\| BR-(\d+) /gm)].map((m) => Number(m[1]));
    expect(required.filter((n) => !covered.has(n))).toEqual([]);
  });
});
