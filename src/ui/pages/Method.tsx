import type { OverviewData } from "../../reporting/overview";
import overview from "../overview.generated.json";
import { ProcessDiagram } from "../parts/ProcessDiagram";
import { DOCUMENTS } from "./documents";
import { hrefFor } from "../route";
import { CONDITION_NAME, limitExplained } from "../wording";

const MAPPING: [string, string][] = [
  ["Sales order", "SD sales order"],
  ["Tier and volume discount", "SD pricing (condition technique)"],
  ["Stock allocation, backorder", "Availability check (ATP), backorder processing"],
  ["Delivery", "Outbound delivery"],
  ["Picking", "EWM warehouse task and warehouse order"],
  ["FIFO bin selection", "EWM stock removal strategy"],
  ["Goods issue", "Post goods issue"],
  ["Invoice", "SD billing document"],
];

const MEASURES: [string, string][] = [
  ["Fill rate", "Cartons shipped by the end, divided by cartons ordered."],
  ["On time, in full", "Orders with every line fully shipped on or before the requested day, divided by all orders."],
  ["Revenue", "The sum of all invoices, without tax."],
  ["Gross margin", "Net price minus unit cost, times the cartons shipped."],
  ["Waiting for stock", "Cartons ordered but never reserved."],
  ["Waiting for picking", "Cartons reserved but not picked by the end."],
  ["Nights in the racks", "How long a reserved carton waits on average. One that is never picked counts until the last night."],
  ["Worst-served shop", "The customer with the lowest fill rate."],
  ["Walking saved", "Listed route minus shortest route, divided by listed route."],
];

export default function Method() {
  return (
    <main className="method">
      <h1>How the warehouse works</h1>
      <p className="intro">
        Every day runs in the same order. Goods arrive, stock is given out by the chosen policy, pickers pick until their capacity
        is used up, and everything picked is shipped and invoiced the same day.
      </p>
      <ProcessDiagram />

      <section className="house-rules">
        <h2>House rules</h2>
        <ol>
          <li>An order may be shipped in parts. What is missing stays open until the week ends.</li>
          <li>Reserved stock is never taken back, even for a more important order.</li>
          <li>The picking queue is ranked again every morning. A reserved carton can therefore still be late.</li>
          <li>The oldest stock leaves first.</li>
          <li>Key customers get 5% off, Standard 2%, Small nothing. An order line of 50 cartons or more gets a further 3%.</li>
          <li>The volume discount follows what was ordered, not what could be shipped.</li>
          <li>Each order is picked on its own round. A round has at most 10 stops.</li>
        </ol>
      </section>

      <section className="counting">
        <h2>How we count</h2>
        <dl>
          {MEASURES.map(([name, meaning]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
        <p>
          The figures are calculated twice, once in TypeScript and once in SQL. The automated tests only pass when both agree to the
          last carton and rupiah. The comparison, the ledger, the distances and the order trace show the SQL figures. The animation
          and its delivery note are drawn from the simulation itself.
        </p>
      </section>

      <section className="left-out">
        <h2>What it leaves out</h2>
        <ul>
          <li>All data is generated. The company, its customers and its products do not exist.</li>
          <li>The week stops after day 6. A real warehouse would keep working through the backorders.</li>
          <li>Customers never cancel, so the goodwill lost by a late delivery is not in the margin.</li>
          <li>Picking capacity is a fixed number of cartons per day. Time spent walking does not reduce it.</li>
          <li>Tax, returns, transport and more than one warehouse are not modelled.</li>
        </ul>
      </section>

      <section className="limits">
        <h2>What stops more from leaving</h2>
        <dl>
          {(overview as OverviewData).limits.map((limit) => (
            <div key={limit.condition}>
              <dt>{CONDITION_NAME[limit.condition]}</dt>
              <dd>{limitExplained(limit)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="sap">
        <h2>In SAP terms</h2>
        <p>
          This project is not built on SAP and does not connect to it. Its steps are mapped to SAP SD and EWM process concepts, so
          that people who know those can find their way.
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Here</th>
              <th scope="col">SAP concept</th>
            </tr>
          </thead>
          <tbody>
            {MAPPING.map(([step, concept]) => (
              <tr key={step}>
                <th scope="row">{step}</th>
                <td>{concept}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="behind">
        <h2>The papers behind it</h2>
        <ul className="papers-list">
          {DOCUMENTS.map(({ slug, title, about }) => (
            <li key={slug}>
              <a href={hrefFor(`documents/${slug}`)}>{title}</a> {about}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
