import { useState } from "react";
import { binCode } from "../../engine/routing";
import type { Order, PickTour } from "../../engine/types";
import { REPORTS, type OrderWalkRow } from "../../reporting/reports";
import type { ConditionResult } from "../../reporting/run";
import { useReport, useSimulation, type Loaded } from "../data";
import { cartons, kilometres, metres, percent } from "../format";
import { ChoiceLine, OtherOrder, type OrderChoice } from "../parts/Choices";
import { FloorMap } from "../parts/FloorMap";
import { Hand, Show, ViewSql } from "../parts/Paper";
import type { Route } from "../route";

export default function Warehouse({ route }: { route: Route }) {
  const week = useSimulation(route.condition);
  const choice = week.status === "ready" ? choiceOf(route, week.value) : null;
  return (
    <main className="warehouse">
      <h1>The long way and the short way</h1>
      <ChoiceLine route={route} choice={choice} />
      <Show loaded={week} what="the pick tours">
        {(result) => <Walk route={route} result={result} order={choice!.order} />}
      </Show>
    </main>
  );
}

const saved = (t: PickTour) => t.baselineDistance - t.optimisedDistance;

/** Only orders that were picked have a route. The one that saves the most comes first. */
function choiceOf(route: Route, { scenario, results }: ConditionResult): OrderChoice {
  const { tours } = results.find((r) => r.policy === route.policy)!;
  const picked = new Set(tours.map((t) => t.orderId));
  const orders = scenario.orders.filter((o) => picked.has(o.id));
  const mostSaved = tours.reduce((best, t) => (saved(t) > saved(best) ? t : best));
  return { scenario, orders, order: orders.find((o) => o.id === route.order) ?? orders.find((o) => o.id === mostSaved.orderId)! };
}

function Walk({ route, result: { scenario, results }, order }: { route: Route; result: ConditionResult; order: Order }) {
  const { tours, picks } = results.find((r) => r.policy === route.policy)!;
  const own = tours.filter((t) => t.orderId === order.id);
  const longest = own.reduce((best, t) => (saved(t) > saved(best) ? t : best));

  const [chosen, setChosen] = useState<{ order: string; index: number } | null>(null);
  const tour = (chosen?.order === order.id ? own[chosen.index] : undefined) ?? longest;

  const walk = useReport(route.condition, "orderWalk", { policy: route.policy, order: order.id });
  const measured = walk.status === "ready" ? walk.value.find((w) => w.day === tour.day && w.tourNo === tour.tourNo) : undefined;

  const batch = new Map(scenario.batches.map((b) => [b.id, b]));
  const product = new Map(scenario.products.map((p) => [p.id, p.name]));
  const take = (code: string) =>
    picks
      .filter((p) => p.day === tour.day && p.orderId === order.id && binCode(batch.get(p.batchId)!) === code)
      .map((p) => `${product.get(batch.get(p.batchId)!.productId)!}, ${cartons(p.quantity)}`)
      .join("; ");

  return (
    <>
      <OtherOrder asked={route.order} scenario={scenario} shown={order} />
      {own.length > 1 && (
        <fieldset className="tours">
          <legend>{order.id} was picked in more than one round</legend>
          {own.map((t, i) => (
            <label key={`${t.day} ${t.tourNo}`}>
              <input type="radio" name="tour" checked={t === tour} onChange={() => setChosen({ order: order.id, index: i })} />
              <span>
                Day {t.day}
                {own.filter((o) => o.day === t.day).length > 1 && `, round ${t.tourNo}`}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="maps">
        <figure>
          <figcaption>
            <h2>As listed on the order</h2>
            <Hand>{measured ? metres(measured.baselineDistance) : "..."}</Hand>
          </figcaption>
          <Tape metres={tour.baselineDistance} longest={tour.baselineDistance} />
          <FloorMap
            kind="listed"
            stops={tour.baselineStops}
            label={`Route in the order of the list: ${tour.baselineStops.join(", ")}. ${metres(tour.baselineDistance)}.`}
          />
        </figure>
        <figure>
          <figcaption>
            <h2>Shortest route</h2>
            <Hand>{measured ? metres(measured.optimisedDistance) : "..."}</Hand>
          </figcaption>
          <Tape metres={tour.optimisedDistance} longest={tour.baselineDistance} />
          <FloorMap
            kind="shortest"
            stops={tour.optimisedStops}
            label={`Shortest route: ${tour.optimisedStops.join(", ")}. ${metres(tour.optimisedDistance)}.`}
          />
        </figure>
        <div className="pick-list">
          <h2>Pick list</h2>
          <p>
            {order.id}, day {tour.day}
          </p>
          <ol>
            {tour.optimisedStops.map((code) => (
              <li key={code}>
                <b>{code}</b> <Hand>{take(code)}</Hand>
              </li>
            ))}
          </ol>
          <WeekWalk walk={walk} tour={tour} />
        </div>
      </div>
    </>
  );
}

function WeekWalk({ walk, tour }: { walk: Loaded<OrderWalkRow[]>; tour: PickTour }) {
  return (
    <>
      <Show loaded={walk} what="the walking">
        {(rows) => {
          const row = rows.find((w) => w.day === tour.day && w.tourNo === tour.tourNo)!;
          const less = row.baselineDistance - row.optimisedDistance;
          return (
            <>
              <p>{less > 0 ? `The short way saves ${metres(less)} on this round.` : "The list was already in the best order."}</p>
              <p>
                Over the whole week the pickers walk {kilometres(row.weekOptimisedDistance)} instead of{" "}
                {kilometres(row.weekBaselineDistance)}, which is {percent(row.weekDistanceSaved)} less.
              </p>
            </>
          );
        }}
      </Show>
      <ViewSql sql={REPORTS.orderWalk.sql} about="the walking distances" />
    </>
  );
}

/** A measuring tape, pulled out as far as the walk is long. Both tapes use the same scale, with a mark every 10 m. */
function Tape({ metres: length, longest }: { metres: number; longest: number }) {
  const pulled = 26 + (length / longest) * 370;
  return (
    <svg className="tape" viewBox="0 0 400 26" aria-hidden="true">
      <path d={`M22 8H${pulled}v13H22z`} className="tape-band" />
      <path
        d={Array.from({ length: Math.floor(length / 10) }, (_, i) => `M${(26 + ((i + 1) * 3700) / longest).toFixed(1)} 8v${(i + 1) % 5 === 0 ? 9 : 5}`).join("")}
        className="tape-marks"
      />
      <path d="M1 1h27v24H1z" className="tape-case" />
    </svg>
  );
}
