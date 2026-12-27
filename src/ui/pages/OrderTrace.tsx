import type { Order, Scenario } from "../../engine/types";
import { REPORTS, type OrderTraceRow } from "../../reporting/reports";
import type { ConditionResult } from "../../reporting/run";
import { useReport, useSimulation } from "../data";
import { cartons, number, rupiah } from "../format";
import { ChoiceLine, OtherOrder, type OrderChoice } from "../parts/Choices";
import { Hand, Show, Stamp, ViewSql } from "../parts/Paper";
import type { Route } from "../route";

export default function OrderTrace({ route }: { route: Route }) {
  const week = useSimulation(route.condition);
  const choice = week.status === "ready" ? choiceOf(route, week.value) : null;
  return (
    <main className="trace">
      <h1>Follow one order</h1>
      <ChoiceLine route={route} choice={choice} />
      <Show loaded={week} what="300 orders">
        {({ scenario }) => <Trace route={route} scenario={scenario} order={choice!.order} />}
      </Show>
    </main>
  );
}

/** Starts with the order that came in the most pieces: it shows every step, backorders included. */
function choiceOf(route: Route, { scenario, results }: ConditionResult): OrderChoice {
  const { orders } = scenario;
  const { shipments } = results.find((r) => r.policy === route.policy)!;
  const deliveries = (o: Order) => shipments.filter((s) => s.orderId === o.id).length;
  const mostPieces = orders.reduce((best, o) => (deliveries(o) > deliveries(best) ? o : best));
  return { scenario, orders, order: orders.find((o) => o.id === route.order) ?? mostPieces };
}

function Trace({ route, scenario, order }: { route: Route; scenario: Scenario; order: Order }) {
  const customer = scenario.customers.find((c) => c.id === order.customerId)!;
  const trace = useReport(route.condition, "orderTrace", { policy: route.policy, order: order.id });
  return (
    <>
      <OtherOrder asked={route.order} scenario={scenario} shown={order} />
      <Show loaded={trace} what={order.id}>
        {(rows) => {
          const allDays = [...new Set(rows.map((r) => r.day))];
          const openAfter = (day: number) => sum(rows.filter((r) => r.day === day), (r) => r.waitingForStock + r.waitingForPicking);
          const completeOn = allDays.find((day) => openAfter(day) === 0);
          const days = allDays.filter((day) => day <= (completeOn ?? Infinity));
          const firstDay = rows.filter((r) => r.day === days[0]);
          return (
            <div className="trail">
              <section className="order-slip">
                <div>
                <h2>
                  {order.id}
                  <span>
                    {customer.name}, {customer.tier} customer
                  </span>
                </h2>
                <p>
                  Ordered on day {order.orderDay}. Wanted by day {order.requestedDay}.
                </p>
                <Outcome rows={rows} requestedDay={order.requestedDay} />
                <ViewSql sql={REPORTS.orderTrace.sql} about="this order" />
                </div>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Product</th>
                      <th scope="col">Cartons</th>
                    </tr>
                  </thead>
                  <tbody>
                    {firstDay.map((r) => (
                      <tr key={r.lineNo}>
                        <th scope="row">
                          <Hand>{r.productName}</Hand>
                        </th>
                        <td>
                          <Hand>{number(r.orderedCartons)}</Hand>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <ol className="days">
                {days.map((day) => (
                  <Day key={day} day={day} rows={rows.filter((r) => r.day === day)} />
                ))}
              </ol>
            </div>
          );
        }}
      </Show>
    </>
  );
}

const sum = (rows: OrderTraceRow[], value: (r: OrderTraceRow) => number) => rows.reduce((total, r) => total + value(r), 0);

function Outcome({ rows, requestedDay }: { rows: OrderTraceRow[]; requestedDay: number }) {
  const ordered = sum(rows.filter((r) => r.day === rows[0]!.day), (r) => r.orderedCartons);
  const shipped = sum(rows, (r) => r.shippedCartons);
  const onTime = sum(rows.filter((r) => r.day <= requestedDay), (r) => r.shippedCartons);
  return (
    <Stamp>
      {onTime === ordered ? "On time, in full" : shipped === ordered ? "Complete, but late" : `${cartons(ordered - shipped)} never sent`}
    </Stamp>
  );
}

function Day({ day, rows }: { day: number; rows: OrderTraceRow[] }) {
  const reserved = rows.filter((r) => r.reservedCartons > 0);
  const picked = rows.filter((r) => r.pickedCartons > 0);
  const shipped = sum(rows, (r) => r.shippedCartons);
  const forStock = sum(rows, (r) => r.waitingForStock);
  const forPicking = sum(rows, (r) => r.waitingForPicking);
  const quiet = reserved.length === 0 && picked.length === 0;
  return (
    <li>
      <h3 className="leaf">
        Day <b>{day}</b>
      </h3>
      <div className="papers">
        {reserved.length > 0 && (
          <div className="paper tag">
            <h4>Reserved</h4>
            <ul>
              {reserved.map((r) => (
                <li key={r.lineNo}>
                  {r.productName} <Hand>{cartons(r.reservedCartons)}</Hand>
                </li>
              ))}
            </ul>
          </div>
        )}
        {picked.length > 0 && (
          <div className="paper pick">
            <h4>Picked from</h4>
            <ul>
              {picked.map((r) => (
                <li key={r.lineNo}>
                  {r.productName} <Hand>{r.pickedFrom}</Hand>
                </li>
              ))}
            </ul>
          </div>
        )}
        {picked.length > 0 && (
          <div className="paper delivery">
            <h4>Delivery {picked[0]!.shipmentId}</h4>
            <p>
              <Hand>{cartons(shipped)}</Hand> left the warehouse.
            </p>
          </div>
        )}
        {picked.length > 0 && (
          <div className="paper invoice">
            <h4>Invoice {picked[0]!.invoiceId}</h4>
            <ul>
              {picked.map((r) => (
                <li key={r.lineNo}>
                  {number(r.invoicedCartons)} x {rupiah(r.netUnitPrice!)} <Hand>{rupiah(r.amount)}</Hand>
                </li>
              ))}
            </ul>
            <p>
              Total <Hand>{rupiah(sum(picked, (r) => r.amount))}</Hand>
            </p>
          </div>
        )}
        <p className="still">
          {quiet && "Nothing moved. "}
          {forStock > 0 && `${cartons(forStock)} waiting for stock. `}
          {forPicking > 0 && `${cartons(forPicking)} reserved, waiting for a picker.`}
          {forStock + forPicking === 0 && "The order is complete."}
        </p>
      </div>
    </li>
  );
}
