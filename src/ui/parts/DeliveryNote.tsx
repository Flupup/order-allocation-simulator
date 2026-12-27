import { number, rupiah } from "../format";
import type { Frame } from "../timeline";
import { Hand, Stamp } from "./Paper";

/** Rows are written one after another while the note step runs. */
const isWritten = ({ step, progress }: Frame, row: number) => step === "note" && progress >= 0.1 + row * 0.12;

export function DeliveryNote({ frame }: { frame: Frame }) {
  const { plan } = frame;
  const closed = isWritten(frame, 5);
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
              <td>{isWritten(frame, i) && <Hand>{shop.owedBefore === 0 ? "-" : number(shop.sent)}</Hand>}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">All shops together</th>
            <td>
              <Hand>{number(plan.owedAfter + plan.shipped)}</Hand>
            </td>
            <td>{isWritten(frame, 3) && <Hand>{number(plan.shipped)}</Hand>}</td>
          </tr>
          <tr>
            <th scope="row">Invoiced</th>
            <td colSpan={2}>{isWritten(frame, 4) && <Hand>{rupiah(plan.invoicedAmount)}</Hand>}</td>
          </tr>
        </tbody>
      </table>
      <footer>
        <span>All quantities in cartons</span>
        {closed && <Stamp>{plan.owedAfter > 0 ? `${number(plan.owedAfter)} short` : "All sent"}</Stamp>}
      </footer>
    </section>
  );
}
