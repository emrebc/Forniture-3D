import { blankRoom } from "./catalog";
import { bounds } from "./geometry";
import { distance, precision } from "./drawing";
import type { Room, Point } from "./types";

export function nextRoom(rooms: Room[]) {
  const frame = bounds(
    rooms.flatMap((room) => room.points.map((p) => relativePoint(p, room))),
  );
  const taken = new Set(rooms.map((r) => r.name));
  let name = "Oda " + (rooms.length + 1);
  for (let i = rooms.length + 2; taken.has(name); i++) name = "Oda " + i;
  const room = blankRoom(
    rooms.length ? name : "Salon",
    400,
    350,
    frame.maxX,
    frame.minY,
  );
  return { ...room, points: [] as Point[] };
}

export function relativePoint(
  p: Point,
  source: Point,
  origin: Point = { x: 0, y: 0 },
): Point {
  return { x: p.x + (source.x - origin.x), y: p.y + (source.y - origin.y) };
}

// Preserve the coordinates of the shared plan when changing from drawing
// coordinates to a room's own axes. Only new rooms acquire a new local origin.
export function localize(room: Room, first = false): Room {
  const { minX, minY } = bounds(room.points);
  const local = (p: Point) => ({
    x: precision(p.x - minX),
    y: precision(p.y - minY),
  });
  return {
    ...room,
    x: first ? 0 : precision(room.x + minX),
    y: first ? 0 : precision(room.y + minY),
    points: room.points.map(local),
    items: room.items.map((item) => ({
      ...item,
      x: item.x - minX,
      y: item.y - minY,
    })),
  };
}

export function startPlan(room: Room, neighbors: Room[] = [], fromId?: string) {
  const rooms = neighbors.some((r) => r.id === room.id)
    ? neighbors
    : [...neighbors, room];
  return {
    rooms,
    fromId,
    index: rooms.findIndex((r) => r.id === room.id),
    points: room.points,
    doorOutline: room.points,
    tail: [] as Point[],
    height: room.height,
    open: room.points.length === 0,
  };
}
export type Sketch = ReturnType<typeof startPlan>;

export function snapToPlan(
  raw: Point,
  gridPoint: Point,
  shapes: Point[][],
  radius: number,
  axis?: "x" | "y",
) {
  // A corner takes priority over its adjacent walls, and never over the
  // drawing's right-angle constraint. Preserve exact fractional wall positions.
  const lock = (q: Point) =>
    axis === "x"
      ? { ...q, x: gridPoint.x }
      : axis === "y"
        ? { ...q, y: gridPoint.y }
        : q;
  const pos = lock(raw);
  let best = gridPoint;
  let closest = radius;
  for (const polygon of shapes)
    for (const p of polygon) {
      const d = distance(p, pos);
      if (d < closest && (!axis || Math.abs(p[axis] - pos[axis]) < 1e-6)) {
        closest = d;
        best = lock(p);
      }
    }
  if (best !== gridPoint) return best;
  for (const polygon of shapes)
    for (const [i, a] of polygon.entries()) {
      const b = polygon[(i + 1) % polygon.length],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const t =
        axis === "x"
          ? (pos.x - a.x) / dx
          : axis === "y"
            ? (pos.y - a.y) / dy
            : ((pos.x - a.x) * dx + (pos.y - a.y) * dy) / (dx * dx + dy * dy);
      if (!(t >= 0 && t <= 1)) continue;
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = distance(q, pos);
      if (d >= closest) continue;
      if (dx === 0)
        q.y = Math.max(
          Math.min(a.y, b.y),
          Math.min(Math.max(a.y, b.y), gridPoint.y),
        );
      if (dy === 0)
        q.x = Math.max(
          Math.min(a.x, b.x),
          Math.min(Math.max(a.x, b.x), gridPoint.x),
        );
      best = lock(q);
      closest = d;
    }
  return best;
}

// Locate a label in a wide interior strip, even when the room is L-shaped.
export function labelPoint(points: Point[]) {
  const frame = bounds(points);
  let best = {
      x: frame.minX + frame.w / 2,
      y: frame.minY + frame.d / 2,
      width: 0,
    },
    score = 0;
  for (const fraction of [0.5, 0.36, 0.64, 0.24, 0.76, 0.14, 0.86]) {
    const y = frame.minY + frame.d * fraction;
    const intersections: number[] = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      if (a.y > y !== b.y > y)
        intersections.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    });
    intersections.sort((a, b) => a - b);
    for (let j = 0; j < intersections.length - 1; j += 2) {
      const width = intersections[j + 1] - intersections[j];
      const rank = width * (1 - Math.abs(fraction - 0.5));
      if (rank > score) {
        score = rank;
        best = { x: intersections[j] + width / 2, y, width };
      }
    }
  }
  return best;
}
