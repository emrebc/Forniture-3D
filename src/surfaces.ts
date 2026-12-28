import type { Room } from "./types";

export type SurfacePatch = Partial<Pick<Room, "wall" | "finish" | "floor">>;

// A missing finish represents parquet. Track mixed materials separately.
export function surfaceSelection(rooms: Room[]) {
  const materials = new Set(rooms.map((r) => r.finish));
  const floors = new Set(rooms.map((r) => r.floor.toLowerCase()));
  const walls = new Set(rooms.map((r) => r.wall.toLowerCase()));
  const samples = new Map<string, Room>();
  for (const r of rooms) samples.set(r.finish + ":" + r.floor.toLowerCase(), r);
  return {
    wall: walls.size === 1 ? rooms[0].wall.toLowerCase() : undefined,
    floor: floors.size === 1 ? rooms[0].floor.toLowerCase() : undefined,
    finish: materials.size === 1 ? rooms[0].finish : undefined,
    mixedFinish: materials.size > 1,
    samples: Array.from(samples.values()),
    materialCount: materials.size,
    colorCount: floors.size,
  };
}

// One room or the whole house, always returned as a single history entry.
// A tint change leaves the material and the other surface untouched.
export function applySurfaces(
  rooms: Room[],
  roomId: string | undefined,
  patch: SurfacePatch,
) {
  let changed = false;
  const next = rooms.map((r) => {
    if (roomId !== undefined && r.id !== roomId) return r;
    const edited = { ...r, ...patch };
    if (
      r.finish === edited.finish &&
      r.floor.toLowerCase() === edited.floor.toLowerCase() &&
      r.wall.toLowerCase() === edited.wall.toLowerCase()
    )
      return r;
    changed = true;
    return edited;
  });
  return changed ? next : rooms;
}
