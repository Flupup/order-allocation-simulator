import { number } from "../format";
import type { StillData } from "../still";
import data from "../still.generated.json";
import { Scene, describeFrame } from "./Scene";

const { frame, shops } = data as unknown as StillData;

/** One moment of the peak week, saved before the build, so that showing it needs no simulation. */
export default function Still() {
  return (
    <figure>
      <Scene frame={frame} description={describeFrame(frame)} />
      <figcaption>
        Day {frame.plan.day}. Showing {frame.plan.shops.length} of {number(shops)} shops, with the cartons each one waits for.
      </figcaption>
    </figure>
  );
}
