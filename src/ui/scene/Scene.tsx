import { memo } from "react";
import { binPoint } from "../../engine/routing";
import { cartons, number } from "../format";
import type { Frame } from "../timeline";
import { parseBin, walkPath } from "../walkPath";
import { AISLES_BACK_TO_FRONT, Box, Floor, Rack, Walls, firstEmptyBin } from "./Building";
import { CARTONS, COBALT, INK } from "./colours";
import { RACK, floorPosition, iso, onLeftWall, onRightWall, polygon, rackA, translate } from "./iso";
import { Person } from "./People";
import { poseOf, type Pose, type ShopPose } from "./pose";
import { Truck } from "./Truck";

const SHOPKEEPERS = [
  { clothes: "#FFF6E8", headwear: "peci" },
  { clothes: "#F3C969", headwear: "headscarf" },
  { clothes: "#E58A4E", headwear: "hair" },
] as const;

export function Scene({ frame, description }: { frame: Frame; description: string }) {
  const pose = poseOf(frame);
  const { plan, stock } = frame;
  const catIn = firstEmptyBin(stock);
  return (
    <svg className="scene" viewBox="-256 -132 540 462" role="img" aria-label={description}>
      <Floor />
      <Walls />
      <Window timeOfDay={pose.timeOfDay} />
      <Calendar day={plan.day} tornPage={pose.tornPage} />
      <Chalkboard frame={frame} />
      {frame.step === "pick" && plan.tour && <RouteOnFloor stops={plan.tour.optimisedStops} />}
      <PickerIn slot="back" pose={pose} />
      {AISLES_BACK_TO_FRONT.map((aisle) => (
        <g key={aisle}>
          <Rack aisle={aisle} stock={stock} catIn={catIn} />
          <PickerIn slot={aisle} pose={pose} />
        </g>
      ))}
      <Box a={11.6} b={2.4} size={[1.3, 5, 1.2]} faces={COBALT} />
      <Box a={11.9} b={3.2} z={1.2} size={[0.7, 0.8, 0.5]} faces={{ top: "#F8DB91", left: "#F3C969", right: "#D9AB45" }} />
      <Pallet cartons={pose.onPallet} />
      <PickerIn slot="front" pose={pose} />
      {pose.shops.map((shop, i) => (
        <Shopkeeper key={shop.shop.customerId} pose={shop} look={i} />
      ))}
      {pose.flying.map(({ a, b, z }, i) => (
        <Box key={i} a={a} b={b} z={z} size={[0.8, 0.8, 0.7]} faces={CARTONS[i % 3]!} />
      ))}
      {pose.supplierTruck !== null && <Truck along={pose.supplierTruck} supplier />}
      {pose.deliveryTruck !== null && <Truck along={pose.deliveryTruck} />}
      <Lamp />
    </svg>
  );
}

/** The picker is drawn between the racks, so the racks in front hide the right parts. */
function slotOf({ a, b }: { a: number; b: number }): "back" | "front" | number {
  if (b < RACK.firstBay) return "back";
  if (b > RACK.firstBay + 10 * RACK.bay) return "front";
  return AISLES_BACK_TO_FRONT.find((aisle) => a < rackA(aisle) + 2.5) ?? "front";
}

function PickerIn({ slot, pose: { picker } }: { slot: "back" | "front" | number; pose: Pose }) {
  if (slotOf(picker) !== slot) return null;
  return (
    <g transform={`${translate(picker.a, picker.b, picker.hop)} scale(${picker.facing} 1)`}>
      <Person clothes={COBALT.left} headwear="cap" holding={picker.carrying} stride={picker.stride} />
    </g>
  );
}

function RouteOnFloor({ stops }: { stops: string[] }) {
  const { points } = walkPath(stops.map((code) => binPoint(parseBin(code))));
  return (
    <polyline
      points={points.map((p) => floorPosition(p)).map(({ a, b }) => iso(a, b)).join(" ")}
      fill="none"
      stroke={COBALT.left}
      strokeWidth="2.4"
      strokeDasharray="1 6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Pallet({ cartons: count }: { cartons: number }) {
  const spots = [
    { a: 11.4, b: 9.8, z: 0.22 },
    { a: 12.4, b: 9.8, z: 0.22 },
    { a: 11.4, b: 10.8, z: 0.22 },
    { a: 12, b: 10.3, z: 0.94 },
  ];
  return (
    <g>
      <Box a={11.2} b={9.6} size={[2.2, 2.2, 0.2]} faces={CARTONS[3]!} />
      {spots.slice(0, count).map((spot, i) => (
        <Box key={i} {...spot} size={[0.9, 0.9, 0.7]} faces={CARTONS[i % 3]!} />
      ))}
    </g>
  );
}

function Shopkeeper({ pose: { shop, a, b, hop, opacity, mood }, look }: { pose: ShopPose; look: number }) {
  const says = number(mood ? shop.sent : shop.owedBefore);
  const outOf = mood && `of ${number(shop.owedBefore)}`;
  const width = Math.max(22 + says.length * 8.6, outOf ? 14 + outOf.length * 6.6 : 0);
  const height = outOf ? 40 : 25;
  return (
    <g transform={translate(a, b)} opacity={opacity}>
      <g transform={`translate(0 ${(-hop * 21).toFixed(2)}) scale(1.12)`}>
        <Person {...SHOPKEEPERS[look % SHOPKEEPERS.length]!} mood={mood} holding={mood === "full" ? 2 : mood === "part" ? 1 : 0} />
      </g>
      <g transform="translate(0 -62)">
        <path
          d={`M${-width / 2} ${-height}h${width}v${height}h${-(width / 2 - 5)}l-5 6l-5 -6h${-(width / 2 - 5)}z`}
          fill="#FFFDF6"
          stroke={INK}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <text y={18.5 - height} textAnchor="middle" className="scene-hand">
          {says}
        </text>
        {outOf && (
          <text y="-6" textAnchor="middle" className="scene-out-of">
            {outOf}
          </text>
        )}
      </g>
      <text y="19" textAnchor="middle" className="scene-label">
        {shop.tier}
      </text>
    </g>
  );
}

const MORNING = [221, 239, 252];
const EVENING = [247, 196, 150];

function Window({ timeOfDay }: { timeOfDay: number }) {
  // The light only turns in the second half of the day.
  const t = Math.max(0, timeOfDay * 2 - 1);
  const sky = `rgb(${MORNING.map((from, i) => Math.round(from + (EVENING[i]! - from) * t)).join(" ")})`;
  return (
    <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
      <polygon points={polygon([0, 6.8, 2.4], [0, 3.4, 2.4], [0, 3.4, 4.7], [0, 6.8, 4.7])} fill={sky} />
      <g transform={onLeftWall(6.8, 4.7)}>
        <circle cx={14 + timeOfDay * 40} cy={16 + timeOfDay * 16} r="6" fill="#FFF3C4" strokeWidth="1.2" />
      </g>
      <path d={`M${iso(0, 5.1, 2.4)}L${iso(0, 5.1, 4.7)}M${iso(0, 6.8, 3.5)}L${iso(0, 3.4, 3.5)}`} />
      <polygon points={polygon([0, 7, 2.4], [0, 3.2, 2.4], [0.35, 3.2, 2.4], [0.35, 7, 2.4])} fill="#F7F3EA" />
    </g>
  );
}

function Calendar({ day, tornPage }: { day: number; tornPage: number | null }) {
  return (
    <g transform={onRightWall(1.1, 4.7)} stroke={INK} strokeWidth="1.4">
      <path d="M2 3h36v46H2z" fill="#EFE7D6" />
      <CalendarPage day={day} />
      {tornPage !== null && (
        <g
          transform={`translate(${tornPage * 14} ${tornPage ** 2 * 96}) rotate(${tornPage * 38} 18 0)`}
          opacity={Math.min(1, 4 * (1 - tornPage))}
        >
          <CalendarPage day={day - 1} />
        </g>
      )}
      <path d="M9 -3v6M27 -3v6" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function CalendarPage({ day }: { day: number }) {
  return (
    <>
      <path d="M0 0h36v46H0z" fill="#FFFDF6" />
      <path d="M0 0h36v13H0z" fill="#B65B6B" />
      <text x="18" y="10.6" textAnchor="middle" className="scene-calendar-head">
        DAY
      </text>
      <text x="18" y="40" textAnchor="middle" className="scene-calendar-day">
        {day}
      </text>
    </>
  );
}

function Chalkboard({ frame: { stock, plan, pickedToday, step, progress } }: { frame: Frame }) {
  const onRacks = Object.values(stock).reduce((sum, quantity) => sum + quantity, 0);
  const isClosing = step === "note" && progress > 0.4;
  return (
    <g transform={onRightWall(4.3, 4.8)}>
      <path d="M0 0h168v54H0z" fill="#4A3B42" stroke="#B9824B" strokeWidth="5" />
      <path d="M0 0h168v54H0z" fill="none" stroke={INK} strokeWidth="1.2" />
      <text x="10" y="23" className="scene-chalk">
        On racks {number(onRacks)}
      </text>
      <text x="10" y="44" className="scene-chalk">
        {isClosing ? `Still owed ${number(plan.owedAfter)}` : `Picked today ${number(pickedToday)}`}
      </text>
    </g>
  );
}

/** Hangs in the gap between the calendar and the chalkboard, so its cord crosses neither. */
const Lamp = memo(function Lamp() {
  return (
    <g stroke={INK} strokeWidth="1.6" transform="translate(63 45) scale(.85)">
      <path d="M0 -200V0" />
      <path d="M-10 12a10 7 0 0 0 20 0z" fill="#FFF3C4" />
      <path d="M-24 12Q0 -22 24 12Z" fill={COBALT.left} />
    </g>
  );
});

/** Says in words what the picture shows, for screen readers and for the line under the scene. */
export const describeFrame = (frame: Frame) => `Day ${frame.plan.day}. ${whatHappens(frame)}`;

export function whatHappens({ plan, step }: Frame): string {
  switch (step) {
    case "receive":
      return `The supplier brings ${cartons(plan.received)}.`;
    case "orders":
      return plan.orders > 0
        ? `${plan.orders} orders come in, for ${cartons(plan.ordered)}.`
        : plan.owedAfter + plan.shipped > 0
          ? `No new orders. The queue is still waiting.`
          : `No new orders, and nobody is waiting.`;
    case "pick":
      return `The pickers take ${cartons(plan.picked)} off the racks.`;
    case "load":
      return `${cartons(plan.shipped)} go onto the truck, for ${plan.shippedOrders} orders.`;
    case "note":
      return plan.owedAfter > 0
        ? `${cartons(plan.shipped)} sent. ${cartons(plan.owedAfter)} still owed.`
        : `${cartons(plan.shipped)} sent. Nobody is waiting.`;
  }
}

