import { useMemo, useState } from "react";
import type { ConditionResult } from "../../reporting/run";
import { useSimulation } from "../data";
import { Clipboard } from "../parts/Choices";
import { DeliveryNote } from "../parts/DeliveryNote";
import { Ledger } from "../parts/Ledger";
import { Show, Simulated } from "../parts/Paper";
import type { Route } from "../route";
import { CARTONS_PER_BOX } from "../scene/Building";
import { Scene, describeFrame } from "../scene/Scene";
import { buildTimeline, endOfNextDay, frameAt, type Timeline } from "../timeline";

export default function Simulate({ route }: { route: Route }) {
  const simulation = useSimulation(route.condition);
  return (
    <main className="simulate">
      <h1>Play the week</h1>
      <Clipboard route={route} />
      <Show loaded={simulation} what="300 orders">
        {(result) => <Week key={`${route.condition} ${route.policy}`} route={route} result={result} />}
      </Show>
      <Simulated />
    </main>
  );
}

/** Before the first click the scene shows the first morning, with the shops already at the door. */
const opening = ({ days }: Timeline) => days[0]!.steps.find((s) => s.kind === "orders")!.end;

function Week({ route, result }: { route: Route; result: ConditionResult }) {
  const timeline = useMemo(
    () => buildTimeline(result.scenario, result.results.find((r) => r.policy === route.policy)!),
    [result, route.policy],
  );
  const [time, setTime] = useState(0);
  const finished = time >= timeline.duration;
  const frame = frameAt(timeline, time === 0 ? opening(timeline) : time);
  const description = describeFrame(frame);
  return (
    <>
      <div className="stage">
        <Scene frame={frame} description={description} />
        <p className="caption" role="status">
          {description}
        </p>
        <div className="controls">
          <button type="button" className="main" disabled={finished} onClick={() => setTime(endOfNextDay(timeline, time))}>
            Next day
          </button>
          <button type="button" disabled={finished} onClick={() => setTime(timeline.duration)}>
            Skip to results
          </button>
          {time > 0 && (
            <button type="button" onClick={() => setTime(0)}>
              Start over
            </button>
          )}
        </div>
        <p className="scale">
          Showing 3 of {result.scenario.customers.length} shops, the busiest of each tier. One drawn carton stands for up to{" "}
          {CARTONS_PER_BOX}. The numbers cover all {result.scenario.orders.length} orders.
        </p>
      </div>
      <DeliveryNote frame={frame} />
      {finished ? <Ledger route={route} /> : <p className="ledger-closed">The week&rsquo;s ledger is written after day {timeline.days.length}.</p>}
    </>
  );
}
