import { binPoint } from "../../engine/routing";
import { moodOf, type Frame, type Mood, type ShopDay, type StepKind } from "../timeline";
import { parseBin, pointAlong, walkPath } from "../walkPath";
import { floorPosition } from "./iso";

/** Where everything stands at one moment. Pure, so a still picture and an animation frame are the same thing. */
export interface Pose {
  /** 0 in the morning, 1 in the evening. */
  timeOfDay: number;
  supplierTruck: number | null;
  deliveryTruck: number | null;
  picker: { a: number; b: number; hop: number; carrying: number; stride: number; facing: 1 | -1 };
  /** Yesterday's calendar page on its way to the floor, from 0 to 1. */
  tornPage: number | null;
  shops: ShopPose[];
  /** Cartons moving through the air between truck, floor and pallet. */
  flying: { a: number; b: number; z: number }[];
  /** Cartons on the packing pallet, drawn as a stack. */
  onPallet: number;
}

export interface ShopPose {
  shop: ShopDay;
  a: number;
  b: number;
  hop: number;
  opacity: number;
  /** Null until today's delivery is known. */
  mood: Mood | null;
}

const PALLET = { a: 11.9, b: 10.6 };
/** On the side that faces the dock, so the truck hides cartons that are inside. */
const TRUCK_DOOR = { a: 15.2, b: 6.4 };
const PALLET_STACK = 4;
const PAGE_FALL_MS = 900;
const STEPS_PER_METRE = 0.35;
const ROAD_IN = -15;
const ROAD_OUT = 17;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Share of the way from `from` to `to`, held at both ends. */
const between = (from: number, to: number, value: number) => clamp((value - from) / (to - from));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const hopping = (t: number, hops: number) => Math.abs(Math.sin(t * Math.PI * hops));

const SHOP_SPOTS = [
  { a: 1.7, b: 11.1 },
  { a: 5.1, b: 11.2 },
  { a: 8.6, b: 11.3 },
];

export function poseOf({ plan, step, progress }: Frame): Pose {
  const current = plan.steps.find((s) => s.kind === step)!;
  const dayStart = plan.steps[0]!.start;
  const dayEnd = plan.steps.at(-1)!.end;
  const now = mix(current.start, current.end, progress);

  return {
    timeOfDay: (now - dayStart) / (dayEnd - dayStart),
    supplierTruck: step === "receive" ? truckVisit(progress) : null,
    deliveryTruck: deliveryTruck(step, progress, plan.shipped > 0),
    picker: picker(plan.tour?.optimisedStops ?? [], step, progress),
    shops: plan.shops.flatMap((shop, i) => shopPose(shop, i, step, progress)),
    tornPage: plan.day > 1 && now - dayStart < PAGE_FALL_MS ? (now - dayStart) / PAGE_FALL_MS : null,
    flying: flying(step, progress),
    onPallet:
      step === "pick"
        ? Math.floor(progress * PALLET_STACK)
        : step === "load"
          ? Math.ceil((1 - between(0.05, 0.8, progress)) * PALLET_STACK)
          : 0,
  };
}

function truckVisit(progress: number): number {
  if (progress < 0.7) return mix(ROAD_IN, 0, ease(between(0, 0.3, progress)));
  return mix(0, ROAD_OUT, between(0.75, 1, progress) ** 2);
}

function deliveryTruck(step: StepKind, progress: number, leaves: boolean): number | null {
  if (step === "receive") return null;
  if (step === "orders") return mix(ROAD_IN, 0, ease(between(0, 0.5, progress)));
  if (step !== "note" || !leaves) return 0;
  const gone = between(0.4, 0.95, progress);
  return gone === 1 ? null : mix(0, ROAD_OUT, gone ** 2);
}

function picker(stops: string[], step: StepKind, progress: number): Pose["picker"] {
  const walk = walkPath(stops.map((code) => binPoint(parseBin(code))));
  const walking = step === "pick" && stops.length > 0;
  const metres = walking ? walk.length * progress : 0;
  const here = floorPosition(pointAlong(walk, metres));
  const ahead = floorPosition(pointAlong(walk, Math.min(walk.length, metres + 0.5)));
  const stride = walking ? Math.sin(metres * STEPS_PER_METRE * 2 * Math.PI) : 0;
  return {
    ...here,
    hop: Math.abs(stride) * 0.1,
    carrying: walking ? walk.stopAt.filter((at) => at <= metres).length : 0,
    stride,
    // Screen left is towards lower a and higher b.
    facing: ahead.a - here.a < ahead.b - here.b ? -1 : 1,
  };
}

function shopPose(shop: ShopDay, index: number, step: StepKind, progress: number): ShopPose[] {
  if (shop.owedBefore === 0 || step === "receive") return [];
  const spot = SHOP_SPOTS[index]!;
  const arrived = step === "orders" ? ease(between(0.15 * index, 0.15 * index + 0.55, progress)) : 1;
  const mood = step === "note" && progress > 0.25 ? moodOf(shop) : null;
  const reaction = step === "note" ? between(0.25, 0.7, progress) : 0;
  return [
    {
      shop,
      a: spot.a + (mood === "none" ? Math.sin(reaction * Math.PI * 4) * 0.08 : 0),
      b: mix(spot.b + 1.6, spot.b, arrived),
      hop: (arrived < 1 ? hopping(arrived, 3) * 0.12 : 0) + (mood === "full" ? hopping(reaction, 2) * 0.4 : 0),
      opacity: clamp(arrived * 3),
      mood,
    },
  ];
}

/** Four cartons hop one after another: off the supplier truck, or onto the delivery truck. */
function flying(step: StepKind, progress: number): Pose["flying"] {
  if (step !== "receive" && step !== "load") return [];
  const [first, last] = step === "receive" ? [0.32, 0.72] : [0.05, 0.95];
  const [from, to] = step === "receive" ? [TRUCK_DOOR, { a: 9.8, b: 9.6 }] : [PALLET, TRUCK_DOOR];
  const gap = (last - first) / (PALLET_STACK + 1);
  return Array.from({ length: PALLET_STACK }, (_, i) => between(first + i * gap, first + (i + 2) * gap, progress))
    .filter((t) => t > 0 && t < 1)
    .map((t) => ({ a: mix(from.a, to.a, t), b: mix(from.b, to.b, t), z: 0.4 + Math.sin(t * Math.PI) * 1.3 }));
}
