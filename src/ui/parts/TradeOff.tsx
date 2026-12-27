import type { Policy } from "../../engine/types";
import type { KpiRow } from "../../reporting/reports";
import { number, rupiah } from "../format";

const HEIGHT = 372;

/** Rounds outwards to whole steps, so every carton sits inside the plot. */
function axis(values: number[], step: number) {
  const from = Math.floor(Math.min(...values) / step) * step;
  const to = Math.ceil(Math.max(...values) / step) * step;
  return { from, to, ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step) };
}

/** Its neighbour on the right is close, so this label goes on the other side of its point. */
const LABEL_LEFT: Policy = "proportional";
const LINE = 19;

/** Drawn twice, because a wide chart shrunk to a phone is too small to read. The stylesheet shows the one that fits. */
export function TradeOff({ kpis }: { kpis: KpiRow[] }) {
  return (
    <figure className="graph-paper">
      <Chart kpis={kpis} width={610} step={50} className="chart-wide" />
      <Chart kpis={kpis} width={340} step={100} className="chart-narrow" />
      <figcaption>The margin scale does not start at zero.</figcaption>
    </figure>
  );
}

function Chart({ kpis, width, step, className }: { kpis: KpiRow[]; width: number; step: number; className: string }) {
  const narrow = width < 400;
  const half = narrow ? 6 : 8;
  const PLOT = { left: 48, right: width - 18, top: 44, bottom: 318 };
  const across = axis([0, kpis[0]!.orders], step);
  const up = axis(kpis.map((k) => k.grossMargin), 20_000_000);
  const x = (value: number) => PLOT.left + ((value - across.from) / (across.to - across.from)) * (PLOT.right - PLOT.left);
  const y = (value: number) => PLOT.bottom - ((value - up.from) / (up.to - up.from)) * (PLOT.bottom - PLOT.top);
  const summary = kpis.map((k) => `${k.policyName}: ${number(k.otifOrders)} orders on time in full, ${rupiah(k.grossMargin)} gross margin.`);
  return (
      <svg className={className} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={`Gross margin against orders on time in full. ${summary.join(" ")}`}>
        <g className="grid">
          {across.ticks.map((t) => (
            <path key={t} d={`M${x(t)} ${PLOT.top}V${PLOT.bottom}`} />
          ))}
          {up.ticks.map((t) => (
            <path key={t} d={`M${PLOT.left} ${y(t)}H${PLOT.right}`} />
          ))}
        </g>
        <path className="axis" d={`M${PLOT.left} ${PLOT.top}V${PLOT.bottom}H${PLOT.right}`} />
        {across.ticks.map((t) => (
          <text key={t} x={x(t)} y={PLOT.bottom + 20} textAnchor="middle">
            {t}
          </text>
        ))}
        {up.ticks.map((t) => (
          <text key={t} x={PLOT.left - 8} y={y(t) + 5} textAnchor="end">
            {t / 1_000_000}
          </text>
        ))}
        <text x={PLOT.right} y={PLOT.bottom + 44} textAnchor="end" className="axis-name">
          Orders on time, in full (of {number(kpis[0]!.orders)})
        </text>
        <text x={0} y={PLOT.top - 24} className="axis-name">
          Gross margin, Rp million
        </text>
        {kpis.map((k) => {
          const left = k.policy === LABEL_LEFT;
          // On a phone a long name breaks after its comma, so it stays inside the chart.
          const lines = narrow ? k.policyName.split(/(?<=,) /) : [k.policyName];
          return (
            <g key={k.policy} transform={`translate(${x(k.otifOrders)} ${y(k.grossMargin)})`} className="point">
              <path d={`M${-half} ${-half}h${2 * half}v${2 * half}h${-2 * half}z`} className="carton-full" />
              <path d={`M0 ${-half}v${half - 1}`} className="carton-tape" />
              <text textAnchor={left ? "end" : "start"} className="point-name">
                {lines.map((line, i) => (
                  <tspan key={line} x={(left ? -1 : 1) * (half + 6)} y={6 + (i - (lines.length - 1) / 2) * LINE}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
  );
}
