import { memo } from "react";
import { number, rupiah } from "../format";
import type { DayPlan, Frame } from "../timeline";
import { Hand, Stamp } from "./Paper";

/** Rows are written one after another while the note step runs. The stamp comes last. */
const LINES = 6;
const linesWritten = ({ step, progress }: Frame) =>
  step === "note" ? Math.min(LINES, Math.max(0, Math.floor((progress - 0.1) / 0.12 + 1))) : 0;

/** The day in one stamp, once the note is complete. */
const DayStamp = ({ plan }: { plan: DayPlan }) => <Stamp>{plan.owedAfter > 0 ? `${number(plan.owedAfter)} short` : "All sent"}</Stamp>;

/** On small screens the note lies below the scene, so its stamp is also put on the picture. The caption says the same in words. */
export const StampOnScene = ({ frame }: { frame: Frame }) =>
  linesWritten(frame) === LINES && (
    <div className="scene-stamp" aria-hidden="true">
      <DayStamp plan={frame.plan} />
    </div>
  );

export const DeliveryNote = ({ frame }: { frame: Frame }) => <Note plan={frame.plan} written={linesWritten(frame)} />;

const Note = memo(function Note({ plan, written }: { plan: DayPlan; written: number }) {
  return (
    <section className="note delivery-note" aria-label={`Delivery note, day ${plan.day}`}>
      <header>
        <h2>Delivery note</h2>
        <span>No. {String(plan.day).padStart(4, "0")}</span>
      </header>
      <table>
        <thead>
          <tr>
            <th scope="col">Shop</th>
            <th scope="col">Waiting for</th>
            <th scope="col">Sent</th>
          </tr>
        </thead>
        <tbody>
          {plan.shops.map((shop, i) => (
            <tr key={shop.customerId}>
              <th scope="row">
                <Hand>{shop.name}</Hand> {shop.tier}
              </th>
              <td>
                <Hand>{number(shop.owedBefore)}</Hand>
              </td>
              <td>{written > i && <Hand>{shop.owedBefore === 0 ? "-" : number(shop.sent)}</Hand>}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">All shops together</th>
            <td>
              <Hand>{number(plan.owedAfter + plan.shipped)}</Hand>
            </td>
            <td>{written > 3 && <Hand>{number(plan.shipped)}</Hand>}</td>
          </tr>
          <tr>
            <th scope="row">Invoiced</th>
            <td colSpan={2}>{written > 4 && <Hand>{rupiah(plan.invoicedAmount)}</Hand>}</td>
          </tr>
        </tbody>
      </table>
      <footer>
        <span>All quantities in cartons</span>
        {written === LINES && <DayStamp plan={plan} />}
      </footer>
    </section>
  );
});
