import { describe, expect, it } from "vitest";
import { CONDITIONS } from "../../src/data/generate";
import { binCode, binPoint } from "../../src/engine/routing";
import { POLICIES } from "../../src/engine/types";
import { simulateCondition } from "../../src/reporting/run";
import { CARTONS_PER_BOX, boxesFor } from "../../src/ui/scene/Building";
import { floorPosition } from "../../src/ui/scene/iso";
import { describeFrame } from "../../src/ui/scene/Scene";
import { poseOf } from "../../src/ui/scene/pose";
import { buildTimeline, endOfNextDay, frameAt, moodOf } from "../../src/ui/timeline";
import { parseBin, walkPath } from "../../src/ui/walkPath";

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0);
const cartonsIn = (items: { lines: { quantity: number }[] }[]) => sum(items, (i) => sum(i.lines, (l) => l.quantity));

const RUNS = CONDITIONS.flatMap((condition) => {
  const { scenario, results } = simulateCondition(condition);
  return results.map((result) => ({ name: `${condition}, ${result.policy}`, scenario, result, timeline: buildTimeline(scenario, result) }));
});

it("covers every condition and policy", () => {
  expect(RUNS).toHaveLength(CONDITIONS.length * POLICIES.length);
});

describe.each(RUNS)("$name", ({ scenario, result, timeline }) => {
  const days = Array.from({ length: scenario.days }, (_, i) => i + 1);
  const upTo = <T extends { day: number }>(items: T[], day: number) => items.filter((i) => i.day <= day);
  const endOf = (day: number) => timeline.days[day - 1]!.steps.at(-1)!.end;

  it("shows the engine's received, picked, shipped and invoiced at the end of every day", () => {
    expect(timeline.days.map((d) => d.day)).toEqual(days);
    for (const day of days) {
      const { totals } = frameAt(timeline, endOf(day));
      expect(totals).toEqual({
        received: sum(scenario.batches.filter((b) => b.receiptDay >= 1 && b.receiptDay <= day), (b) => b.quantity),
        picked: sum(upTo(result.picks, day), (p) => p.quantity),
        shipped: cartonsIn(upTo(result.shipments, day)),
        invoiced: cartonsIn(upTo(result.invoices, day)),
        invoicedAmount: sum(upTo(result.invoices, day), (i) => i.amount),
      });
    }
  });

  it("empties and fills every bin as the engine did", () => {
    const batch = new Map(scenario.batches.map((b) => [b.id, b]));
    for (const day of days) {
      const expected: Record<string, number> = {};
      for (const b of scenario.batches) {
        expected[binCode(b)] = (expected[binCode(b)] ?? 0) + (b.receiptDay <= day ? b.quantity : 0);
      }
      for (const p of upTo(result.picks, day)) expected[binCode(batch.get(p.batchId)!)]! -= p.quantity;
      expect(frameAt(timeline, endOf(day)).stock).toEqual(expected);
    }
  });

  it("owes each drawn shop what it ordered and did not get", () => {
    for (const day of days) {
      const { plan } = frameAt(timeline, endOf(day));
      const ordered = scenario.orders.filter((o) => o.orderDay <= day);
      expect(plan.owedAfter).toBe(cartonsIn(ordered) - cartonsIn(upTo(result.shipments, day)));
      for (const shop of plan.shops) {
        const own = ordered.filter((o) => o.customerId === shop.customerId);
        const ids = new Set(own.map((o) => o.id));
        const sent = upTo(result.shipments, day).filter((s) => ids.has(s.orderId));
        expect(shop.owedAfter).toBe(cartonsIn(own) - cartonsIn(sent));
        expect(shop.sent).toBe(cartonsIn(sent.filter((s) => s.day === day)));
      }
    }
  });

  it("sends the supplier truck only when goods arrive, and the delivery truck only when something shipped", () => {
    for (const plan of timeline.days) {
      const poses = plan.steps.flatMap((step) =>
        [0.1, 0.5, 0.8, 1].map((share) => poseOf(frameAt(timeline, step.start + (step.end - step.start) * share))),
      );
      expect(poses.some((p) => p.supplierTruck !== null)).toBe(plan.received > 0);
      const evening = poses.at(-1)!;
      expect(evening.deliveryTruck === null).toBe(plan.shipped > 0);
    }
  });

  it("never shows a later step before the earlier one: receive, orders, pick, ship, invoice", () => {
    const order = ["receive", "orders", "pick", "load", "note"];
    for (const [i, plan] of timeline.days.entries()) {
      const kinds = plan.steps.map((s) => order.indexOf(s.kind));
      expect(kinds).toEqual([...kinds].sort());
      const before = i === 0 ? frameAt(timeline, 0).totals : frameAt(timeline, endOf(i)).totals;
      for (const step of plan.steps) {
        const { totals } = frameAt(timeline, (step.start + step.end) / 2);
        const today = (key: "picked" | "shipped" | "invoiced") => totals[key] - before[key];
        const reached = order.indexOf(step.kind);
        expect(today("picked")).toBe(reached < 2 ? 0 : reached > 2 ? plan.picked : Math.round(plan.picked / 2));
        expect(today("shipped")).toBe(reached < 3 ? 0 : reached > 3 ? plan.shipped : Math.round(plan.shipped / 2));
        expect(today("invoiced")).toBe(reached < 4 ? 0 : Math.round(plan.invoiced / 2));
      }
    }
  });

  it("walks a calculated tour of that day, stop by stop along the shortest route", () => {
    for (const { day, tour, picked, steps } of timeline.days) {
      expect(tour === null).toBe(picked === 0);
      if (!tour) continue;
      expect(result.tours.filter((t) => t.day === day)).toContain(tour);
      const pick = steps.find((s) => s.kind === "pick")!;
      const places = tour.optimisedStops.map((code) => binPoint(parseBin(code)));
      walkPath(places).stopAt.forEach((metres, i) => {
        const { picker } = poseOf(frameAt(timeline, pick.start + (pick.end - pick.start) * (metres / tour.optimisedDistance)));
        const expected = floorPosition(places[i]!);
        expect(picker.a).toBeCloseTo(expected.a, 6);
        expect(picker.b).toBeCloseTo(expected.b, 6);
      });
    }
  });

  it("says that the queue is waiting only when somebody is", () => {
    for (const { day, orders, owedAfter, shipped, steps } of timeline.days) {
      if (orders > 0) continue;
      const text = describeFrame(frameAt(timeline, steps.find((s) => s.kind === "orders")!.end));
      expect(text).toBe(`Day ${day}. No new orders${owedAfter + shipped > 0 ? ". The queue is still waiting." : ", and nobody is waiting."}`);
    }
  });

  it("never runs backwards, never goes below zero and never hides cartons in a full bin", () => {
    let before = frameAt(timeline, 0);
    for (let time = 0; time <= timeline.duration; time += 97) {
      const now = frameAt(timeline, time);
      expect(now.plan.day).toBeGreaterThanOrEqual(before.plan.day);
      for (const key of ["received", "picked", "shipped", "invoiced"] as const) {
        expect(now.totals[key]).toBeGreaterThanOrEqual(before.totals[key]);
      }
      for (const cartons of Object.values(now.stock)) {
        expect(cartons).toBeGreaterThanOrEqual(0);
        expect(boxesFor(cartons)).toBe(Math.ceil(cartons / CARTONS_PER_BOX));
      }
      before = now;
    }
  });

  it("Next day, day after day, ends where Skip to results ends", () => {
    let time = 0;
    for (const day of days) {
      time = endOfNextDay(timeline, time);
      expect(frameAt(timeline, time).plan.day).toBe(day);
      expect(frameAt(timeline, time).progress).toBe(1);
    }
    expect(time).toBe(timeline.duration);
    expect(endOfNextDay(timeline, time)).toBe(timeline.duration);
    expect(frameAt(timeline, time)).toEqual(frameAt(timeline, timeline.duration + 5_000));
  });
});

it("reads a shop's mood from what it got", () => {
  const shop = (owedBefore: number, sent: number) =>
    moodOf({ customerId: "", name: "", tier: "Key", ordered: 0, owedBefore, sent, owedAfter: owedBefore - sent });
  expect([shop(0, 0), shop(5, 5), shop(5, 2), shop(5, 0)]).toEqual([null, "full", "part", "none"]);
});
