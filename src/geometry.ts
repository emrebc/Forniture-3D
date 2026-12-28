import { ellipseKind } from "./measurements";
import { isDining } from "./dining";
import { diningFit } from "./diningFit";
import { overallHeight } from "./decor";
import type { Item, Kind, Point, Room } from "./types";

// Distances are in cm. Absorb floating point noise at wall and tangent positions,
// but never deliberately shrink a footprint to make a placement fit.
const EPS = 1e-6;
const RAD = Math.PI / 180;
const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (v: Point, k: number): Point => ({ x: v.x * k, y: v.y * k });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const length = (v: Point) => Math.hypot(v.x, v.y);
const normal = (v: Point): Point => ({ x: -v.y, y: v.x });
const axis = (i: Item) => ({
  x: Math.cos(i.angle * RAD),
  y: Math.sin(i.angle * RAD),
});
const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);
const next = (pts: Point[], k: number) => pts[(k + 1) % pts.length];
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

export function bounds(points: Point[]) {
  if (!points.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, d: 0 };
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(x, minX);
    minY = Math.min(y, minY);
    maxX = Math.max(x, maxX);
    maxY = Math.max(y, maxY);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, d: maxY - minY };
}

function signedArea(pts: Point[]) {
  // Translate first to avoid cancellation for rooms far from the origin.
  return (
    pts.reduce(
      (sum, p, k) => sum + cross(sub(p, pts[0]), sub(next(pts, k), pts[0])),
      0,
    ) / 2
  );
}
export function area(points: Point[]) {
  return Math.abs(signedArea(points));
}

function onSegment(p: Point, a: Point, b: Point) {
  const ab = sub(b, a),
    ap = sub(p, a),
    len = length(ab);
  if (!len) return length(ap) <= EPS;
  const along = dot(ab, ap) / len;
  return (
    Math.abs(cross(ab, ap)) <= EPS * len && along >= -EPS && along <= len + EPS
  );
}

// -1 outside, 0 on an edge, +1 strictly inside. Half-open y intervals
// count a ray passing through a vertex just once.
function relation(p: Point, pts: Point[]) {
  let found = false;
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k],
      b = next(pts, k);
    if (onSegment(p, a, b)) return 0;
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)
    ) {
      found = !found;
    }
  }
  return found ? 1 : -1;
}
export function inside(p: Point, points: Point[]) {
  return relation(p, points) >= 0;
}

function straddles(a: Point, b: Point, c: Point, d: Point) {
  const ab = sub(b, a),
    tol = EPS * length(ab);
  const s = cross(ab, sub(c, a)),
    t = cross(ab, sub(d, a));
  return (s > tol && t < -tol) || (s < -tol && t > tol);
}
function crosses(a: Point, b: Point, c: Point, d: Point) {
  return straddles(a, b, c, d) && straddles(c, d, a, b);
}
function touches(a: Point, b: Point, c: Point, d: Point) {
  return (
    onSegment(a, c, d) ||
    onSegment(b, c, d) ||
    onSegment(c, a, b) ||
    onSegment(d, a, b) ||
    crosses(a, b, c, d)
  );
}

// Check only the drawn segments. An open path has no implicit closing wall.
export function openPathCrosses(pts: Point[]) {
  for (let j = 1; j < pts.length; j++) {
    const a = pts[j - 1],
      b = pts[j];
    if (j > 1 && (onSegment(b, pts[j - 2], a) || onSegment(pts[j - 2], a, b)))
      return true;
    for (let k = 1; k < j - 1; k++) {
      if (touches(pts[k - 1], pts[k], a, b)) return true;
    }
  }
  return false;
}

export function polygonError(pts: Point[]): string | null {
  if (pts.length < 3) return "Odayı kapatmak için en az üç köşe ekleyin.";
  if (!pts.every(finite)) return "Köşe ölçülerini kontrol edin.";
  for (let j = 0; j < pts.length; j++) {
    const a = pts[j],
      b = next(pts, j),
      c = next(pts, j + 1);
    if (length(sub(b, a)) < EPS) return "İki köşe aynı noktada.";
    if (onSegment(c, a, b) || onSegment(a, b, c))
      return "Duvar kendi üzerine dönemez.";
    for (let k = j + 2; k < pts.length; k++) {
      if (j === 0 && k === pts.length - 1) continue;
      if (touches(a, b, pts[k], next(pts, k)))
        return "Odanın duvarları birbiriyle kesişiyor.";
    }
  }
  return area(pts) <= EPS || !Number.isFinite(area(pts))
    ? "Odanın alanı sıfır olamaz."
    : null;
}

export const isRug = (k: Kind) =>
  k === "rug" || k === "runner" || k === "roundRug";
export const isDoor = (k: Kind) => k === "door" || k === "balcony";
export function isWall(kind: Kind) {
  return (
    kind === "window" ||
    isDoor(kind) ||
    kind === "wallShelf" ||
    kind === "curtain" ||
    kind === "art"
  );
}
function round(i: Item) {
  return ellipseKind(i.kind);
}

export function footprint(i: Item): Point[] {
  const u = axis(i),
    v = normal(u);
  const local = (x: number, y: number) =>
    add(i, add(mul(u, x * i.w), mul(v, y * i.d)));
  if (isDining(i.kind))
    return diningFit(i).outline.map(({ x, y }) => local(x, y));
  if (round(i)) {
    // Drawing only. Curved collision tests below use the continuous ellipse.
    return Array.from({ length: 64 }, (_, k) =>
      local(Math.cos((k * Math.PI) / 32) / 2, Math.sin((k * Math.PI) / 32) / 2),
    );
  }
  const result = [local(-0.5, -0.5), local(0.5, -0.5)];
  if (i.kind === "cornerRight")
    return [
      ...result,
      local(0.5, 0.5),
      local(0.14, 0.5),
      local(0.14, 0.03),
      local(-0.5, 0.03),
    ];
  if (i.kind === "sectional") {
    result.push(local(0.5, 0.03), local(-0.14, 0.03), local(-0.14, 0.5));
  } else result.push(local(0.5, 0.5));
  result.push(local(-0.5, 0.5));
  return result;
}

// A concave notch can cross the middle of an edge even if all the corners
// fit. After rejecting strict crossings, partition at vertices on the edge.
// The open intervals between cuts each have a single inside/outside state.
function edgeHasRegion(a: Point, b: Point, pts: Point[], region: -1 | 1) {
  const ab = sub(b, a),
    cuts = [0, 1];
  for (let k = 0; k < pts.length; k++) {
    const c = pts[k],
      d = next(pts, k);
    if (crosses(a, b, c, d)) return true;
    if (onSegment(c, a, b))
      cuts.push(clamp(dot(sub(c, a), ab) / dot(ab, ab), 0, 1));
  }
  cuts.sort((x, y) => x - y);
  for (let k = 1; k < cuts.length; k++) {
    const mid = (cuts[k - 1] + cuts[k]) / 2;
    if (relation(add(a, mul(ab, mid)), pts) === region) return true;
  }
  return false;
}

function within(shape: Point[], container: Point[]) {
  return shape.every(
    (a, j) =>
      inside(a, container) && !edgeHasRegion(a, next(shape, j), container, -1),
  );
}

function roomsOverlap(a: Room, b: Room) {
  const first = a.points.map((p) => add(p, a)),
    second = b.points.map((p) => add(p, b));
  const x = bounds(first),
    y = bounds(second);
  if (
    x.maxX <= y.minX + EPS ||
    y.maxX <= x.minX + EPS ||
    x.maxY <= y.minY + EPS ||
    y.maxY <= x.minY + EPS
  )
    return false;
  const interior = (p: Point[], q: Point[]) =>
    p.some((v, k) => relation(v, q) > 0 || edgeHasRegion(v, next(p, k), q, 1));
  if (interior(first, second) || interior(second, first)) return true;
  // Coincident edges overlap in area only if the interiors are on the
  // same side. This handles partially aligned and even identical rooms.
  const sign = Math.sign(signedArea(first) * signedArea(second));
  return first.some((v, k) => {
    const ab = sub(next(first, k), v),
      len = length(ab),
      u = mul(ab, 1 / len);
    return second.some((w, j) => {
      const t = next(second, j);
      if (dot(u, sub(t, w)) * sign <= 0) return false;
      const c = sub(w, v),
        d = sub(t, v);
      if (Math.abs(cross(u, c)) > EPS || Math.abs(cross(u, d)) > EPS)
        return false;
      const x = dot(u, c),
        y = dot(u, d);
      return Math.min(len, Math.max(x, y)) - Math.max(0, Math.min(x, y)) > EPS;
    });
  });
}

export function polygonsTouch(p: Point[], q: Point[]) {
  if (inside(p[0], q) || inside(q[0], p)) return true;
  return p.some((a, k) =>
    q.some((b, j) => touches(a, next(p, k), b, next(q, j))),
  );
}

// Map an arbitrary rotated ellipse to the unit disk, then the nearest
// point on each transformed segment gives the exact boundary distance.
function ellipseEdgeDistance(i: Item, pts: Point[], margin: number) {
  const u = axis(i),
    v = normal(u);
  const transform = (p: Point) => ({
    x: (2 * dot(sub(p, i), u)) / (i.w + 2 * margin),
    y: (2 * dot(sub(p, i), v)) / (i.d + 2 * margin),
  });
  let min = Infinity,
    a = transform(pts[pts.length - 1]);
  for (const p of pts) {
    const b = transform(p),
      ab = sub(b, a);
    const t = clamp(-dot(a, ab) / (dot(ab, ab) || 1), 0, 1);
    min = Math.min(min, length(add(a, mul(ab, t))));
    a = b;
  }
  return min;
}
function ellipseMatrix(i: Item) {
  const { x, y } = axis(i),
    a = (i.w / 2) ** 2,
    b = (i.d / 2) ** 2;
  return {
    xx: a * x * x + b * y * y,
    yy: a * y * y + b * x * x,
  };
}

function ellipsesTouch(a: Item, b: Item) {
  const delta = sub(a, b);
  if (a.w === a.d && b.w === b.d) return length(delta) <= (a.w + b.w) / 2 + EPS;
  // Minimize the larger of the two squared normalized radii. At the
  // optimum both radii coincide. Equivalently, maximize the minimum
  // weighted radius over all convex weights, a concave 1D function.
  // Use sums of squared determinants instead of subtracting nearly
  // equal matrix terms for very elongated, rotated ellipses.
  const basis = (i: Item) => {
    const u = axis(i);
    const p = mul(u, (i.w + EPS) / 2),
      q = mul(normal(u), (i.d + EPS) / 2);
    return {
      p,
      q,
      det: cross(p, q) ** 2,
      quad: cross(delta, p) ** 2 + cross(delta, q) ** 2,
    };
  };
  const A = basis(a),
    B = basis(b);
  const mixed =
    cross(A.p, B.p) ** 2 +
    cross(A.p, B.q) ** 2 +
    cross(A.q, B.p) ** 2 +
    cross(A.q, B.q) ** 2;
  const radius = (t: number) => {
    const s = 1 - t;
    return (
      (s * t * (t * A.quad + s * B.quad)) /
      (t * t * A.det + s * s * B.det + s * t * mixed)
    );
  };
  let lo = 0,
    hi = 1;
  for (let k = 0; k < 60; k++) {
    const l = (2 * lo + hi) / 3,
      r = (lo + 2 * hi) / 3;
    if (radius(l) < radius(r)) lo = l;
    else hi = r;
  }
  return radius((lo + hi) / 2) <= 1;
}

export function sharesLayer(a: Item, b: Item) {
  if (
    a.base + overallHeight(a) < b.base - EPS ||
    b.base + overallHeight(b) < a.base - EPS
  )
    return false;
  // Only thin floor textiles may share floor space with furniture.
  const rug = (i: Item) => isRug(i.kind) && i.h <= 5 && i.base === 0;
  if ((rug(a) && !isRug(b.kind)) || (rug(b) && !isRug(a.kind))) return false;
  return true;
}

function collides(a: Item, b: Item) {
  if (!sharesLayer(a, b)) return false;
  if (
    length(sub(a, b)) >
    (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2 + EPS
  )
    return false;
  if (round(a) && round(b)) return ellipsesTouch(a, b);
  if (round(a) || round(b)) {
    const ellipse = round(a) ? a : b,
      pts = footprint(round(a) ? b : a);
    return inside(ellipse, pts) || ellipseEdgeDistance(ellipse, pts, EPS) <= 1;
  }
  return polygonsTouch(footprint(a), footprint(b));
}

type Wall = {
  start: Point;
  u: Point;
  n: Point;
  len: number;
  prev: Point;
  next: Point;
};

// A vertex on a straight run is not a corner. Handle runs that cross the
// starting point too. Preserve the first drawn direction for wall numbering.
export function continuousWalls(points: Point[]) {
  const pts = points.filter(
    (p, k, all) =>
      !onSegment(p, all[(k + all.length - 1) % all.length], next(all, k)),
  );
  if (pts.length && points[0] !== pts[0]) pts.unshift(pts.pop()!);
  return pts;
}
function walls(r: Room): Wall[] {
  const pts = continuousWalls(r.points);
  if (signedArea(pts) < 0) pts.reverse();
  return pts.map((start, k) => {
    const end = next(pts, k);
    const edge = sub(end, start),
      len = length(edge);
    const u = mul(edge, 1 / (len || 1));
    const prev = sub(pts[(k + pts.length - 1) % pts.length], start);
    return {
      start,
      u,
      n: normal(u),
      len,
      prev,
      next: sub(next(pts, k + 1), end),
    };
  });
}
function alongWall(
  i: Item,
  wall: Wall,
  t = dot(sub(i, wall.start), wall.u),
): Item {
  const { start, u, n, len } = wall;
  // In acute corners the front of a door/window must also clear the
  // neighboring wall. Account for the actual depth when clamping.
  function setback(edge: Point, dir: number) {
    const depth = dot(edge, n);
    return depth > EPS
      ? Math.max(0, dir * dot(edge, u)) * Math.min(1, i.d / depth)
      : 0;
  }
  const s = clamp(
    t,
    i.w / 2 + setback(wall.prev, 1),
    len - i.w / 2 - setback(wall.next, -1),
  );
  const center = add(start, add(mul(u, s), mul(n, i.d / 2)));
  return { ...i, ...center, angle: (Math.atan2(u.y, u.x) / RAD + 360) % 360 };
}
function wallCandidates(i: Item, r: Room) {
  return walls(r)
    .filter((wall) => wall.len >= i.w - EPS)
    .map((wall) => {
      const candidate = alongWall(i, wall);
      return { wall, candidate, distance: length(sub(i, candidate)) };
    })
    .sort((a, b) => a.distance - b.distance);
}
export function snapToWall(i: Item, r: Room): Item {
  if (!isWall(i.kind)) return i;
  return wallCandidates(i, r)[0]?.candidate ?? i;
}
export function flush(i: Item, r: Room) {
  const [a, b] = footprint(i);
  return walls(r).some(({ start, u, len }) => {
    const end = add(start, mul(u, len));
    return onSegment(a, start, end) && onSegment(b, start, end);
  });
}

// Keep a ceiling beam on the ceiling when the user edits the room height.
// A deliberately lowered or locked item retains its absolute placement.
export function refitItem(item: Item, room: Room, changed: Room): Item {
  if (item.locked) return item;
  if (item.kind === "beam" && Math.abs(item.base + item.h - room.height) < EPS)
    return { ...item, base: changed.height - item.h };
  return snapToWall(item, changed);
}

export function changeItem(item: Item, patch: Partial<Item>, room: Room): Item {
  let next = snapToWall({ ...item, ...patch }, room);
  next.angle = ((next.angle % 360) + 360) % 360;
  if (item.kind === "beam") {
    if (patch.h !== undefined) next.base = Math.max(0, room.height - next.h);
    // On a wall edge, the depth is measured into the room. Keep the back
    // face fixed and clamp a length change at the wall endpoints.
    if ((patch.d !== undefined || patch.w !== undefined) && flush(item, room)) {
      const wall = wallCandidates(item, room).find(
        (c) => c.distance < EPS,
      )?.wall;
      if (wall) next = alongWall(next, wall);
    }
  }
  return next;
}

function sizeError(i: Item, r: Room) {
  if (
    !finite(i) ||
    ![i.angle, i.base, i.w, i.d, i.h].every(Number.isFinite) ||
    Math.min(i.w, i.d, i.h) <= 2 * EPS
  ) {
    return "Geçerli bir konum ve pozitif ölçüler girin.";
  }
  if (i.base < -EPS) return "Eşya zeminin altında kalıyor.";
  if (overallHeight(i) + i.base > r.height + EPS) return "Eşya tavanı aşıyor.";
  return null;
}

// A connecting door has a single owner and swings into that room. The reverse
// face is derived for each view, so moving an adjoining room cannot leave a
// phantom door, and files/history only store one item.
export function otherSide(door: Item, owner: Room, room: Room): Item | null {
  if (
    door.kind !== "door" ||
    room.id === owner.id ||
    door.base + door.h > room.height + 1e-6
  )
    return null;
  const a = (door.angle * Math.PI) / 180;
  const face = {
    ...door,
    x: door.x + (owner.x - room.x) + Math.sin(a) * door.d,
    y: door.y + (owner.y - room.y) - Math.cos(a) * door.d,
    angle: (door.angle + 180) % 360,
  };
  if (!flush(face, room) || !inside(face, room.points)) return null;
  return face;
}

export function sharedDoors(room: Room, rooms: Room[]) {
  const list: { owner: Room; door: Item; face: Item }[] = [];
  for (const owner of rooms) {
    if (owner.id === room.id) continue;
    for (const door of owner.items) {
      if (door.kind !== "door") continue;
      const face = otherSide(door, owner, room);
      if (!face) continue;
      // Preserve existing plans with manually paired door models.
      if (
        room.items.some(
          (i) =>
            i.kind === "door" &&
            Math.hypot(i.x - face.x, i.y - face.y) < (i.w + face.w) * 0.5,
        )
      )
        continue;
      list.push({ owner, door, face });
    }
  }
  return list;
}

// Older plans modelled the same doorway separately on each side. Keep
// untouched contacts during plan edits, never during item placement.
function retainedContact(
  previous: Room[] | undefined,
  owner: Room,
  door: Item,
  neighbor: Room,
  other: Item,
) {
  if (!previous) return false;
  const unchanged = (room: Room, item: Item) => {
    const old = previous.find((r) => r.id === room.id);
    const before = old?.items.find((i) => i.id === item.id);
    if (!old || !before || before.kind !== item.kind) return;
    if (Math.abs(old.x - room.x) > EPS || Math.abs(old.y - room.y) > EPS)
      return;
    const fields = ["x", "y", "w", "d", "h", "angle", "base"] as const;
    if (fields.every((k) => Math.abs(before[k] - item[k]) < EPS)) return old;
  };
  const a = unchanged(owner, door),
    b = unchanged(neighbor, other);
  return !!(a && b && (other.kind === "door" || otherSide(door, a, b)));
}

// A glazed balcony slider belongs on an exterior run. A corner touching an
// adjacent room is allowed, but even a partial shared wall is not exterior.
function balconyBlocked(i: Item, owner: Room, neighbor: Room) {
  const a = add(footprint(i)[0], owner),
    u = axis(i);
  const points = neighbor.points.map((p) => sub(add(p, neighbor), a));
  return points.some((p, k) => {
    const q = next(points, k);
    if (Math.abs(cross(p, u)) > EPS || Math.abs(cross(q, u)) > EPS)
      return false;
    const x = dot(u, p),
      y = dot(u, q);
    return Math.min(i.w, Math.max(x, y)) - Math.max(0, Math.min(x, y)) > EPS;
  });
}

// Opposing leaves of the same doorway share a back edge. Compare that
// segment in world space, also catching partially overlapping openings.
export function doorConflict(
  i: Item,
  r: Room,
  rooms: Room[],
  previous?: Room[],
) {
  if (isDoor(i.kind)) {
    const [a, b] = footprint(i).map((p) => add(p, r));
    for (const neighbor of rooms) {
      if (neighbor.id === r.id) continue;
      if (i.kind === "balcony" && balconyBlocked(i, r, neighbor))
        return (
          "Balkon kapısını dış duvara yerleştirin. Bu duvar " +
          neighbor.name +
          " ile ortak."
        );
      for (const other of neighbor.items) {
        if (
          !isDoor(other.kind) ||
          other.id === i.id ||
          !sharesLayer(i, other) ||
          dot(axis(i), axis(other)) > -0.999999
        )
          continue;
        const [c, d] = footprint(other).map((p) => add(p, neighbor));
        if (
          touches(a, b, c, d) &&
          !retainedContact(previous, r, i, neighbor, other)
        )
          return (
            "Ortak duvarda " +
            neighbor.name +
            " odasına ait kapıyla temas ediyor. Başka bir konum seçin."
          );
      }
      const face = otherSide(i, r, neighbor);
      if (!face) continue;
      const hit = neighbor.items.find(
        (other) =>
          other.id !== i.id &&
          collides(face, other) &&
          !retainedContact(previous, r, i, neighbor, other),
      );
      if (hit)
        return (
          "Kapının diğer yüzü " +
          neighbor.name +
          " içindeki " +
          hit.name +
          " ile temas ediyor."
        );
    }
  } else {
    for (const { owner, door, face } of sharedDoors(r, rooms)) {
      if (collides(i, face) && !retainedContact(previous, owner, door, r, i))
        return "Ortak duvarda " + owner.name + " kapısıyla temas ediyor.";
    }
  }
  return null;
}
export function placementError(
  i: Item,
  r: Room,
  rooms?: Room[],
  previous?: Room[],
): string | null {
  const error = sizeError(i, r);
  if (error) return error;
  if (isWall(i.kind) && !flush(i, r))
    return "Eşyayı yeterince uzun bir duvara yerleştirin.";
  const fits = round(i)
    ? inside(i, r.points) && ellipseEdgeDistance(i, r.points, -EPS) >= 1
    : within(footprint(i), r.points);
  if (!fits) return "Eşya oda sınırını aşıyor.";
  const hit = r.items.find((other) => other.id !== i.id && collides(i, other));
  if (!hit) return rooms ? doorConflict(i, r, rooms, previous) : null;
  if (i.kind === "beam" && hit.kind === "beam")
    return "Diğer kirişle temas ediyor. Arada boşluk bırakın.";
  if (i.kind === "beam" || hit.kind === "beam") {
    const beam = i.kind === "beam" ? i : hit,
      other = i === beam ? hit : i;
    const cm = (n: number) =>
      n.toLocaleString("tr-TR", { maximumFractionDigits: 3 }) + " cm";
    if (other.base <= beam.base) {
      const top = cm(other.base + overallHeight(other));
      return i === beam
        ? hit.name +
            " ile temas ediyor. Kiriş altı " +
            cm(beam.base) +
            ", eşyanın üst noktası " +
            top +
            "."
        : "Kiriş ile temas ediyor. Kiriş altı " +
            cm(beam.base) +
            ", eşyanın üst noktası " +
            top +
            ".";
    }
  }
  return hit.name + " ile temas ediyor.";
}

export function roomError(
  r: Room,
  rooms: Room[],
  {
    checkConnections = true,
    previous,
  }: { checkConnections?: boolean; previous?: Room[] } = {},
): string | null {
  if (!finite(r) || !Number.isFinite(r.height) || r.height <= 0)
    return "Oda konumunu ve yüksekliğini kontrol edin.";
  const polygon = polygonError(r.points);
  if (polygon) return polygon;
  const conflict = rooms.find(
    (other) => other.id !== r.id && roomsOverlap(r, other),
  );
  if (conflict) return `${conflict.name} ile oda sınırları çakışıyor.`;
  for (const other of rooms) {
    if (other.id === r.id) continue;
    if (
      other.items.some(
        (i) => i.kind === "balcony" && balconyBlocked(i, other, r),
      )
    )
      return other.name + " balkon kapısının önü kapanıyor.";
    if (
      r.items.some((i) => i.kind === "balcony" && balconyBlocked(i, r, other))
    )
      return "Balkon kapısını dış duvara yerleştirin.";
  }
  // Keep old imports readable, but do not let relocating a room push
  // furniture through an adjoining door.
  const faces = checkConnections ? sharedDoors(r, rooms) : [];
  for (const item of r.items) {
    const error = placementError(item, r);
    if (error) return `${item.name} — ${error}`;
    if (isDoor(item.kind) && checkConnections) {
      const err = doorConflict(item, r, rooms, previous);
      if (err) return err;
    }
    for (const { owner, door, face } of faces) {
      if (
        collides(item, face) &&
        !retainedContact(previous, owner, door, r, item)
      )
        return (
          item.name +
          " ortak duvarda " +
          owner.name +
          " kapısıyla temas ediyor."
        );
    }
  }
  return null;
}

function extents(i: Item) {
  if (!round(i)) return bounds(footprint(i));
  const { xx, yy } = ellipseMatrix(i),
    w = Math.sqrt(xx),
    d = Math.sqrt(yy);
  return {
    minX: i.x - w,
    maxX: i.x + w,
    minY: i.y - d,
    maxY: i.y + d,
    w: 2 * w,
    d: 2 * d,
  };
}

function positions(min: number, max: number, anchors: number[]) {
  const center = (min + max) / 2;
  const values = new Set([min, max, center, Math.round(center)]);
  const step = Math.max(5, Math.ceil((max - min) / 48));
  for (let j = 0; j < 48; j++) {
    if (min + j * step <= max) values.add(min + j * step);
  }
  for (const anchor of anchors) {
    if (anchor >= min && anchor <= max) values.add(anchor);
  }
  return Array.from(values).filter((x) => x >= min - EPS && x <= max + EPS);
}

export function findSpot(i: Item, r: Room, rooms?: Room[]): Item | null {
  if (sizeError(i, r) || r.points.length < 3) return null;
  if (!placementError(i, r, rooms)) return i;
  const others = [
    ...r.items,
    ...(rooms ? sharedDoors(r, rooms).map((entry) => entry.face) : []),
  ].filter((other) => other.id !== i.id && sharesLayer(i, other));
  if (isWall(i.kind)) {
    const candidates = wallCandidates(i, r);
    for (const { candidate } of candidates)
      if (!placementError(candidate, r, rooms)) return candidate;
    for (const { wall } of candidates) {
      const anchors = others.flatMap((other) => {
        const offsets = footprint(other).map((p) =>
          dot(sub(p, wall.start), wall.u),
        );
        return [
          Math.min(...offsets) - i.w / 2 - 1,
          Math.max(...offsets) + i.w / 2 + 1,
        ];
      });
      for (const s of positions(i.w / 2, wall.len - i.w / 2, anchors)) {
        const candidate = alongWall(i, wall, s);
        if (!placementError(candidate, r, rooms)) return candidate;
      }
    }
    return null;
  }

  // Include boundary-aligned and furniture-aligned candidates as well
  // as a bounded lattice. Every suggestion is rechecked against the exact
  // shape, including rotations, concavities and wall endpoints.
  const room = bounds(r.points),
    box = extents({ ...i, x: 0, y: 0 });
  if (box.w > room.w + EPS || box.d > room.d + EPS) return null;
  const minX = room.minX - box.minX,
    maxX = room.maxX - box.maxX;
  const minY = room.minY - box.minY,
    maxY = room.maxY - box.maxY;
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  const centered = { ...i, x: cx, y: cy };
  if (!placementError(centered, r, rooms)) return centered;
  const xs = r.points.flatMap((p) => [p.x - box.minX, p.x - box.maxX]);
  const ys = r.points.flatMap((p) => [p.y - box.minY, p.y - box.maxY]);
  const barriers = others.map((other) => ({ other, b: extents(other) }));
  for (const { b } of barriers) {
    xs.push(b.minX - box.maxX - 1, b.maxX - box.minX + 1);
    ys.push(b.minY - box.maxY - 1, b.maxY - box.minY + 1);
  }
  const xPositions = positions(minX, maxX, xs),
    yPositions = positions(minY, maxY, ys);
  const candidates = xPositions.flatMap((x) =>
    yPositions.map((y) => ({ x, y, distance: (x - cx) ** 2 + (y - cy) ** 2 })),
  );
  candidates.sort((a, b) => a.distance - b.distance);
  const outline = { ...r, items: [] };
  for (const { x, y } of candidates) {
    const candidate = { ...i, x, y };
    // Cull obstacles by their precomputed extents before testing the
    // actual shapes, then check the remaining candidate against the room.
    const hit = barriers.some(
      ({ b, other }) =>
        x + box.maxX >= b.minX - EPS &&
        x + box.minX <= b.maxX + EPS &&
        y + box.maxY >= b.minY - EPS &&
        y + box.minY <= b.maxY + EPS &&
        collides(candidate, other),
    );
    if (!hit && !placementError(candidate, outline)) return candidate;
  }
  return null;
}

// The sweep is a usability warning. The solid door itself is checked by
// placementError, so an existing plan can still be opened and corrected.
export function doorWarning(i: Item, r: Room) {
  const obstacles = r.items.filter((o) => o.id !== i.id);
  for (const door of i.kind === "door"
    ? [i]
    : obstacles.filter((o) => o.kind === "door")) {
    const forward = axis(door),
      left = normal(forward);
    const hinge = add(
      door,
      add(mul(forward, -door.w / 2), mul(left, door.d / 2)),
    );
    const sweep = [hinge];
    for (let k = 0; k <= 32; k++) {
      const a = (Math.PI * k) / 64;
      sweep.push(
        add(
          hinge,
          add(
            mul(forward, door.w * Math.cos(a)),
            mul(left, door.w * Math.sin(a)),
          ),
        ),
      );
    }
    for (const obj of door === i ? obstacles : [i]) {
      if (!sharesLayer(door, obj)) continue;
      if (polygonsTouch(sweep, footprint(obj)))
        return obj.name + " kapının açılmasını engelleyebilir.";
    }
  }
  return null;
}
