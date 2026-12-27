import { REPORTS, type DailyBackorderRow, type KpiRow, type TierRow } from "../../reporting/reports";
import { POLICY_NAMES } from "../../reporting/database";
import { useReport } from "../data";
import { cartons, kilometres, nights, number, percent, rupiah } from "../format";
import type { Route } from "../route";
import { CONDITION_NAME, weekVerdict } from "../wording";
import { CartonRow, Hand, Show, Stamp, ViewSql } from "./Paper";

/** The week, written up. Every figure on this page comes from SQL. */
export function Ledger({ route: { condition, policy } }: { route: Route }) {
  const kpis = useReport(condition, "kpiByPolicy");
  const tiers = useReport(condition, "serviceByTier");
  return (
    <section className="ledger" aria-labelledby="ledger-title">
      <h2 id="ledger-title">
        {CONDITION_NAME[condition]}, {POLICY_NAMES[policy].toLowerCase()}
      </h2>
      <Show loaded={kpis} what="the week">
        {(kpiRows) => (
          <Show loaded={tiers} what="the shops">
            {(tierRows) => {
              const kpi = kpiRows.find((k) => k.policy === policy)!;
              const ownTiers = tierRows.filter((t) => t.policy === policy);
              return (
                <>
                  <Stamp>{weekVerdict(kpi, ownTiers)}</Stamp>
                  <Totals kpi={kpi} />
                  <WhoWasServed tiers={ownTiers} />
                  <WorstServed route={{ condition, policy }} />
                  <Backorders route={{ condition, policy }} />
                  <OtherPolicies kpis={kpiRows} policy={policy} />
                  <Reconciliation route={{ condition, policy }} />
                </>
              );
            }}
          </Show>
        )}
      </Show>
    </section>
  );
}

type Chosen = Pick<Route, "condition" | "policy">;

function Totals({ kpi }: { kpi: KpiRow }) {
  const entries: [string, string][] = [
    ["Ordered", cartons(kpi.orderedCartons)],
    ["Shipped", `${cartons(kpi.shippedCartons)}, ${percent(kpi.fillRate)}`],
    ["On time, in full", `${number(kpi.otifOrders)} of ${number(kpi.orders)} orders, ${percent(kpi.otif)}`],
    ["Still waiting for stock", cartons(kpi.waitingForStock)],
    ["Still waiting for picking", cartons(kpi.waitingForPicking)],
    ["Invoiced", rupiah(kpi.revenue)],
    ["Gross margin", rupiah(kpi.grossMargin)],
    ["Walked in the aisles", `${kilometres(kpi.optimisedDistance)}, ${percent(kpi.distanceSaved)} less than in list order`],
  ];
  return (
    <div className="totals">
      <dl>
        {entries.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <Hand>{value}</Hand>
            </dd>
          </div>
        ))}
      </dl>
      <ViewSql sql={REPORTS.kpiByPolicy.sql} about="the week's totals" />
    </div>
  );
}

function WhoWasServed({ tiers }: { tiers: TierRow[] }) {
  return (
    <div className="served">
      <h3>Who was served</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Customers</th>
            <th scope="col">Arrived, of what they ordered</th>
            <th scope="col">Reserved cartons sat in the racks for</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((t) => (
            <tr key={t.tier}>
              <th scope="row">{t.tier}</th>
              <td>
                <CartonRow share={t.fillRate} /> <Hand>{percent(t.fillRate)}</Hand>
              </td>
              <td>
                <Hand>{nights(t.averagePickingDelay)}</Hand>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Nights are an average. A carton that was never picked counts until the last night.</p>
      <ViewSql sql={REPORTS.serviceByTier.sql} about="who was served" />
    </div>
  );
}

function WorstServed({ route: { condition, policy } }: { route: Chosen }) {
  return (
    <div className="worst">
      <h3>Served worst</h3>
      <Show loaded={useReport(condition, "worstServed")} what="the shops">
        {(rows) => {
          const short = rows.filter((r) => r.policy === policy && r.fillRate < 1);
          if (short.length === 0) return <p>Nobody. Every shop got everything it ordered.</p>;
          return (
            <ol>
              {short.map((r) => (
                <li key={r.customerId}>
                  {r.customerName}{" "}
                  <Hand>
                    {number(r.shippedCartons)} of {cartons(r.orderedCartons)}
                  </Hand>
                </li>
              ))}
            </ol>
          );
        }}
      </Show>
      <ViewSql sql={REPORTS.worstServed.sql} about="the worst-served shops" />
    </div>
  );
}

function Backorders({ route: { condition, policy } }: { route: Chosen }) {
  return (
    <div className="backorders">
      <h3>Still waiting at the end of each day</h3>
      <Show loaded={useReport(condition, "dailyBackorder")} what="the backorders">
        {(rows) => <BackorderChart rows={rows.filter((r) => r.policy === policy)} />}
      </Show>
      <ViewSql sql={REPORTS.dailyBackorder.sql} about="the daily backorders" />
    </div>
  );
}

const CHART = { width: 600, height: 230, base: 196, top: 30 };

function BackorderChart({ rows }: { rows: DailyBackorderRow[] }) {
  const highest = Math.max(1, ...rows.map((r) => r.backorderCartons));
  const slot = CHART.width / rows.length;
  const height = (value: number) => (value / highest) * (CHART.base - CHART.top);
  const summary = rows.map(
    (r) => `Day ${r.day}: ${number(r.waitingForStock)} waiting for stock, ${number(r.waitingForPicking)} waiting for picking.`,
  );
  if (rows.every((r) => r.backorderCartons === 0)) return <p>Nobody waited. Every carton left on the day it was ordered.</p>;
  return (
    <figure>
      <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-label={`Cartons still waiting. ${summary.join(" ")}`}>
        <defs>
          <pattern id="slats" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0h7v7H0z" fill="#F9C9CB" />
            <path d="M0 0v7" stroke="#8A2C40" strokeWidth="2.4" />
          </pattern>
        </defs>
        {rows.map((r, i) => {
          const picking = height(r.waitingForPicking);
          const stock = height(r.waitingForStock);
          return (
            <g key={r.day} transform={`translate(${i * slot + slot * 0.16} 0)`}>
              <path d={`M0 ${CHART.base}h${slot * 0.68}v${-picking}h${-slot * 0.68}z`} className="carton-full" />
              <path d={`M0 ${CHART.base - picking}h${slot * 0.68}v${-stock}h${-slot * 0.68}z`} fill="url(#slats)" className="waiting-stock" />
              <text x={slot * 0.34} y={CHART.base - picking - stock - 8} textAnchor="middle" className="hand">
                {number(r.backorderCartons)}
              </text>
              <text x={slot * 0.34} y={CHART.base + 22} textAnchor="middle">
                Day {r.day}
              </text>
            </g>
          );
        })}
        <path d={`M0 ${CHART.base}H${CHART.width}`} className="axis" />
      </svg>
      <figcaption>
        <span className="key-stock">Striped: no stock yet</span>
        <span className="key-picking">Cardboard: reserved, waiting for a picker</span>
        <span>In cartons</span>
      </figcaption>
    </figure>
  );
}

const COMPARED: [name: string, value: (k: KpiRow) => string][] = [
  ["Shipped", (k) => cartons(k.shippedCartons)],
  ["On time, in full", (k) => `${number(k.otifOrders)} orders`],
  ["Gross margin", (k) => rupiah(k.grossMargin)],
  ["Worst-served shop got", (k) => percent(k.worstCustomerFillRate)],
];

/** On a phone every policy becomes its own block. The roles keep it a table for screen readers there too. */
function OtherPolicies({ kpis, policy }: { kpis: KpiRow[]; policy: string }) {
  return (
    <div className="others">
      <h3>The same week, all four ways</h3>
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              Serve first
            </th>
            {COMPARED.map(([name]) => (
              <th key={name} scope="col" role="columnheader">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {kpis.map((k) => (
            <tr key={k.policy} role="row" aria-current={k.policy === policy ? "true" : undefined}>
              <th scope="row" role="rowheader">
                {k.policyName}
              </th>
              {COMPARED.map(([name, value]) => (
                <td key={name} role="cell" data-name={name}>
                  <Hand>{value(k)}</Hand>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ViewSql sql={REPORTS.kpiByPolicy.sql} about="the four policies" />
    </div>
  );
}

function Reconciliation({ route: { condition, policy } }: { route: Chosen }) {
  return (
    <div className="reconciled">
      <h3>Do the papers agree?</h3>
      <Show loaded={useReport(condition, "reconciliation")} what="the papers">
        {(rows) => {
          const r = rows.find((row) => row.policy === policy)!;
          return (
            <p>
              Picked <Hand>{number(r.pickedCartons)}</Hand>, shipped <Hand>{number(r.shippedCartons)}</Hand>, invoiced{" "}
              <Hand>{cartons(r.invoicedCartons)}</Hand>. {number(r.deliveryLines)} delivery lines were priced again from the price
              list. {r.differences === 0 ? "None of them differs from its invoice." : `${number(r.differences)} do not match.`}
            </p>
          );
        }}
      </Show>
      <ViewSql sql={REPORTS.reconciliation.sql} about="the reconciliation" />
    </div>
  );
}
