import { ellipseKind, isCircular } from "./measurements";
import { isDining } from "./dining";
import type { ResizeHandle } from "./furnitureResize";
import { turnArrow, turnCursor } from "./furnitureRotation";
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
  point: Point;
  cursor: string;
  radius: number;
} & (
  | { handle: ResizeHandle }
  | { handle?: undefined; corner: Point; arrow: string }
);

const unit = (x: number, y: number) => {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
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
  // Use the outward bisector of the two *projected* sides. For a long
  // sofa or an oblique camera, the diagonal can be almost parallel to a
  // side. Keep the rotation target outside both resize handles.
  if (!active)
    for (const handle of corners) {
      const k = ellipse ? Math.SQRT1_2 : 1;
      const edge = at((k * handle.x * item.w) / 2, (k * handle.y * item.d) / 2);
      const a = at(handle.x, 0),
        b = at(0, handle.y);
      const u = unit(a.x - center.x, a.y - center.y);
      const v = unit(b.x - center.x, b.y - center.y);
      const outward = unit(u.x + v.x, u.y + v.y);
      const gap = Math.max(0, 18 - distance(center, edge));
      const corner = {
        x: edge.x + gap * outward.x,
        y: edge.y + gap * outward.y,
      };
      const point = {
        x: corner.x + 16 * outward.x,
        y: corner.y + 16 * outward.y,
      };
      const arrow = turnArrow(outward);
      grips.push({
        item,
        room,
        point,
        corner,
        arrow,
        cursor: turnCursor(arrow),
        radius: 12,
      });
    }
  return grips;
}

export function gripAt(grips: Grip[], p: Point, touch: boolean) {
  let best: Grip | undefined;
  let closest = Infinity;
  for (const grip of grips) {
    const d = distance(p, grip.point);
    if (grip.handle) {
      const r = touch ? 18 : grip.handle.x && grip.handle.y ? 7 : 9;
      if (d > r) continue;
    } else if (touch || best?.handle || distance(grip.corner, p) < 7) continue;
    if (d < closest && d <= grip.radius) {
      closest = d;
      best = grip;
    }
  }
  return best;
}

export function rotationHintAt(grips: Grip[], p: Point) {
  let best;
  let closest = 16;
  for (const grip of grips) {
    if (grip.handle) continue;
    const d = distance(grip.corner, p);
    if (d < closest) {
      best = grip;
      closest = d;
    }
  }
  return best;
}
