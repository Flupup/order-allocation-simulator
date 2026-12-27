import { useEffect, useMemo, useRef } from "react";
import { POLICY_NAMES } from "../../reporting/database";
import type { ConditionResult } from "../../reporting/run";
import { useSimulation } from "../data";
import { Clipboard } from "../parts/Choices";
import { DeliveryNote, StampOnScene } from "../parts/DeliveryNote";
import { Ledger } from "../parts/Ledger";
import { Show } from "../parts/Paper";
import type { Speed } from "../player";
import type { Route } from "../route";
import { CARTONS_PER_BOX } from "../scene/Building";
import { Scene, whatHappens } from "../scene/Scene";
import { buildTimeline, endOfNextDay, frameAt, type Timeline } from "../timeline";
import { useCalm, usePlayer } from "../usePlayer";
import { CONDITION_NAME } from "../wording";

export default function Simulate({ route }: { route: Route }) {
  const simulation = useSimulation(route.condition);
  return (
    <main className="simulate">
      <h1>Play the week</h1>
      <Clipboard route={route} />
      <Show loaded={simulation} what="300 orders">
        {(result) => <Week key={`${route.condition} ${route.policy}`} route={route} result={result} />}
      </Show>
    </main>
  );
}

/** Before the first click the scene shows the first morning, with the shops already at the door. */
const opening = ({ days }: Timeline) => days[0]!.steps.find((s) => s.kind === "orders")!.end;

const SPEEDS: Speed[] = [1, 2];

function Week({ route, result }: { route: Route; result: ConditionResult }) {
  const timeline = useMemo(
    () => buildTimeline(result.scenario, result.results.find((r) => r.policy === route.policy)!),
    [result, route.policy],
  );
  const { duration, days } = timeline;
  const {
    player,
    state: { time, playing, speed },
  } = usePlayer(duration);
  const calm = useCalm();
  const ledger = useRef<HTMLDivElement>(null);
  const goToLedger = useRef(false);
  const mainButton = useRef<HTMLButtonElement>(null);

  const finished = time >= duration;
  const frame = frameAt(timeline, time === 0 && !playing ? opening(timeline) : time);
  const happens = whatHappens(frame);
  const now = `Day ${frame.plan.day}. ${CONDITION_NAME[route.condition]}, ${POLICY_NAMES[route.policy]}.`;

  const readLedger = () => {
    ledger.current?.scrollIntoView();
    ledger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (finished && goToLedger.current) readLedger();
    goToLedger.current = false;
  }, [finished]);
  useEffect(() => {
    if (calm) player.pause();
  }, [calm, player]);

  const nextDay = () => {
    const end = endOfNextDay(timeline, time);
    player.jumpTo(end);
    // The last day switches this button off, so the keyboard moves on to the main one.
    if (end === duration) mainButton.current?.focus();
  };
  const startOver = () => {
    player.jumpTo(0);
    mainButton.current?.focus();
  };
  const [mainName, mainAction] = finished
    ? ["Read the ledger", readLedger]
    : calm
      ? ["Next day", nextDay]
      : playing
        ? ["Pause", player.pause]
        : ["Play", player.play];

  return (
    <>
      <div className={time > 0 || playing ? "stage started" : "stage"}>
        <div className="picture">
          <Scene frame={frame} description={`${now} ${happens}`} />
          <StampOnScene frame={frame} />
          <p className="examples">
            Showing {frame.plan.shops.length} of {result.scenario.customers.length} shops as examples.
          </p>
        </div>
        <p className="caption" role="status">
          <span>{now}</span> {happens}
        </p>
        <div className="controls">
          <button type="button" className="main" ref={mainButton} onClick={mainAction}>
            {mainName}
          </button>
          {!calm && (
            <>
              <fieldset className="tours speed" disabled={finished}>
                <legend className="sr-only">Speed</legend>
                {SPEEDS.map((s) => (
                  <label key={s}>
                    <input type="radio" name="speed" checked={speed === s} onChange={() => player.setSpeed(s)} />
                    <span>{s}x</span>
                  </label>
                ))}
              </fieldset>
              <button type="button" disabled={finished} onClick={nextDay}>
                Next day
              </button>
            </>
          )}
          <button
            type="button"
            disabled={finished}
            onClick={() => {
              goToLedger.current = true;
              player.jumpTo(duration);
            }}
          >
            Skip to results
          </button>
          {time > 0 && (
            <button type="button" onClick={startOver}>
              Start over
            </button>
          )}
        </div>
        <p className="scale">
          The shops are the busiest of each tier. On the racks, one drawn carton stands for up to{" "}
          {CARTONS_PER_BOX}. Cartons on the move only show that something moves. The numbers cover all{" "}
          {result.scenario.orders.length} orders.
        </p>
      </div>
      <DeliveryNote frame={frame} />
      {finished ? (
        <div className="ledger-spot" ref={ledger} tabIndex={-1}>
          <Ledger route={route} />
        </div>
      ) : (
        <p className="ledger-closed">The week&rsquo;s ledger is written after day {days.length}.</p>
      )}
    </>
  );
}
