import { Suspense, lazy, type ReactNode } from "react";
import { POLICIES, type Policy } from "../../engine/types";
import type { OverviewData } from "../../reporting/overview";
import { REPORTS, type KpiRow, type TierRow } from "../../reporting/reports";
import { cartons, number, percent, rupiahMillions } from "../format";
import data from "../overview.generated.json";
import { CartonRow, Hand, Stamp, ViewSql } from "../parts/Paper";
import { ScarcityShelf } from "../parts/ScarcityShelf";
import { TradeOff } from "../parts/TradeOff";
import { hrefFor } from "../route";
import { Person } from "../scene/People";
import { POLICY_RULE, comparisonStamps, limitExplained, limitInShort, mainFinding, takeaway } from "../wording";

const overview = data as OverviewData;

/** The picture comes after the words. If it does not arrive, the page is complete without it. */
const Still = lazy<() => ReactNode>(() => import("../scene/Still").catch(() => ({ default: () => null })));

export default function Overview() {
  const { kpis, tiers, limits } = overview;
  const thisWeek = limits.find((l) => l.condition === "peak")!;
  const stamps = comparisonStamps(kpis, tiers);
  const costs = takeaway(kpis, tiers);
  const keyFirst = tiers.filter((t) => t.policy === "key");
  return (
    <main>
      <header className="question">
        <h1>
          Who gets the stock when there isn&rsquo;t enough?
        </h1>
        <div className="answer">
          <p>{mainFinding(kpis)}</p>
          <PlayTheWeek />
        </div>
        <div className="situation">
          <div className="snapshot">
            <Suspense>
              <Still />
            </Suspense>
          </div>
          <p>
            It is the week before Eid. {number(overview.orders)} orders ask for {cartons(overview.orderedCartons)}, and not all of
            them can leave. Here are four ways to choose who waits.
          </p>
        </div>
        <ScarcityShelf data={overview} />
      </header>

      <section className="pinboard" aria-labelledby="four-ways">
        <h2 id="four-ways" className="sr-only">
          The same peak week under four policies
        </h2>
        <div className="pinned">
          {POLICIES.map((policy) => (
            <PolicyNote
              key={policy}
              kpi={kpis.find((k) => k.policy === policy)!}
              tiers={tiers.filter((t) => t.policy === policy)}
              stamp={stamps[policy]}
            />
          ))}
        </div>
      </section>

      <section className="shopfloor" aria-label="What it means">
        <div className="takeaway">
          <p className="takeaway-lead">The choice is who goes without.</p>
          {costs.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
          <p>
            {limitExplained(thisWeek)} {limits.filter((l) => l !== thisWeek).map(limitInShort).join(" ")}
          </p>
          <p>
            <PlayTheWeek />
          </p>
        </div>
        <div className="crowd">
          <Says who="Key shop" clothes="#FFF6E8" headwear="peci">
            Put us first and we get {percent(keyFirst.find((t) => t.tier === "Key")!.fillRate)}.
          </Says>
          <Says who="Small shop" clothes="#E58A4E" headwear="hair" mood="none">
            Then we get {percent(keyFirst.find((t) => t.tier === "Small")!.fillRate)}.
          </Says>
          <Says who="Picker" clothes="#2348C7" headwear="cap" mood="part" holding={3}>
            I can pick {number(overview.capacityPerDay)} a day. Not one more.
          </Says>
        </div>
      </section>

      <section className="trade" aria-labelledby="trade-title">
        <div>
          <h2 id="trade-title">Punctual or profitable</h2>
          <p>
            Each carton on the chart is one policy. Further right, more orders arrive complete and on the day the customer asked
            for. Higher up, the week earns more.
          </p>
          <ViewSql sql={REPORTS.kpiByPolicy.sql} about="the four policies" named />
          <ViewSql sql={REPORTS.serviceByTier.sql} about="the customer tiers" named />
        </div>
        <TradeOff kpis={kpis} />
      </section>
    </main>
  );
}

const PlayTheWeek = () => (
  <a className="button" href={hrefFor("simulate")}>
    Play the week
  </a>
);

const TILT: Record<Policy, string> = { fcfs: "-1.6deg", key: "0.9deg", proportional: "-0.5deg", margin: "1.8deg" };

function PolicyNote({ kpi, tiers, stamp }: { kpi: KpiRow; tiers: TierRow[]; stamp: string | undefined }) {
  return (
    <article className="note" style={{ rotate: TILT[kpi.policy] }} data-policy={kpi.policy}>
      <h3>{kpi.policyName}</h3>
      <p>{POLICY_RULE[kpi.policy]}</p>
      <table>
        <caption>Arrived, out of what was ordered</caption>
        <tbody>
          {tiers.map((t) => (
            <tr key={t.tier}>
              <th scope="row">{t.tier}</th>
              <td>
                <CartonRow share={t.fillRate} />
              </td>
              <td>
                <Hand>{percent(t.fillRate)}</Hand>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl>
        <div>
          <dt>On time, in full</dt>
          <dd>
            <Hand>
              {number(kpi.otifOrders)} of {number(kpi.orders)} orders
            </Hand>
          </dd>
        </div>
        <div>
          <dt>Gross margin</dt>
          <dd>
            <Hand>{rupiahMillions(kpi.grossMargin)}</Hand>
          </dd>
        </div>
        <div>
          <dt>Worst-served shop got</dt>
          <dd>
            <Hand>{percent(kpi.worstCustomerFillRate)}</Hand>
          </dd>
        </div>
      </dl>
      {stamp && <Stamp>{stamp}</Stamp>}
    </article>
  );
}

function Says({ who, children, ...person }: { who: string; children: React.ReactNode } & Parameters<typeof Person>[0]) {
  return (
    <figure>
      <blockquote>{children}</blockquote>
      <svg viewBox="-24 -52 48 60" aria-hidden="true">
        <Person {...person} />
      </svg>
      <figcaption>{who}</figcaption>
    </figure>
  );
}
