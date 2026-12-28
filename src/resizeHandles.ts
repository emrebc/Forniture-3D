import { ellipseKind, isCircular } from "./measurements";
import { isDining } from "./dining";
import type { ResizeHandle } from "./furnitureResize";
import type { Item, Point, Room } from "./types";

const corners: ResizeHandle[] = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];
const sides: ResizeHandle[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export type Grip = {
  item: Item;
  room: Room;
  handle: ResizeHandle;
  point: Point;
  cursor: string;
  radius: number;
};

// Project grips on the top of the selection, using the same orthographic
// camera as the mesh. The drawn points also define the pointer hit areas.
export function drawGrips(
  g: CanvasRenderingContext2D,
  item: Item,
  room: Room,
  project: (p: Point, height: number) => Point,
  color: string,
  raised: boolean,
  active?: ResizeHandle,
) {
  const angle = (item.angle * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  function at(x: number, y: number) {
    return project(
      {
        x: room.x + item.x + c * x - s * y,
        y: room.y + item.y + s * x + c * y,
      },
      item.base + item.h,
    );
  }
  const center = at(0, 0);
  const point = (h: ResizeHandle) => at((h.x * item.w) / 2, (h.y * item.d) / 2);
  const ellipse = isCircular(item) || ellipseKind(item.kind);
  const irregular =
    isDining(item.kind) ||
    item.kind === "cornerRight" ||
    item.kind === "sectional";
  const grips: Grip[] = [];
  g.save();
  if (!ellipse && (raised || irregular)) {
    g.beginPath();
    corners
      .map(point)
      .forEach(({ x, y }, j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.lineWidth = 1.3;
    g.strokeStyle = color;
    if (irregular) g.setLineDash([4, 4]);
    g.stroke();
    g.setLineDash([]);
  }
  const compact = sides.some((h) => distance(center, point(h)) < 12);
  const handles = active
    ? [active]
    : ellipse || compact
      ? sides
      : [...corners, ...sides];
  for (const handle of handles) {
    const edge = point(handle);
    const span = distance(center, edge);
    const d = Math.max(18, span);
    const p =
      span < d
        ? {
            x: center.x + ((edge.x - center.x) * d) / span,
            y: center.y + ((edge.y - center.y) * d) / span,
          }
        : edge;
    // Don't cover a small object's move target, or draw overlapping grips
    // in the foreshortened axis of a near-horizontal view.
    if (!active && grips.some((q) => distance(p, q.point) < 15)) continue;
    if (p !== edge) {
      g.beginPath();
      g.moveTo(edge.x, edge.y);
      g.lineTo(p.x, p.y);
      g.strokeStyle = color;
      g.lineWidth = 1.25;
      g.stroke();
    }
    const direction = at(handle.x, handle.y);
    const angle = Math.atan2(direction.y - center.y, direction.x - center.x);
    const cursor =
      ["ew", "nwse", "ns", "nesw"][
        (Math.round((angle * 4) / Math.PI) + 4) % 4
      ] + "-resize";
    grips.push({ item, room, handle, point: p, cursor, radius: d * 0.62 });
    const corner = !!(handle.x && handle.y);
    const r = active ? 5.5 : 4.5;
    g.beginPath();
    if (corner) g.roundRect(p.x - r, p.y - r, 2 * r, 2 * r, 2);
    else g.arc(p.x, p.y, r, 0, 2 * Math.PI);
    g.lineWidth = 3.5;
    g.strokeStyle = "#ffffffcb";
    g.stroke();
    g.fillStyle = active ? color : "#fff";
    g.fill();
    g.lineWidth = 1.75;
    g.strokeStyle = color;
    g.stroke();
  }
  g.restore();
  return grips;
}

export function gripAt(grips: Grip[], p: Point, touch: boolean) {
  let best: Grip | undefined;
  let closest = touch ? 18 : 9;
  for (const grip of grips) {
    const d = distance(p, grip.point);
    if (d <= closest && d <= grip.radius) {
      closest = d;
      best = grip;
    }
  }
  return best;
}
