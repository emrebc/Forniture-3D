import {
  bounds,
  footprint,
  isWall,
  polygonsTouch,
  placementError,
} from "./geometry";
import { ellipseKind } from "./measurements";
import type { Item, OutsideItem, Room } from "./types";

type Side = OutsideItem["side"];
type Box = ReturnType<typeof bounds>;
const outsideId = "@outside";
const margin = 2;
const eps = 1e-6;
export const outsideSides = ["right", "left", "top", "bottom"] as const;

export const isOutside = (r: Room) => r.id === outsideId;
export const canWait = (i: Item) =>
  !isWall(i.kind) && i.kind !== "beam" && i.kind !== "column";

function itemBox(i: Item) {
  // An inscribed polygon can underestimate a rotated ellipse's actual width.
  if (!ellipseKind(i.kind)) return bounds(footprint(i));
  const angle = (i.angle * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const x = Math.hypot(i.w * c, i.d * s) / 2;
  const y = Math.hypot(i.w * s, i.d * c) / 2;
  return {
    minX: i.x - x,
    maxX: i.x + x,
    minY: i.y - y,
    maxY: i.y + y,
    w: 2 * x,
    d: 2 * y,
  };
}
function midpoint(box: Box, side: Side) {
  return {
    x:
      side === "left"
        ? box.minX
        : side === "right"
          ? box.maxX
          : box.minX + box.w / 2,
    y:
      side === "top"
        ? box.minY
        : side === "bottom"
          ? box.maxY
          : box.minY + box.d / 2,
  };
}
function distances(item: Box, plan: Box) {
  return {
    left: plan.minX - item.maxX,
    right: item.minX - plan.maxX,
    top: plan.minY - item.maxY,
    bottom: item.minY - plan.maxY,
  };
}
export function fitsOutsideSide({ item, side }: OutsideItem) {
  // Stored offsets must clear the chosen edge independently of the view size.
  return distances(itemBox(item), bounds([]))[side] >= margin - eps;
}
export function fullyOutside(i: Item, space: Room) {
  const gaps = distances(itemBox(i), bounds(space.points));
  return outsideSides.some((side) => gaps[side] >= margin - eps);
}
export function storeOutside(i: Item, space: Room): OutsideItem {
  const plan = bounds(space.points),
    gaps = distances(itemBox(i), plan);
  const side = outsideSides.reduce((a, b) => (gaps[a] >= gaps[b] ? a : b));
  const p = midpoint(plan, side);
  return { side, item: { ...i, x: i.x - p.x, y: i.y - p.y } };
}

function hit(i: Item, other: Item) {
  if (
    i.id === other.id ||
    Math.hypot(i.x - other.x, i.y - other.y) >
      (Math.hypot(i.w, i.d) + Math.hypot(other.w, other.d)) / 2 + eps
  )
    return false;
  return polygonsTouch(footprint(i), footprint(other));
}

export function outsideError(i: Item, space: Room): string | null {
  if (!canWait(i)) return "Bu yapı öğesini oda içinde yerleştirin.";
  if (!fullyOutside(i, space)) return "Eşyayı planın tamamen dışına taşıyın.";
  const conflict = space.items.find((other) => hit(i, other));
  return conflict ? conflict.name + " ile temas ediyor." : null;
}

export function locationError(i: Item, r: Room, rooms: Room[]) {
  return isOutside(r) ? outsideError(i, r) : placementError(i, r, rooms);
}

// Project occupied intervals onto the side's tangent. The free position
// closest to the requested one is an endpoint of the merged blocked span.
function clearAlong(i: Item, side: Side, others: Item[]): Item {
  if (!others.some((other) => hit(i, other))) return i;
  const vertical = side === "right" || side === "left";
  const a = itemBox(i);
  const pad = 12;
  const spans = others
    .filter((other) => other.id !== i.id)
    .map(itemBox)
    .filter((b) =>
      vertical
        ? a.minX <= b.maxX + eps && a.maxX >= b.minX - eps
        : a.minY <= b.maxY + eps && a.maxY >= b.minY - eps,
    )
    .map((b) =>
      vertical
        ? [b.minY - a.maxY - pad, b.maxY - a.minY + pad]
        : [b.minX - a.maxX - pad, b.maxX - a.minX + pad],
    )
    .sort((l, r) => l[0] - r[0]);
  let lo = 0,
    hi = 0;
  // Expand the blocked interval containing zero in each direction.
  for (const [left, right] of spans) {
    if (left > hi) break;
    hi = Math.max(hi, right);
  }
  for (const [left, right] of spans.reverse()) {
    if (right >= lo) lo = Math.min(lo, left);
  }
  const d = -lo <= hi ? lo : hi;
  return vertical ? { ...i, y: i.y + d } : { ...i, x: i.x + d };
}
export function freeSideSpot(i: Item, space: Room): Item {
  const plan = bounds(space.points);
  const p = midpoint(plan, "right");
  // Leave room for dimension lines and for the projected height in 3D.
  const gap = Math.max(
    140,
    Math.round(Math.max(plan.w, plan.d) / 5),
    Math.round(i.h * 0.85),
  );
  const box = itemBox(i);
  return clearAlong(
    { ...i, x: p.x + gap + (i.x - box.minX), y: p.y },
    "right",
    space.items,
  );
}

export function outsideRoom(visible: Room[], stored: OutsideItem[] = []): Room {
  const box = bounds(
    visible.flatMap((r) =>
      r.points.map((p) => ({ x: r.x + p.x, y: r.y + p.y })),
    ),
  );
  const { minX, maxX, minY, maxY } = box;
  const items: Item[] = [];
  for (const { item, side } of stored) {
    const p = midpoint(box, side);
    const world = { ...item, x: item.x + p.x, y: item.y + p.y };
    items.push(clearAlong(world, side, items));
  }
  return {
    id: outsideId,
    name: "Plan dışında",
    x: 0,
    y: 0,
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
    height: 270,
    wall: "#ffffff",
    floor: "#ffffff",
    items,
  };
}
