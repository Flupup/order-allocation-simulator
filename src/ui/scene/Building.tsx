import { memo } from "react";
import { AISLES, BAYS, binCode } from "../../engine/routing";
import type { StockByBin } from "../timeline";
import { CARTONS, INK, type Faces } from "./colours";
import { Cat } from "./People";
import { FLOOR, RACK, bayB, iso, isoX, isoY, polygon, rackA, translate } from "./iso";

/** One drawn carton stands for this many real ones. */
export const CARTONS_PER_BOX = 250;
const BOXES_PER_SHELF = 3;

const OUTLINE = { stroke: INK, strokeWidth: 1.2, strokeLinejoin: "round" as const };

interface BoxProps {
  a: number;
  b: number;
  z?: number;
  size: [a: number, b: number, z: number];
  faces: Faces;
}

export function Box({ a, b, z = 0, size: [da, db, dz], faces }: BoxProps) {
  return (
    <g {...OUTLINE}>
      <polygon points={polygon([a, b + db, z], [a + da, b + db, z], [a + da, b + db, z + dz], [a, b + db, z + dz])} fill={faces.left} />
      <polygon points={polygon([a + da, b, z], [a + da, b + db, z], [a + da, b + db, z + dz], [a + da, b, z + dz])} fill={faces.right} />
      <polygon points={polygon([a, b, z + dz], [a + da, b, z + dz], [a + da, b + db, z + dz], [a, b + db, z + dz])} fill={faces.top} />
    </g>
  );
}

const SHELF: Faces = { top: "#F9CFC9", left: "#F0B5AE", right: "#E39D96" };

export const boxesFor = (cartons: number) => Math.min(2 * BOXES_PER_SHELF, Math.ceil(cartons / CARTONS_PER_BOX));

/** The six boxes a bin can show: three high on each shelf, the lower shelf filled first. */
const BinBoxes = memo(function BinBoxes({ aisle, bay, shelf, boxes }: { aisle: number; bay: number; shelf: 0 | 1; boxes: number }) {
  const count = Math.max(0, Math.min(BOXES_PER_SHELF, boxes - shelf * BOXES_PER_SHELF));
  const tone = CARTONS[(aisle * 5 + bay * 3) % 7 === 0 ? 3 : (aisle + bay) % 3]!;
  return Array.from({ length: count }, (_, i) => (
    <Box
      key={i}
      a={rackA(aisle) + 0.22}
      b={bayB(bay) + 0.08}
      z={RACK.shelves[shelf] + 0.12 + i * 0.35}
      size={[0.86, 0.62, 0.34]}
      faces={tone}
    />
  ));
});

/** The aisle signs hang at the back end of each rack, where no shopkeeper stands in front of them. */
const SIGN = 2.05;

const BAY_NUMBERS = Array.from({ length: BAYS }, (_, i) => BAYS - i);

interface RackProps {
  aisle: number;
  stock: StockByBin;
  catIn: string | null;
}

/** A rack is only drawn again when a carton appears or disappears, not on every frame. */
const looksTheSame = (before: RackProps, after: RackProps) =>
  before.catIn === after.catIn &&
  BAY_NUMBERS.every((bay) => {
    const code = binCode({ aisle: after.aisle, bay });
    return boxesFor(before.stock[code] ?? 0) === boxesFor(after.stock[code] ?? 0);
  });

export const Rack = memo(function Rack({ aisle, stock, catIn }: RackProps) {
  const a = rackA(aisle);
  const front = RACK.firstBay + BAYS * RACK.bay;
  return (
    <g>
      {([0, 1] as const).map((shelf) => (
        <g key={shelf}>
          <Box a={a} b={RACK.firstBay} z={RACK.shelves[shelf]} size={[RACK.depth, BAYS * RACK.bay, 0.12]} faces={SHELF} />
          {BAY_NUMBERS.map((bay) => {
            const code = binCode({ aisle, bay });
            return (
              <g key={bay}>
                <BinBoxes aisle={aisle} bay={bay} shelf={shelf} boxes={boxesFor(stock[code] ?? 0)} />
                {shelf === 1 && catIn === code && (
                  <g transform={translate(a + 0.75, bayB(bay) + 0.55, RACK.shelves[1] + 0.12)}>
                    <Cat />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      ))}
      <path
        d={[a, a + RACK.depth].map((x) => `M${iso(x, front)}L${iso(x, front, RACK.posts)}`).join("")}
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g transform={`translate(${isoX(a + 0.6, RACK.firstBay)} ${isoY(a + 0.6, RACK.firstBay, SIGN)})`}>
        <path d="M-10 -9l20 11.500v16l-20 -11.500z" fill="#FFFDF6" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <text y="10" className="scene-aisle" textAnchor="middle">
          {aisle}
        </text>
      </g>
    </g>
  );
}, looksTheSame);

export const AISLES_BACK_TO_FRONT = Array.from({ length: AISLES }, (_, i) => AISLES - i);

/** The bin the cat sleeps in: the first empty one, counted from the front of aisle 1. */
export function firstEmptyBin(stock: StockByBin): string | null {
  return (
    Object.entries(stock)
      .filter(([, cartons]) => cartons === 0)
      .map(([code]) => code)
      .sort()[0] ?? null
  );
}

export const Floor = memo(function Floor() {
  const { a, b } = FLOOR;
  const planks = Array.from({ length: 6 }, (_, i) => ((i + 1) * a) / 7);
  return (
    <g {...OUTLINE} strokeWidth="1.6">
      <polygon points={polygon([a + 1, -9], [a + 5.1, -9], [a + 5.1, 24], [a + 1, 24])} fill="#D3DAE6" />
      <path d={`M${iso(a + 3, -8.4)}L${iso(a + 3, 24)}`} stroke="#FFFFFF" strokeWidth="3" strokeDasharray="21 21" strokeLinecap="round" />
      <polygon points={polygon([0, b], [a, b], [a, b, -0.5], [0, b, -0.5])} fill="#C9C0B0" />
      <polygon points={polygon([a, 0], [a, b], [a, b, -0.5], [a, 0, -0.5])} fill="#B5AB9A" />
      <polygon points={polygon([0, 0], [a, 0], [a, b], [0, b])} fill="#F7F3EA" />
      <path d={planks.map((x) => `M${iso(x, 0)}L${iso(x, b)}`).join("")} stroke="#DCD5C6" strokeWidth="1" />
    </g>
  );
});

export const Walls = memo(function Walls() {
  const { a, b, wall } = FLOOR;
  const boards = [1.1, 2.2, 3.3, 4.4];
  return (
    <g {...OUTLINE} strokeWidth="1.6">
      <polygon points={polygon([0, 0], [a, 0], [a, 0, wall], [0, 0, wall])} fill="#FBE3A0" />
      <polygon points={polygon([0, 0], [0, b], [0, b, wall], [0, 0, wall])} fill="#F2D27F" />
      <path
        d={boards.map((z) => `M${iso(0, b, z)}L${iso(0, 0, z)}L${iso(a, 0, z)}`).join("")}
        fill="none"
        strokeOpacity=".22"
        strokeWidth="1"
      />
    </g>
  );
});
