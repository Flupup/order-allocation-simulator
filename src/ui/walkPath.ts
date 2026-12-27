import { AISLE_LENGTH_M, DEPOT, type Point } from "../engine/routing";

/** The corners a picker turns between two points: straight up the aisle, or round the shorter end. */
function legCorners(from: Point, to: Point): Point[] {
  if (from.x === to.x) return [to];
  const viaFront = from.y + to.y;
  const viaBack = 2 * AISLE_LENGTH_M - viaFront;
  const y = viaFront <= viaBack ? 0 : AISLE_LENGTH_M;
  return [{ x: from.x, y }, { x: to.x, y }, to];
}

export interface Walk {
  points: Point[];
  /** Metres walked when reaching each point. */
  at: number[];
  /** Metres walked when reaching each stop, in visiting order. */
  stopAt: number[];
  length: number;
}

/** The round trip from the depot through the stops, as the line a picker actually walks. */
export function walkPath(stops: Point[]): Walk {
  const points: Point[] = [DEPOT];
  const at = [0];
  const stopAt: number[] = [];
  for (const stop of [...stops, DEPOT]) {
    for (const corner of legCorners(points.at(-1)!, stop)) {
      const last = points.at(-1)!;
      at.push(at.at(-1)! + Math.abs(corner.x - last.x) + Math.abs(corner.y - last.y));
      points.push(corner);
    }
    stopAt.push(at.at(-1)!);
  }
  stopAt.pop();
  return { points, at, stopAt, length: at.at(-1)! };
}

export function pointAlong({ points, at }: Walk, metres: number): Point {
  const next = at.findIndex((reached) => reached >= metres);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1]!;
  const from = points[next - 1]!;
  const to = points[next]!;
  const share = (metres - at[next - 1]!) / (at[next]! - at[next - 1]! || 1);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

/** Bin codes are the only thing a tour stores about its stops. */
export function parseBin(code: string): { aisle: number; bay: number } {
  const [aisle, bay] = code.slice(1).split("-").map(Number);
  return { aisle: aisle!, bay: bay! };
}
