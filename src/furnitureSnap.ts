import { footprint, isWall, sharesLayer } from "./geometry";
import { locationError } from "./outside";
import { ellipseKind } from "./measurements";
import type { Item, Point, Room } from "./types";

// Units are centimetres. Snapping must never turn contact into a legal placement.
export const snapGap = 0.1;
export type SnapGuide = {
  a: Point;
  b: Point;
  height: number;
  kind: "ends" | "edge" | "point";
  wall?: boolean;
};
type Candidate = { delta: Point; guide: SnapGuide; score: number };
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const shift = (a: Point, v: Point, d: number) => ({
  x: a.x + v.x * d,
  y: a.y + v.y * d,
});
const size = (p: Point) => Math.hypot(p.x, p.y);
const usable = (i: Item) =>
  !isWall(i.kind) && i.kind !== "beam" && i.kind !== "column";
const EPS = 1e-6;

function sides(item: Item) {
  if (ellipseKind(item.kind)) return [];
  const shape = footprint(item);
  return shape.map((a, j) => {
    const b = shape[(j + 1) % shape.length];
    const v = sub(b, a),
      length = size(v);
    const t = { x: v.x / length, y: v.y / length };
    // Footprints wind clockwise in the plan's downward Y axis.
    return { a, b, t, n: { x: t.y, y: -t.x }, length };
  });
}
type Side = ReturnType<typeof sides>[number];

// The point of a rotated ellipse nearest a supporting line with normal n.
export function nearPoint(i: Item, n: Point) {
  const angle = (i.angle * Math.PI) / 180;
  const u = { x: (Math.cos(angle) * i.w) / 2, y: (Math.sin(angle) * i.w) / 2 };
  const v = { x: (-Math.sin(angle) * i.d) / 2, y: (Math.cos(angle) * i.d) / 2 };
  const x = dot(u, n),
    y = dot(v, n),
    r = Math.hypot(x, y);
  return shift(shift(i, u, -x / r), v, -y / r);
}

// Keep the capture distance in screen pixels, capped in the overview.
export const snapReach = (scale: number) => Math.min(10, 10 / scale);

export function snapFurniture(
  item: Item,
  room: Room,
  rooms: Room[],
  scale: number,
) {
  if (!usable(item)) return;
  const reach = snapReach(scale);
  const moving = sides(item);
  const candidates: Candidate[] = [];
  for (const other of room.items) {
    if (other.id === item.id || !usable(other) || !sharesLayer(item, other))
      continue;
    const separation = sub(item, other);
    if (
      size(separation) >
      (Math.hypot(item.w, item.d) + Math.hypot(other.w, other.d)) / 2 +
        reach * 2
    )
      continue;
    const fixed = sides(other);
    const height = Math.min(item.base + item.h, other.base + other.h);
    function offer(
      delta: Point,
      a: Point,
      b: Point,
      kind: SnapGuide["kind"],
      penalty = 0,
    ) {
      const distance = size(delta);
      if (distance > reach * Math.SQRT2 + EPS) return;
      // Prefer a flush end over simply remaining somewhere along the edge.
      const score = distance + penalty;
      candidates.push({
        delta,
        score,
        guide: { a: shift(a, room, 1), b: shift(b, room, 1), height, kind },
      });
    }
    // Opposite parallel edges, including the inside returns of L sofas.
    for (const edge of fixed) {
      const { a, n, t, length } = edge;
      for (const face of moving) {
        if (dot(face.t, t) > -1 + 1e-10) continue;
        const rel = sub(face.b, a),
          normal = snapGap - dot(rel, n);
        if (Math.abs(normal) > reach) continue;
        const lo = dot(rel, t),
          hi = lo + face.length;
        if (hi < -reach || lo > length + reach) continue;
        const correction = shift({ x: 0, y: 0 }, n, normal);
        // First align matching endpoints. At a re-entrant corner (e.g. an L
        // sofa) the perpendicular return can block an exact end alignment.
        // Try the same join with a second 1 mm clearance before a sliding fit.
        const join = (
          along: number,
          kind: SnapGuide["kind"],
          inset = false,
        ) => {
          if (Math.abs(along) > reach) return;
          const left = Math.max(lo + along, 0);
          const right = Math.min(hi + along, length);
          if (right - left <= EPS) return;
          offer(
            shift(correction, t, along),
            shift(a, t, left),
            shift(a, t, right),
            kind,
            kind === "edge" ? reach * 1.5 : inset ? 2 * snapGap : 0,
          );
        };
        join(-lo, "ends");
        join(length - hi, "ends");
        join(-lo + snapGap, "ends", true);
        join(length - hi - snapGap, "ends", true);
        // When only the extreme tips meet, give the corner catch priority.
        if (Math.abs(hi) <= reach || Math.abs(length - lo) <= reach) {
          const end = Math.abs(hi) < Math.abs(length - lo) ? 0 : length;
          const point = shift(a, t, end);
          offer(
            shift(correction, t, end === 0 ? -hi : length - lo),
            point,
            point,
            "point",
          );
        }
        join(0, "edge");
      }
    }
    // A corner against a sloping edge or a round item against a straight edge.
    // Reverse the correction when the supporting edge itself is moving.
    function pointToSide(edge: Side, point: Point, reverse: boolean) {
      const { a, n, t, length } = edge;
      const rel = sub(point, a),
        offset = dot(rel, t),
        normal = snapGap - dot(rel, n);
      if (
        Math.abs(normal) > reach ||
        offset < -reach ||
        offset > length + reach
      )
        return;
      const nearEnd = Math.abs(offset) < Math.abs(length - offset) ? 0 : length;
      const contact = Math.abs(nearEnd - offset) <= reach ? nearEnd : offset;
      const sign = reverse ? -1 : 1;
      const delta = shift(
        shift({ x: 0, y: 0 }, n, sign * normal),
        t,
        sign * (contact - offset),
      );
      let mark = shift(a, t, contact);
      if (reverse) mark = shift(mark, delta, 1);
      offer(delta, mark, mark, "point", reach * 2);
    }
    for (const edge of fixed) {
      if (!moving.length) pointToSide(edge, nearPoint(item, edge.n), false);
      else for (const side of moving) pointToSide(edge, side.a, false);
    }
    for (const edge of moving) {
      if (!fixed.length) pointToSide(edge, nearPoint(other, edge.n), true);
      else for (const side of fixed) pointToSide(edge, side.a, true);
    }
    if (!fixed.length && !moving.length) {
      const distance = size(separation);
      if (distance < EPS) continue;
      const n = { x: separation.x / distance, y: separation.y / distance };
      const point = nearPoint(other, { x: -n.x, y: -n.y });
      const delta = sub(shift(point, n, snapGap), nearPoint(item, n));
      if (size(delta) <= reach) offer(delta, point, point, "point");
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  const tried = new Set<string>();
  for (const { delta, guide } of candidates) {
    const clean = (v: number) => Math.round(v * 1e8) / 1e8;
    const i = {
      ...item,
      x: clean(item.x + delta.x),
      y: clean(item.y + delta.y),
    };
    const key = i.x + "," + i.y;
    if (tried.has(key)) continue;
    tried.add(key);
    if (!locationError(i, room, rooms)) return { i, guide };
  }
}
