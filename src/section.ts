import type { Item, Room, Point } from "./types";
import { edges, world } from "./interior";
import { footprint } from "./geometry";

type Edge = ReturnType<typeof edges>[number];
const eps = 0.0001;
function interval(edge: Edge, p: Point, q: Point) {
  const { nx, ny, len } = edge;
  const signed = (pt: Point) => (pt.x - edge.p.x) * nx + (pt.y - edge.p.y) * ny;
  if (Math.abs(signed(p)) > eps || Math.abs(signed(q)) > eps) return;
  const along = (pt: Point) =>
    ((pt.x - edge.p.x) * (edge.q.x - edge.p.x) +
      (pt.y - edge.p.y) * (edge.q.y - edge.p.y)) /
    len;
  const a = along(p),
    b = along(q);
  const start = Math.max(0, Math.min(a, b)),
    end = Math.min(len, Math.max(a, b));
  return start + eps < end ? { start, end } : undefined;
}

export type Cut = { start: number; end: number; opening: boolean }[];
// Return the low wall spans in local centimetres, including real openings.
// No geometry or stored dimensions are changed when toggling the view.
export function planSection(room: Room, rooms: Room[], reverse: Item[]) {
  const other = rooms
    .filter((r) => r.id !== room.id)
    .flatMap((r) => edges(world(r)));
  const doors = [...room.items.filter((i) => i.kind === "door"), ...reverse];
  const local = edges(room.points);
  const walls = edges(world(room)).map((e, j): Cut | null => {
    if (
      !other.some(
        (o) => e.nx * o.nx + e.ny * o.ny < -0.999999 && interval(e, o.p, o.q),
      )
    )
      return null;
    const spans: Cut = [];
    const openings = doors
      .flatMap((i) => {
        const [a, b] = footprint(i);
        const at = interval(local[j], a, b);
        return at ? [at] : [];
      })
      .sort((a, b) => a.start - b.start);
    let start = 0;
    for (const gap of openings) {
      if (gap.start > start + eps)
        spans.push({ start, end: gap.start, opening: false });
      if (gap.end > start + eps)
        spans.push({
          start: Math.max(start, gap.start),
          end: gap.end,
          opening: true,
        });
      start = Math.max(start, gap.end);
    }
    if (e.len > start + eps) spans.push({ start, end: e.len, opening: false });
    return spans;
  });
  const clipped = (i: Item) => {
    const [a, b] = footprint(i);
    return local.some((e, j) => walls[j] && interval(e, a, b));
  };
  return { walls, clipped };
}
