import { memo } from "react";
import { INK } from "./colours";
import { isoX, isoY, translate } from "./iso";
import shapes from "./truck.json";

type Shape = Record<string, string | undefined>;

/** The supplier's truck is the same drawing in other colours. */
const SUPPLIER_COLOURS: Record<string, string> = {
  "#F9C9CB": "#DDEFFC",
  "#E08D98": "#9DBBDB",
  "#2348C7": "#5B7DB0",
  "#EADFE0": "#C4D9EE",
};

/** The drawing has its own origin. This puts its parking place at the loading dock. */
const TO_DOCK = `translate(${(isoX(-0.8, 1.5) - 318.4).toFixed(1)} ${(isoY(-0.8, 1.5) - 62).toFixed(1)})`;

/** The road is longer than the picture. Trucks fade before they reach its edge, instead of being cut off. */
const IN_SIGHT = 10;

export function Truck({ along, supplier = false }: { along: number; supplier?: boolean }) {
  return (
    <g transform={translate(0, along)} opacity={Math.min(1, Math.max(0, (IN_SIGHT - Math.abs(along)) / 4))}>
      <g transform={TO_DOCK}>
        <TruckBody supplier={supplier} />
        {along !== 0 && (
          <path
            d="M620 228l29 -17M620 245l42 -24M620 262l25 -15"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  );
}

const TruckBody = memo(function TruckBody({ supplier }: { supplier: boolean }) {
  return (shapes as Shape[]).map((shape, i) => {
    const colour = (value: string | undefined) => (supplier && value ? (SUPPLIER_COLOURS[value] ?? value) : value);
    const common = {
      fill: colour(shape.fill) ?? "none",
      fillOpacity: shape["fill-opacity"],
      stroke: colour(shape.stroke),
      strokeWidth: shape["stroke-width"],
      strokeLinejoin: "round" as const,
      strokeLinecap: "round" as const,
    };
    if (shape.tag === "polygon") return <polygon key={i} points={shape.points} {...common} />;
    if (shape.tag === "path") return <path key={i} d={shape.d} {...common} />;
    return (
      <ellipse key={i} cx={shape.cx} cy={shape.cy} rx={shape.rx ?? shape.r} ry={shape.ry ?? shape.r} {...common} stroke={INK} />
    );
  });
});
