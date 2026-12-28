import { createItem, catalog } from "./catalog";
import { distance, precision } from "./drawing";
import { footprint, placementError } from "./geometry";
import type { Item, Point, Room } from "./types";
import { projectLimits } from "./validation";
import { wallFrame } from "./wallMath";

// Keep the text as typed so temporary values like "" and "80," can be edited.
export type DoorState = {
  item: Item;
  index: number;
  offset: string;
  width: string;
  height: string;
};

export const cm = (n: number) => String(precision(n)).replace(".", ",");
const decimal = (raw: string) =>
  /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw.trim())
    ? Number(raw.trim().replace(",", "."))
    : NaN;
const dimension = (n: number) => n >= 0.1 && n <= projectLimits.dimension;
const lengthAt = (room: Room, index: number) =>
  distance(room.points[index], room.points[(index + 1) % room.points.length]);

// Project onto finite segments. Retain the current wall at an exact corner.
function nearest(room: Room, point: Point, preferred: number) {
  let best = Infinity,
    index = preferred,
    along = 0;
  room.points.forEach((a, i) => {
    const b = room.points[(i + 1) % room.points.length];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t =
      ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy);
    const u = Math.max(0, Math.min(1, t));
    const gap = distance(point, { x: a.x + dx * u, y: a.y + dy * u });
    if (gap < best || (i === preferred && gap === best)) {
      best = gap;
      index = i;
      along = u * Math.hypot(dx, dy);
    }
  });
  return { index, along };
}

export function startDoor(
  room: Room,
  index: number,
  existing?: Item,
  kind: "door" | "balcony" = "door",
): DoorState {
  const item = existing ?? createItem(kind);
  if (!room.points[index]) index = 0;
  let offset = 0;
  if (existing) {
    // The back edge, unlike the center, is always on the owning wall.
    const [a, b] = footprint(item);
    const target = nearest(
      room,
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      index,
    );
    index = target.index;
    offset = target.along - item.w / 2;
  } else if (room.points.length) {
    offset = (lengthAt(room, index) - item.w) / 2;
  }
  return {
    item,
    index,
    offset: cm(Math.max(0, offset)),
    width: cm(item.w),
    height: cm(item.h),
  };
}

export function aimDoor(room: Room, state: DoorState, point: Point): DoorState {
  if (room.points.length < 3) return state;
  const { index, along } = nearest(room, point, state.index);
  const value = decimal(state.width);
  const w = dimension(value) ? value : state.item.w;
  const offset = Math.max(
    0,
    Math.min(lengthAt(room, index) - w, Math.round(along - w / 2)),
  );
  return { ...state, index, offset: cm(offset) };
}

export function changeDoorKind(
  room: Room,
  state: DoorState,
  kind: "door" | "balcony",
) {
  if (!room.items.some((i) => i.id === state.item.id))
    return startDoor(room, state.index, undefined, kind);
  const old = catalog.find((c) => c.kind === state.item.kind)!;
  const next = catalog.find((c) => c.kind === kind)!;
  // Retain the identity and dimensions of the existing opening. A balcony
  // door uses a different track depth and must still pass boundary checks.
  const item = {
    ...state.item,
    kind,
    d: next.d,
    name: state.item.name === old.name ? next.name : state.item.name,
    color: state.item.color === old.color ? next.color : state.item.color,
  };
  return { ...state, item };
}

export function doorMeasurements(room: Room, state: DoorState) {
  const length = room.points[state.index] ? lengthAt(room, state.index) : 0;
  const offset = decimal(state.offset),
    width = decimal(state.width),
    height = decimal(state.height);
  const overrun = precision(offset + width) > precision(length);
  const invalid = {
    offset: !Number.isFinite(offset) || overrun,
    width: !dimension(width) || length < 0.1 || overrun,
    height: !dimension(height) || height + state.item.base > room.height,
  };
  const free = dimension(width) ? precision(length - width) : NaN;
  return { offset, width, height, length, free, invalid };
}

export function doorPreview(
  room: Room,
  state: DoorState,
): { item: Item; error: string | null } {
  const { index, item: source } = state;
  const { width, height, offset, length, invalid } = doorMeasurements(
    room,
    state,
  );
  if (room.points.length < 3 || !length)
    return { item: source, error: "Kapı eklemek için bir duvar seçin." };

  // Keep even an incomplete entry drawable. Only a valid preview may be saved.
  const wall = wallFrame(room.points, index);
  const w = Math.min(length, dimension(width) ? width : source.w);
  const h = dimension(height) ? height : source.h;
  // A diagonal wall may differ slightly from its length displayed in cm.
  const start = !Number.isFinite(offset)
    ? (length - w) / 2
    : precision(offset + w) >= precision(length)
      ? length - w
      : offset;
  const item = {
    ...source,
    ...wall.at(start + w / 2, source.d / 2),
    angle: ((Math.atan2(-wall.nx, wall.ny) * 180) / Math.PI + 360) % 360,
    w,
    h,
  };
  let error: string | null;
  if (source.locked) error = "Düzenlemek için önce kapının kilidini açın.";
  else if (!Number.isFinite(offset))
    error = "A noktasından uzaklık en az 0 cm olmalı.";
  else if (!dimension(width) || !dimension(height))
    error = "Genişlik ve yükseklik 0,1 ile 100.000 cm arasında olmalı.";
  else if (invalid.width)
    error = "Uzaklık ve kapı genişliğinin toplamı duvarı aşıyor.";
  else if (invalid.height) error = "Kapı tavanı aşıyor. Yüksekliği azaltın.";
  else if (
    room.items.length >= projectLimits.itemsPerRoom &&
    !room.items.some((other) => other.id === source.id)
  )
    error = "Eşya sınırına ulaşıldı. Kapı eklemek için bir eşya silin.";
  else error = placementError(item, room);
  return { item, error };
}
