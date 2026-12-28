import type { Point } from "./types";
import { bounds, polygonError, openPathCrosses } from "./geometry";

export const precision = (n: number) => Math.round(n * 1000) / 1000;
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.y - a.y);

// Open a closed outline at the erased wall. On an unfinished path keep
// every subsequent segment's length and direction by joining the two ends.
export function joinPath(points: Point[], tail: Point[]) {
  if (!tail.length) return points;
  const a = points.at(-1)!,
    b = tail[0];
  return [
    ...points,
    ...tail.slice(1).map((p) => translate(p, a.x - b.x, a.y - b.y)),
  ];
}
export function eraseSegment(points: Point[], edge: number, open: boolean) {
  if (!open)
    return {
      points: [...points.slice(edge + 1), ...points.slice(0, edge + 1)],
      tail: [],
    };
  if (points.length <= 1) return { points: [], tail: [] };
  if (edge === 0 && points.length > 2)
    return { points: points.slice(1), tail: [] };
  const prefix = points.slice(0, edge + 1),
    tail = points.slice(edge + 1);
  const joined = joinPath(prefix, tail);
  // Removing the middle of a U would fold the third wall over the first.
  // Keep the remaining walls until the user draws a replacement segment.
  if (tail.length > 1 && openPathCrosses(joined))
    return { points: prefix, tail };
  return { points: joined, tail: [] };
}
const translate = (p: Point, dx: number, dy: number) => ({
  x: precision(p.x + dx),
  y: precision(p.y + dy),
});
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const same = (a: Point, b: Point) => near(a.x, b.x) && near(a.y, b.y);
const axial = (a: Point, b: Point) => near(a.x, b.x) || near(a.y, b.y);
export function orientation(p: Point[]) {
  return (
    Math.sign(
      p.reduce((s, a, i) => {
        const b = p[(i + 1) % p.length];
        return s + a.x * b.y - b.x * a.y;
      }, 0),
    ) || 1
  );
}

export type Frame = { minX: number; minY: number; w: number; d: number };
export type Cut = {
  right: boolean;
  bottom: boolean;
  width: number;
  depth: number;
};

export function preset(f: Frame, c?: Cut) {
  const { w, d, minX, minY } = f;
  const coords = c
    ? [
        [0, 0],
        [w, 0],
        [w, d - c.depth],
        [w - c.width, d - c.depth],
        [w - c.width, d],
        [0, d],
      ]
    : [
        [0, 0],
        [w, 0],
        [w, d],
        [0, d],
      ];
  const points = coords.map(([x, y]) =>
    translate(
      { x: minX, y: minY },
      c && !c.right ? w - x : x,
      c && !c.bottom ? d - y : y,
    ),
  );
  if (orientation(points) < 0) points.reverse();
  return points;
}

export function presetType(p: Point[]): "rectangle" | Cut | null {
  if (
    (p.length !== 4 && p.length !== 6) ||
    !p.every((a, i) => axial(a, p[(i + 1) % p.length]))
  )
    return null;
  if (p.length === 4) return "rectangle";
  const { minX, minY, maxX, maxY } = bounds(p);
  const inner = p.find(
    (a) => a.x > minX && a.x < maxX && a.y > minY && a.y < maxY,
  );
  if (!inner) return null;
  const right =
    !p.some((a) => same(a, { x: maxX, y: minY })) ||
    !p.some((a) => same(a, { x: maxX, y: maxY }));
  const bottom =
    !p.some((a) => same(a, { x: minX, y: maxY })) ||
    !p.some((a) => same(a, { x: maxX, y: maxY }));
  return {
    right,
    bottom,
    width: precision(right ? maxX - inner.x : inner.x - minX),
    depth: precision(bottom ? maxY - inner.y : inner.y - minY),
  };
}

export function stretch(p: Point[], w: number, d: number) {
  const f = bounds(p);
  if (!f.w || !f.d) return p;
  return p.map((a) =>
    translate(
      { x: f.minX, y: f.minY },
      ((a.x - f.minX) * w) / f.w,
      ((a.y - f.minY) * d) / f.d,
    ),
  );
}

// Keep orthogonal neighbors joined when the dragged corner moves.
export function moveVertex(p: Point[], i: number, q: Point, lock: boolean) {
  const result = [...p];
  result[i] = q;
  if (lock)
    for (const j of [(i + 1) % p.length, (i + p.length - 1) % p.length]) {
      if (near(p[j].x, p[i].x)) result[j] = { ...p[j], x: q.x };
      if (near(p[j].y, p[i].y)) result[j] = { ...p[j], y: q.y };
    }
  return result;
}

export function moveWall(p: Point[], i: number, dx: number, dy: number) {
  const j = (i + 1) % p.length;
  if (near(p[i].x, p[j].x)) dy = 0;
  if (near(p[i].y, p[j].y)) dx = 0;
  return p.map((v, k) => (k === i || k === j ? translate(v, dx, dy) : v));
}

export function setLength(p: Point[], i: number, length: number) {
  const j = (i + 1) % p.length,
    a = p[i],
    b = p[j],
    scale = length / distance(a, b);
  if (!Number.isFinite(scale)) return p;
  return moveVertex(
    p,
    j,
    translate(a, (b.x - a.x) * scale, (b.y - a.y) * scale),
    axial(a, b),
  );
}

export type Notch = {
  offset: number;
  width: number;
  depth: number;
  inward: boolean;
};

// The interior lies to the right of a clockwise wall on a screen-space plan.
export function indent(p: Point[], i: number, n: Notch) {
  const j = (i + 1) % p.length,
    a = p[i],
    b = p[j];
  const len = distance(a, b);
  if (!len) return p;
  const dx = (b.x - a.x) / len,
    dy = (b.y - a.y) / len;
  const h = orientation(p) * (n.inward ? 1 : -1) * n.depth;
  const start = translate(a, dx * n.offset, dy * n.offset),
    end = translate(a, dx * (n.offset + n.width), dy * (n.offset + n.width));
  const inner1 = translate(start, -dy * h, dx * h),
    inner2 = translate(end, -dy * h, dx * h);
  const parallel = (u: Point, v: Point) =>
    Math.abs((v.x - u.x) * dx + (v.y - u.y) * dy) < 1e-6;
  const omitA = same(start, a) && parallel(a, p[(i + p.length - 1) % p.length]);
  const omitB = same(end, b) && parallel(b, p[(j + 1) % p.length]);
  const result: Point[] = [];
  p.forEach((point, k) => {
    if ((k !== i || !omitA) && (k !== j || !omitB)) result.push(point);
    if (k !== i) return;
    if (!same(start, a)) result.push(start);
    result.push(inner1, inner2);
    if (!same(end, b)) result.push(end);
  });
  return result;
}

// Complete an orthogonal path with a final return wall if needed. Prefer the
// direction perpendicular to the last wall, unless this creates a crossing.
export function closeCorners(points: Point[], orthogonal: boolean) {
  const a = points[0],
    b = points.at(-1);
  if (!orthogonal || !b || points.length < 3 || axial(a, b)) return points;
  const choices = [
    { x: a.x, y: b.y },
    { x: b.x, y: a.y },
  ];
  if (near(points[points.length - 2].y, b.y)) choices.reverse();
  const first = [...points, choices[0]];
  return polygonError(first) ? [...points, choices[1]] : first;
}
