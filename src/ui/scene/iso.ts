import { AISLES, AISLE_SPACING_M, type Point } from "../../engine/routing";

/**
 * Isometric scene units. `a` runs to the lower right, `b` to the lower left, `z` up.
 * The back corner of the building is the origin.
 */
const UNIT = 21;
export const FLOOR = { a: 14.2, b: 13, wall: 5.4 };

export const RACK = { depth: 1.2, bay: 0.8, firstBay: 1.1, shelves: [0.22, 1.42] as const, posts: 2.75 };
const RACK_PITCH = 2.5;
const LANE = 1.85;

export const isoX = (a: number, b: number) => (a - b) * 0.866 * UNIT;
export const isoY = (a: number, b: number, z = 0) => (a + b) * 0.5 * UNIT - z * UNIT;
export const iso = (a: number, b: number, z = 0) => `${isoX(a, b).toFixed(1)},${isoY(a, b, z).toFixed(1)}`;
export const polygon = (...corners: [a: number, b: number, z?: number][]) => corners.map((c) => iso(...c)).join(" ");
export const translate = (a: number, b: number, z = 0) => `translate(${isoX(a, b).toFixed(2)} ${isoY(a, b, z).toFixed(2)})`;

/** Lays flat artwork on a wall. Units inside are pixels, with the origin at the given wall position. */
export const onRightWall = (a: number, z: number) => `matrix(.866 .5 0 1 ${isoX(a, 0).toFixed(1)} ${isoY(a, 0, z).toFixed(1)})`;
export const onLeftWall = (b: number, z: number) => `matrix(.866 -.5 0 1 ${isoX(0, b).toFixed(1)} ${isoY(0, b, z).toFixed(1)})`;

/** Aisle 1 is nearest to the loading dock, aisle 4 stands against the wall. Bay 1 is at the front. */
export const rackA = (aisle: number) => 0.5 + (AISLES - aisle) * RACK_PITCH;
export const bayB = (bay: number) => RACK.firstBay + (10 - bay) * RACK.bay;

/** Turns warehouse metres, as used by the routing engine, into a place on the scene floor. */
export function floorPosition({ x, y }: Point): { a: number; b: number } {
  const aisle = 1 + x / AISLE_SPACING_M;
  return { a: rackA(aisle) + LANE, b: RACK.firstBay + (10.5 - y / 2) * RACK.bay };
}
