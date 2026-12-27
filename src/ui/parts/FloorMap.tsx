import { AISLES, AISLE_LENGTH_M, AISLE_SPACING_M, BAYS, binCode, binPoint, type Point } from "../../engine/routing";
import { parseBin, walkPath } from "../walkPath";

/** Pixels per metre, and the space around the racks. */
const M = 20;
const MARGIN = { left: 40, top: 58 };
const WIDTH = MARGIN.left + (AISLES - 1) * AISLE_SPACING_M * M + 70;
const HEIGHT = MARGIN.top + AISLE_LENGTH_M * M + 46;

/** The front of the warehouse is at the bottom, as on the floor plan by the door. */
const px = (x: number) => MARGIN.left + x * M;
const py = (y: number) => MARGIN.top + (AISLE_LENGTH_M - y) * M;

/** Walking out and back in the same aisle would draw one line on top of the other, so each direction keeps to its side. */
const SIDE = 0.32;

function routeLine(points: Point[]): string {
  const legs = points.slice(1).map((to, i) => {
    const from = points[i]!;
    const vertical = from.x === to.x;
    const offset = vertical ? (to.y > from.y ? SIDE : -SIDE) : to.x > from.x ? -SIDE : SIDE;
    return { from, to, vertical, offset };
  });
  const moving = legs.filter(({ from, to }) => from.x !== to.x || from.y !== to.y);
  const shifted = (p: Point, leg: (typeof legs)[number]): Point =>
    leg.vertical ? { x: p.x + leg.offset, y: p.y } : { x: p.x, y: p.y + leg.offset };

  const line: Point[] = [];
  moving.forEach((leg, i) => {
    const before = moving[i - 1];
    if (before && before.vertical !== leg.vertical) {
      // A corner lies on both shifted lines.
      const vertical = leg.vertical ? leg : before;
      const horizontal = leg.vertical ? before : leg;
      line.push({ x: leg.from.x + vertical.offset, y: leg.from.y + horizontal.offset });
    } else {
      if (before) line.push(shifted(leg.from, before));
      line.push(shifted(leg.from, leg));
    }
  });
  const last = moving.at(-1);
  if (last) line.push(shifted(last.to, last));
  return line.map(({ x, y }) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(" ");
}

interface FloorMapProps {
  stops: string[];
  kind: "listed" | "shortest";
  label: string;
}

export function FloorMap({ stops, kind, label }: FloorMapProps) {
  const { points } = walkPath(stops.map((code) => binPoint(parseBin(code))));
  const position = new Map(stops.map((code, i) => [code, i + 1]));
  return (
    <svg className={`floor-map ${kind}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      <path d={`M3 3H${WIDTH - 3}V${HEIGHT - 3}H3z`} className="map-wall" />
      <path d={`M${px(-1.15)} ${py(0) - 14}h46v28h-46z`} className="door" />
      <text x={px(-1.15)} y={py(0) + 32}>
        Start and finish
      </text>
      {Array.from({ length: AISLES }, (_, i) => i + 1).map((aisle) => (
        <g key={aisle}>
          {Array.from({ length: BAYS }, (_, i) => i + 1).map((bay) => {
            const code = binCode({ aisle, bay });
            const { x, y } = binPoint({ aisle, bay });
            const isStop = position.has(code);
            return (
              <g key={bay} transform={`translate(${px(x + 0.95)} ${py(y + 0.92)})`}>
                <path d={`M0 0h${1.5 * M}v${1.84 * M}H0z`} className={isStop ? "bin bin-stop" : "bin"} />
                <text x={0.75 * M} y={1.2 * M} textAnchor="middle">
                  {bay}
                </text>
              </g>
            );
          })}
          <text x={px((aisle - 1) * AISLE_SPACING_M)} y={34} textAnchor="middle" className="aisle-name">
            Aisle {aisle}
          </text>
        </g>
      ))}
      <polyline points={routeLine(points)} className="route" />
      {stops.map((code, i) => {
        const { x, y } = binPoint(parseBin(code));
        return (
          <g key={code} transform={`translate(${px(x)} ${py(y)})`}>
            <circle r="12" className="stop" />
            <text y="5.5" textAnchor="middle" className="stop-number">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
