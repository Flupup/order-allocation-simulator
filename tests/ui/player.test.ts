import { describe, expect, it } from "vitest";
import { CONDITIONS } from "../../src/data/generate";
import { simulateCondition } from "../../src/reporting/run";
import { createPlayer, type Clock } from "../../src/ui/player";
import { buildTimeline, endOfNextDay, frameAt } from "../../src/ui/timeline";

/** A clock that only moves when the test says so. */
function handClock() {
  let now = 1_000;
  let nextId = 0;
  const waiting = new Map<number, () => void>();
  const clock: Clock = {
    now: () => now,
    nextFrame: (callback) => (waiting.set(++nextId, callback), nextId),
    cancel: (id) => void waiting.delete(id),
  };
  return {
    clock,
    waiting,
    advance: (ms: number) => {
      now += ms;
      const due = [...waiting.values()];
      waiting.clear();
      due.forEach((callback) => callback());
    },
  };
}

describe.each(CONDITIONS)("playing the week, %s", (condition) => {
  const { scenario, results } = simulateCondition(condition);

  it.each(results)("$policy: playing to the end, day by day and skipping all give the same result", (result) => {
    const timeline = buildTimeline(scenario, result);
    const { clock, advance } = handClock();
    const played = createPlayer(timeline.duration, clock);
    played.play();
    // Uneven frames, as on a real phone.
    for (let i = 0; played.getState().playing; i++) advance([16, 33, 17, 50, 120][i % 5]!);

    const skipped = createPlayer(timeline.duration, clock);
    skipped.jumpTo(timeline.duration);

    const stepped = createPlayer(timeline.duration, clock);
    for (let day = 1; day <= scenario.days; day++) stepped.jumpTo(endOfNextDay(timeline, stepped.getState().time));

    const end = frameAt(timeline, skipped.getState().time);
    expect(frameAt(timeline, played.getState().time)).toEqual(end);
    expect(frameAt(timeline, stepped.getState().time)).toEqual(end);
    const cartons = (items: { lines: { quantity: number }[] }[]) => items.flatMap((i) => i.lines).reduce((sum, l) => sum + l.quantity, 0);
    expect(end.totals.shipped).toBe(cartons(result.shipments));
    expect(end.totals.invoiced).toBe(cartons(result.invoices));
  });
});

describe("the player", () => {
  const playing = (duration = 10_000) => {
    const hand = handClock();
    const player = createPlayer(duration, hand.clock);
    player.play();
    return { ...hand, player };
  };

  it("runs twice as fast at 2x, from the moment it is chosen", () => {
    const { player, advance } = playing();
    advance(100);
    expect(player.getState().time).toBe(100);
    player.setSpeed(2);
    advance(100);
    expect(player.getState().time).toBe(300);
  });

  it("stands still while paused and carries on from the same moment", () => {
    const { player, advance, waiting } = playing();
    advance(100);
    player.pause();
    expect(waiting.size).toBe(0);
    advance(5_000);
    player.play();
    advance(20);
    expect(player.getState()).toMatchObject({ time: 120, playing: true });
  });

  it("does not jump ahead after a long hiccup", () => {
    const { player, advance } = playing();
    advance(9_000);
    expect(player.getState().time).toBe(250);
  });

  it("stops exactly at the end and asks for no more frames", () => {
    const { player, advance, waiting } = playing(120);
    advance(100);
    advance(100);
    expect(player.getState()).toMatchObject({ time: 120, playing: false });
    expect(waiting.size).toBe(0);
    player.play();
    expect(player.getState().playing).toBe(false);
  });

  it("never runs two loops at once", () => {
    const { player, waiting } = playing();
    player.play();
    player.pause();
    player.play();
    expect(waiting.size).toBe(1);
    player.jumpTo(50);
    expect(waiting.size).toBe(0);
    expect(player.getState()).toMatchObject({ time: 50, playing: false });
  });
});
