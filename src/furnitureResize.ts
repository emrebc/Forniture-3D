import { footprint, isWall, sharesLayer } from "./geometry";
import { isOutside, locationError } from "./outside";
import { ellipseKind, isCircular } from "./measurements";
import { nearPoint, snapGap, snapReach, type SnapGuide } from "./furnitureSnap";
import type { Item, Point, Room } from "./types";
import { projectLimits } from "./validation";

type Sign = -1 | 0 | 1;
export type ResizeHandle = { x: Sign; y: Sign };
type Proposal = { w: number; d: number; guide: SnapGuide; score: number };
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const mul = (p: Point, k: number) => ({ x: p.x * k, y: p.y * k });
const limit = (cm: number) =>
  Math.max(0.1, Math.min(projectLimits.dimension, cm));
const mm = (cm: number) => Math.round(cm * 10) / 10;
const EPS = 1e-6;

export function resizeFurniture(
  item: Item,
  handle: ResizeHandle,
  slide: Point,
  room: Room,
  rooms: Room[],
  scale: number,
  snapping: boolean,
): { i: Item; guide?: SnapGuide } {
  const { x, y } = handle;
  if (item.locked || isWall(item.kind) || (!x && !y)) return { i: item };
  const angle = (item.angle * Math.PI) / 180;
  const u = { x: Math.cos(angle), y: Math.sin(angle) };
  const v = { x: -u.y, y: u.x };
  const uniform =
    isCircular(item) ||
    (item.kind === "squareDining" && Math.abs(item.w - item.d) < EPS);
  // Work from the original item for the entire gesture. Half of each change
  // goes to the centre so the opposite edge or corner never drifts.
  function anchored(w: number, d: number): Item {
    const dx = (x * (w - item.w)) / 2;
    const dy = (y * (d - item.d)) / 2;
    return {
      ...item,
      w,
      d,
      x: item.x + u.x * dx + v.x * dy,
      y: item.y + u.y * dx + v.y * dy,
    };
  }
  const dw = x * dot(slide, u),
    dd = y * dot(slide, v);
  // Pulling past the opposite edge must not collapse a model to a sliver.
  // Exact smaller dimensions remain available in the numeric fields.
  const minimum = (cm: number) => Math.min(cm, 10);
  const span = limit(
    Math.max(minimum(item.w), item.w + mm((dw + dd) / (x * x + y * y))),
  );
  const raw = uniform
    ? anchored(span, span)
    : anchored(
        limit(Math.max(minimum(item.w), item.w + mm(dw))),
        limit(Math.max(minimum(item.d), item.d + mm(dd))),
      );
  if (!snapping) return { i: raw };

  const reach = snapReach(scale);
  const outline = footprint(raw);
  const offers: Proposal[] = [];
  const targets = room.items.filter(
    (i) =>
      i.id !== raw.id &&
      !isWall(i.kind) &&
      sharesLayer(i, raw) &&
      Math.hypot(i.x - raw.x, i.y - raw.y) <=
        (Math.hypot(i.w, i.d) + Math.hypot(raw.w, raw.d)) / 2 + 2 * reach,
  );

  // n points outward from the moving edge. t points along it, towards
  // the dragged corner. Compare real edge spans, not axis-aligned boxes.
  function face(axis: "w" | "d", sign: Sign, along: Sign) {
    const other = axis === "w" ? "d" : "w";
    const stationary = !(axis === "w" ? x : y);
    const circle = ellipseKind(raw.kind) && uniform && !along;
    const n = mul(axis === "w" ? u : v, sign);
    const t = mul(axis === "w" ? v : u, along || 1);
    const front = dot(raw, n) + raw[axis] / 2;
    const center = dot(raw, t);
    const lip = outline
      .filter((p) => Math.abs(dot(p, n) - front) < EPS)
      .map((p) => dot(p, t) - center);
    const lo = Math.min(...lip),
      hi = Math.max(...lip);

    function consider(p: Point, q: Point, fixed?: Item) {
      const plane = dot(p, n);
      const delta = plane - front - (fixed ? snapGap : 0);
      if (Math.abs(delta) > (stationary ? EPS : reach)) return;
      const a = dot(p, t) - center,
        b = dot(q, t) - center;
      const start = Math.min(a, b),
        end = Math.max(a, b);
      const height = Math.min(
        raw.base + raw.h,
        fixed ? fixed.base + fixed.h : Infinity,
      );
      function mark(pos: number) {
        return {
          x: room.x + plane * n.x + (pos + center) * t.x,
          y: room.y + plane * n.y + (pos + center) * t.y,
        };
      }
      function offer(extra: number, align: boolean) {
        if (Math.abs(extra) > reach) return;
        const size = { w: raw.w, d: raw.d };
        if (!stationary) size[axis] += delta;
        size[other] += uniform ? delta : extra;
        if (limit(size.w) !== size.w || limit(size.d) !== size.d) return;
        const ratio = size[other] / raw[other];
        const shift = along ? (size[other] - raw[other]) / 2 : 0;
        const left = Math.max(start, lo * ratio + shift);
        const right = Math.min(end, hi * ratio + shift);
        if (right < left - EPS) return;
        const kind = right - left < EPS ? "point" : align ? "ends" : "edge";
        offers.push({
          ...size,
          score: Math.hypot(delta, extra) - (align ? 1.5 * reach : 0),
          guide: { a: mark(left), b: mark(right), height, kind, wall: !fixed },
        });
      }
      if (fixed && along && !uniform && Math.abs(hi - raw[other] / 2) < EPS) {
        offer(end - hi, true);
        if (start !== end) offer(start - hi, true);
      }
      if (!stationary) offer(0, false);
    }
    function pointOffer(delta: number, p: Point, fixed?: Item) {
      const cm = raw[axis] + delta;
      if (Math.abs(delta) > reach || limit(cm) !== cm) return;
      const point = { x: p.x + room.x, y: p.y + room.y };
      const height = Math.min(
        raw.base + raw.h,
        fixed ? fixed.base + fixed.h : Infinity,
      );
      offers.push({
        w: uniform || axis === "w" ? cm : raw.w,
        d: uniform || axis === "d" ? cm : raw.d,
        score: Math.abs(delta),
        guide: { a: point, b: point, height, kind: "point", wall: !fixed },
      });
    }
    // For an oblique target, only the leading tip meets its supporting
    // line. Convert the perpendicular clearance to travel on the active axis.
    function tip(p: Point, q: Point, fixed?: Item) {
      if (stationary || (!circle && (uniform || ellipseKind(raw.kind)))) return;
      const start = dot(p, t),
        end = dot(q, t);
      if (Math.abs(start - end) < EPS) return;
      const slope = (dot(q, n) - dot(p, n)) / (end - start);
      const norm = Math.hypot(1, slope);
      const gap = fixed ? snapGap : 0;
      const edge = center + (slope > 0 ? lo : hi);
      // For a circle only half the extra diameter goes to the radius.
      // The other half moves its centre along the active axis.
      const boundary = dot(p, n) + slope * (edge - start) - gap * norm;
      const delta = circle
        ? (2 * (boundary - dot(raw, n) - (raw.w / 2) * norm)) / (1 + norm)
        : boundary - front;
      if (Math.abs(delta) > reach) return;
      const radius = circle ? (raw.w + delta) / 2 : 0;
      const ratio =
        (edge - (slope * (gap + radius)) / norm - start) / (end - start);
      if (ratio < 0 || ratio > 1) return;
      pointOffer(
        delta,
        { x: p.x + (q.x - p.x) * ratio, y: p.y + (q.y - p.y) * ratio },
        fixed,
      );
    }
    // The moving circle is tangent to its anchor. Solve for its radius
    // when its centre is one sum of radii + clearance from the neighbour.
    function circleJoin(target: Item) {
      const radius = target.w / 2;
      const gap = radius + snapGap;
      const axisDistance = dot(target, n) - dot(raw, n) + raw.w / 2;
      const offset = dot(target, t) - center;
      if (axisDistance + gap <= EPS) return;
      const width =
        axisDistance - gap + (offset * offset) / (axisDistance + gap);
      if (width < 0.1 || Math.abs(width - raw.w) > reach) return;
      const fraction = radius / (gap + width / 2);
      const dx = (width / 2 - axisDistance) * fraction;
      const dy = -offset * fraction;
      pointOffer(
        width - raw.w,
        {
          x: target.x + dx * n.x + dy * t.x,
          y: target.y + dx * n.y + dy * t.y,
        },
        target,
      );
    }
    function edges(points: Point[], fixed?: Item) {
      points.forEach((p, k) => {
        const q = points[(k + 1) % points.length];
        const s = dot(p, n);
        if (Math.abs(s - dot(q, n)) < EPS) consider(p, q, fixed);
        else {
          tip(p, q, fixed);
          if (
            fixed &&
            s < dot(q, n) &&
            s < dot(points[(k + points.length - 1) % points.length], n)
          )
            consider(p, p, fixed);
        }
      });
    }
    if (!stationary && !isOutside(room)) edges(room.points);
    for (const target of targets) {
      if (ellipseKind(target.kind)) {
        if (circle && isCircular(target)) {
          circleJoin(target);
          continue;
        }
        const p = nearPoint(target, n);
        consider(p, p, target);
      } else edges(footprint(target), target);
    }
  }
  // When stretching along a neighbour, its far end is still a valid
  // target if the shared, stationary side is already exactly 1 mm away.
  for (const side of [-1, 1] as const) {
    if (x === side || (!x && !uniform)) face("w", side, y);
    if (y === side || (!y && !uniform)) face("d", side, x);
  }
  offers.sort((a, b) => a.score - b.score);
  // In a corner two perpendicular faces can catch independently.
  if (x && y && !uniform) {
    const a = offers.find(
      (c) => c.w !== raw.w && c.d === raw.d && c.guide.kind === "edge",
    );
    const b = offers.find(
      (c) => c.d !== raw.d && c.w === raw.w && c.guide.kind === "edge",
    );
    if (a && b) {
      // Prefer a flush tip when it fits, then both faces, then a single face.
      const firstEdge = offers.findIndex((c) => c.score >= 0);
      offers.splice(firstEdge, 0, { ...a, d: b.d });
    }
  }
  for (const { w, d, guide } of offers) {
    if (w < minimum(item.w) || d < minimum(item.d)) continue;
    const i = anchored(w, d);
    if (!locationError(i, room, rooms)) return { i, guide };
  }
  return { i: raw };
}
