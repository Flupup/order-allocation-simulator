import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import initSqlJs from "sql.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CONDITIONS } from "../../src/data/generate";
import { binCode, binPoint } from "../../src/engine/routing";
import { POLICIES, type Policy, type Tier } from "../../src/engine/types";
import { overviewData, type OverviewData } from "../../src/reporting/overview";
import { REPORTS, runReport, type KpiRow, type TierRow } from "../../src/reporting/reports";
import { runCondition, simulateCondition } from "../../src/reporting/run";
import saved from "../../src/ui/overview.generated.json";
import savedStill from "../../src/ui/still.generated.json";
import { stillData } from "../../src/ui/still";
import { DOCUMENTS } from "../../src/ui/pages/documents";
import { Markdown } from "../../src/ui/parts/Markdown";
import { hrefFor, parseRoute } from "../../src/ui/route";
import { parseBin, pointAlong, walkPath } from "../../src/ui/walkPath";
import { comparisonStamps, mainFinding, takeaway, weekVerdict } from "../../src/ui/wording";

const sql = await initSqlJs();
const peak = runCondition(sql, "peak");
afterAll(() => peak.db.close());
const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);

describe("Overview", () => {
  it("shows the figures a fresh run gives", () => {
    expect(saved).toEqual(overviewData(sql));
    expect(savedStill).toEqual(JSON.parse(JSON.stringify(stillData())));
  });

  it("draws one row of cartons for all four policies, because the three parts are the same for each", () => {
    const { kpis, orderedCartons } = saved as OverviewData;
    for (const k of kpis) {
      expect([k.shippedCartons, k.waitingForPicking, k.waitingForStock]).toEqual([
        kpis[0]!.shippedCartons,
        kpis[0]!.waitingForPicking,
        kpis[0]!.waitingForStock,
      ]);
      expect(k.shippedCartons + k.waitingForPicking + k.waitingForStock).toBe(orderedCartons);
    }
  });
});

describe("the wording follows the results", () => {
  const kpi = (policy: Policy, otifOrders: number, grossMargin: number, shippedCartons = 100) =>
    ({ policy, policyName: policy, orders: 10, otifOrders, grossMargin, shippedCartons }) as KpiRow;
  const tier = (policy: Policy, name: Tier, fillRate: number) => ({ policy, tier: name, fillRate }) as TierRow;

  it("names the policy that earns the most, the one that is most often on time, and the difference", () => {
    const kpis = [kpi("fcfs", 9, 1_000), kpi("margin", 4, 3_500)];
    expect(mainFinding(kpis)).toBe(
      "All four policies ship the same 100 cartons, but the one that earns the most leaves 5 more orders late or incomplete than the most punctual one.",
    );
    const text = takeaway(kpis, [tier("fcfs", "Key", 0.9), tier("margin", "Small", 0.2)]);
    expect(text[0]).toBe("\u201cmargin\u201d earns Rp 2,500 more than \u201cfcfs\u201d, and leaves 5 more orders late or incomplete.");
    expect(text[1]).toContain("20.0% of what Small ones did");
  });

  it("claims no trade-off when one policy wins both, and no equal totals when they differ", () => {
    const kpis = [kpi("fcfs", 9, 4_000, 90), kpi("margin", 4, 3_500, 100)];
    expect(mainFinding(kpis)).toBe("The four policies ship between 90 and 100 cartons.");
    expect(takeaway(kpis, [])).toEqual([]);
  });

  it("gives no stamp for a tie", () => {
    const kpis = [kpi("fcfs", 9, 1_000), kpi("margin", 9, 1_000)];
    expect(comparisonStamps(kpis, [tier("fcfs", "Key", 1), tier("margin", "Key", 1)])).toEqual({});
  });

  it("only says everyone was on time when every order was", () => {
    expect(weekVerdict(kpi("fcfs", 10, 0), [tier("fcfs", "Key", 1)])).toBe("Everyone served on time");
    expect(weekVerdict(kpi("fcfs", 9, 0), [tier("fcfs", "Key", 0.9)])).toBe("1 order late or short");
    expect(weekVerdict(kpi("fcfs", 2, 0), [tier("fcfs", "Small", 0.2)])).toBe("Small shops got 20.0%");
  });
});

describe("the drawn walk", () => {
  it.each(CONDITIONS)("is exactly as long as the engine says, for every tour, %s", (condition) => {
    for (const { tours } of simulateCondition(condition).results) {
      for (const tour of tours) {
        const lengthOf = (stops: string[]) => walkPath(stops.map((code) => binPoint(parseBin(code)))).length;
        expect(lengthOf(tour.optimisedStops)).toBe(tour.optimisedDistance);
        expect(lengthOf(tour.baselineStops)).toBe(tour.baselineDistance);
      }
    }
  });

  it("starts and ends at the depot and passes each stop at the distance it names", () => {
    const stops = [{ aisle: 2, bay: 3 }, { aisle: 4, bay: 9 }].map(binPoint);
    const walk = walkPath(stops);
    expect(pointAlong(walk, 0)).toEqual({ x: 0, y: 0 });
    expect(pointAlong(walk, walk.length)).toEqual({ x: 0, y: 0 });
    expect(walk.stopAt.map((at) => pointAlong(walk, at))).toEqual(stops);
  });
});

describe.each(POLICIES)("order pages equal the engine, %s", (policy) => {
  const { scenario, results, db } = peak;
  const result = results.find((r) => r.policy === policy)!;
  const binOf = new Map(scenario.batches.map((b) => [b.id, binCode(b)]));

  it("traces every order through reserved, picked, delivered, invoiced and still open", () => {
    for (const order of scenario.orders) {
      const own = <T extends { orderId: string }>(items: T[]) => items.filter((i) => i.orderId === order.id);
      const allocations = own(result.allocations);
      const picks = own(result.picks);
      const shipments = own(result.shipments);
      const invoices = result.invoices.filter((i) => shipments.some((s) => s.id === i.shipmentId));

      const expected = [];
      for (let day = order.orderDay; day <= scenario.days; day++) {
        for (const line of order.lines) {
          const ofLine = (p: { lineNo: number }) => p.lineNo === line.lineNo;
          const reserved = allocations.filter((a) => ofLine(a) && a.day === day);
          const picked = picks.filter((p) => ofLine(p) && p.day === day);
          const shipped = shipments.filter((s) => s.day === day).flatMap((s) => s.lines.filter(ofLine).map((l) => ({ ...l, id: s.id })));
          const billed = invoices.filter((i) => i.day === day).flatMap((i) => i.lines.filter(ofLine).map((l) => ({ ...l, id: i.id })));
          const reservedSoFar = sum(allocations.filter((a) => ofLine(a) && a.day <= day), (a) => a.quantity);
          const shippedSoFar = sum(shipments.filter((s) => s.day <= day).flatMap((s) => s.lines.filter(ofLine)), (l) => l.quantity);
          expected.push({
            day,
            lineNo: line.lineNo,
            productName: scenario.products.find((p) => p.id === line.productId)!.name,
            orderedCartons: line.quantity,
            reservedCartons: sum(reserved, (a) => a.quantity),
            pickedCartons: sum(picked, (p) => p.quantity),
            pickedFrom: picked.map((p) => `${binOf.get(p.batchId)!}: ${p.quantity}`).sort().join(", ") || null,
            shipmentId: shipped[0]?.id ?? null,
            shippedCartons: sum(shipped, (l) => l.quantity),
            invoiceId: billed[0]?.id ?? null,
            invoicedCartons: sum(billed, (l) => l.quantity),
            netUnitPrice: billed[0]?.netUnitPrice ?? null,
            amount: sum(billed, (l) => l.amount),
            waitingForStock: line.quantity - reservedSoFar,
            waitingForPicking: reservedSoFar - shippedSoFar,
          });
        }
      }
      const rows = runReport(db, REPORTS.orderTrace, { $policy: policy, $order: order.id }).map((r) => ({
        ...r,
        pickedFrom: r.pickedFrom?.split(", ").sort().join(", ") ?? null,
      }));
      expect(rows).toEqual(expected);
    }
  });

  it("gives every tour its own distance and the same week total", () => {
    const week = { base: sum(result.tours, (t) => t.baselineDistance), best: sum(result.tours, (t) => t.optimisedDistance) };
    for (const order of scenario.orders) {
      const rows = runReport(db, REPORTS.orderWalk, { $policy: policy, $order: order.id });
      const own = result.tours.filter((t) => t.orderId === order.id);
      expect(rows.map((r) => [r.day, r.tourNo, r.baselineDistance, r.optimisedDistance])).toEqual(
        own.map((t) => [t.day, t.tourNo, t.baselineDistance, t.optimisedDistance]),
      );
      for (const r of rows) {
        expect([r.weekBaselineDistance, r.weekOptimisedDistance]).toEqual([week.base, week.best]);
        expect(r.weekDistanceSaved).toBeCloseTo((week.base - week.best) / week.base, 12);
      }
    }
  });
});

describe("addresses", () => {
  it("keep every choice and ignore nonsense", () => {
    const route = { path: "trace", condition: "normal", policy: "margin", order: "SO007" } as const;
    expect(parseRoute(hrefFor("trace", { condition: "normal", policy: "margin", order: "SO007" }))).toEqual(route);
    expect(parseRoute("#/simulate?condition=storm&policy=%3Cscript%3E")).toEqual({ path: "simulate", condition: "peak", policy: "fcfs", order: null });
    expect(parseRoute("").path).toBe("");
  });
});

describe("text", () => {
  // Links between documents read the chosen week from the address.
  beforeAll(() => void vi.stubGlobal("window", { location: { hash: "#/documents/results" } }));
  afterAll(() => void vi.unstubAllGlobals());

  it.each(DOCUMENTS)("$title is fully rendered, and links only to documents that exist", ({ text }) => {
    const html = renderToStaticMarkup(createElement(Markdown, { text }));
    const words = html.replace(/<[^>]*>/g, " ");
    expect(words).not.toMatch(/\*\*|\]\(|```|<!--|\| ?-/);
    for (const [, slug] of html.matchAll(/href="#\/documents\/([^"]*)"/g)) {
      expect(DOCUMENTS.map((d) => d.slug)).toContain(slug);
    }
  });

  it("has no em dash on any page or in any document", () => {
    const files = ["docs", "src/ui", "scripts"].flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((name) => /\.(tsx?|md|json|css)$/.test(name))
        .map((name) => `${folder}/${name}`),
    );
    expect(files.length).toBeGreaterThan(20);
    for (const file of [...files, "index.html", "README.md"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/[\u2013\u2014]/);
  });
});
