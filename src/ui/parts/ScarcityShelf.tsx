import type { OverviewData } from "../../reporting/overview";
import { number } from "../format";

const EACH = 1000;
const SIZE = 30;
const PITCH = 33;

/** The week's demand as a row of cartons. The three parts are the same for all four policies, only the owners change. */
export function ScarcityShelf({ data }: { data: OverviewData }) {
  const { shippedCartons, waitingForPicking, waitingForStock } = data.kpis[0]!;
  const parts = [
    { kind: "leaves", cartons: shippedCartons, text: "leave the warehouse, whoever gets them" },
    { kind: "stuck", cartons: waitingForPicking, text: "stay behind, no picker left" },
    { kind: "missing", cartons: waitingForStock, text: "have no stock" },
  ];
  const count = Math.ceil(data.orderedCartons / EACH);
  const width = count * PITCH;
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.cartons, 0));
  return (
    <div className="scarcity">
      <ul style={{ gridTemplateColumns: parts.map((p) => `${p.cartons}fr`).join(" ") }}>
        {parts.map((p) => (
          <li key={p.kind}>
            <svg viewBox="-1 -1 16 16" aria-hidden="true">
              <path d="M0 0h14v14H0z" className={`shelf-${p.kind}`} />
            </svg>
            <span>
              <b>{number(p.cartons)}</b> {p.text}
            </span>
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${width} ${SIZE + 1}`} aria-hidden="true">
        {parts.map((p, i) =>
          Array.from({ length: count }, (_, n) => {
            // The part of carton n that belongs to this group.
            const from = Math.max(n * EACH, starts[i]!);
            const to = Math.min((n + 1) * EACH, starts[i]! + p.cartons);
            if (to <= from) return null;
            const x = n * PITCH + ((from - n * EACH) / EACH) * SIZE + 1;
            const right = x + ((to - from) / EACH) * SIZE;
            return (
              <path key={`${i}-${n}`} d={`M${x.toFixed(2)} 1H${right.toFixed(2)}v${SIZE}H${x.toFixed(2)}z`} className={`shelf-${p.kind}`} />
            );
          }),
        )}
      </svg>
      <p className="sr-only">Each carton in the drawing stands for {number(EACH)}.</p>
    </div>
  );
}
