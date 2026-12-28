import { diningSet } from "./models/dining";
import { Builder } from "./models/builder";
import type { Item, Point } from "./types";
import { diningLayout } from "./dining";

type Fit = {
  outline: Point[];
  width: number;
  depth: number;
  height: number;
  topW: number;
  topD: number;
  topH: number;
  seats: number;
};
const cache = new Map<string, Fit>();
// The nominal meshes are independent of finish. Fit the table and tucked chairs
// once, using the same vertex bounds and center as the rendered solid.
// Support lines are outside the model, including the slanted chair backs.
export function diningFit(i: Pick<Item, "kind" | "color">): Fit {
  const prior = cache.get(i.kind);
  if (prior) return prior;
  const b = new Builder();
  diningSet(b, i);
  const steps = 24;
  const planes = Array.from({ length: steps }, (_, k) => {
    const t = (k * 2 * Math.PI) / steps;
    return { x: Math.cos(t), y: Math.sin(t), max: -Infinity };
  });
  let low = Infinity,
    high = -Infinity;
  b.forEachVertex((x, h, y) => {
    low = Math.min(low, h);
    high = Math.max(high, h);
    for (const p of planes) p.max = Math.max(p.max, x * p.x + y * p.y);
  });
  const width = planes[0].max + planes[12].max,
    depth = planes[6].max + planes[18].max;
  const cx = planes[0].max - width / 2,
    cy = planes[6].max - depth / 2;
  const corners = planes.map((p, k) => {
    const q = planes[(k + 1) % steps],
      det = p.x * q.y - p.y * q.x;
    return {
      x: ((p.max * q.y - q.max * p.y) / det - cx) / width,
      y: ((q.max * p.x - p.max * q.x) / det - cy) / depth,
    };
  });
  const outline = corners.filter((p, j) => {
    const q = corners[(j + 1) % steps];
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-9;
  });
  const { w, d, seats } = diningLayout(i.kind);
  const fit = {
    outline,
    width,
    depth,
    height: high - low,
    topW: w + 1.3,
    topD: d + 1.3,
    topH: 76 - low,
    seats: seats.length,
  };
  cache.set(i.kind, fit);
  return fit;
}
