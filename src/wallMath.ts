import { distance, indent, orientation, precision } from "./drawing";
import { area, roomError, snapToWall, inside } from "./geometry";
import type { Item, Point, Room } from "./types";
import { projectLimits } from "./validation";

export type WallMode = "beam" | "projection" | "recess";
export type WallDetailSpec = {
  mode: WallMode;
  index: number;
  offset: number;
  width: number;
  depth: number;
  drop: number;
};

// A and B follow the original drawing order, even on counterclockwise plans.
export function wallFrame(points: Point[], index: number) {
  const a = points[index],
    b = points[(index + 1) % points.length];
  const length = distance(a, b),
    side = orientation(points);
  const ux = (b.x - a.x) / length,
    uy = (b.y - a.y) / length;
  const nx = -uy * side,
    ny = ux * side;
  const at = (along: number, inward = 0) => ({
    x: a.x + ux * along + nx * inward,
    y: a.y + uy * along + ny * inward,
  });
  return { a, b, length, nx, ny, at };
}

export function wallPreview(
  room: Room,
  rooms: Room[],
  { mode, index, offset, width, depth, drop }: WallDetailSpec,
  beam: Item,
) {
  const invalid = (error: string) => ({
    next: room,
    patch: [] as Point[],
    error,
  });
  const wall = wallFrame(room.points, index);
  const dimension = (n: number) => n >= 0.1 && n <= projectLimits.dimension;
  if (
    !(offset >= 0 && Number.isFinite(offset)) ||
    !dimension(width) ||
    !dimension(depth)
  )
    return invalid(
      "Uzaklık en az 0 cm, uzunluk ve derinlik en az 0,1 cm olmalı.",
    );
  if (mode === "beam" && (!dimension(drop) || drop >= room.height))
    return invalid(
      "Tavandan sarkma en az 0,1 cm ve oda yüksekliğinden az olmalı.",
    );
  // An oblique wall can be slightly longer or shorter than its displayed length.
  const remainder = precision(wall.length) - precision(offset + width);
  if (remainder < 0 || offset >= wall.length)
    return invalid("Uzaklık ile uzunluk toplamı seçili duvarı aşıyor.");
  if (Math.abs(remainder) < 1e-6) width = wall.length - offset;
  const inward = mode !== "recess";
  const d = inward ? depth : -depth;
  const patch = [
    wall.at(offset),
    wall.at(offset + width),
    wall.at(offset + width, d),
    wall.at(offset, d),
  ];
  const next = { ...room };
  if (mode === "beam") {
    if (
      room.items.length >= projectLimits.itemsPerRoom ||
      rooms.reduce((n, r) => n + r.items.length, 0) >= projectLimits.itemsTotal
    )
      return invalid(
        "Eşya sınırına ulaşıldı. Kiriş eklemek için bir eşya silin.",
      );
    const item = {
      ...beam,
      ...wall.at(offset + width / 2, depth / 2),
      angle: ((Math.atan2(-wall.nx, wall.ny) * 180) / Math.PI + 360) % 360,
      w: width,
      d: depth,
      h: drop,
      base: room.height - drop,
    };
    next.items = [...room.items, item];
    const crossesA = !inside(patch[3], room.points),
      crossesB = !inside(patch[2], room.points);
    if (crossesA || crossesB) {
      const tip =
        crossesA && crossesB
          ? "İki uçtan da pay bırakın veya derinliği azaltın."
          : crossesA
            ? "A’dan uzaklığı artırın veya derinliği azaltın."
            : "B ucundaki taşmayı önlemek için uzunluğu veya derinliği azaltın.";
      return { next, patch, error: "Kiriş oda sınırını aşıyor. " + tip };
    }
  } else {
    next.points = indent(room.points, index, { offset, width, depth, inward });
    if (next.points.length > projectLimits.points)
      return invalid("Bu düzenleme odadaki köşe sınırını aşıyor.");
    // Moving a whole wall beyond the opposite side can leave a simple but
    // inverted polygon. A projection must remove area and a recess must add it.
    if (
      orientation(next.points) !== orientation(room.points) ||
      (inward ? 1 : -1) * (area(room.points) - area(next.points)) <= 0
    )
      return invalid("Duvarın yönü değişiyor. Derinliği azaltın.");
    next.items = room.items.map((item) =>
      item.locked ? item : snapToWall(item, next),
    );
  }
  return { next, patch, error: roomError(next, rooms) };
}
