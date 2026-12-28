import { expect, it } from "vitest";
import { daire } from "../src/daire";
import { applySurfaces, surfaceSelection } from "../src/surfaces";

it("treats parquet as a finish even though its key is undefined", () => {
  const { rooms } = daire();
  const mixed = surfaceSelection(rooms);
  expect(mixed).toMatchObject({
    mixedFinish: true,
    materialCount: 2,
    floor: undefined,
    wall: undefined,
  });
  const same = applySurfaces(rooms, undefined, { finish: undefined });
  expect(surfaceSelection(same)).toMatchObject({
    mixedFinish: false,
    finish: undefined,
    materialCount: 1,
    floor: undefined,
  });
  expect(same.every((r) => r.finish === undefined)).toBe(true);
  expect(same.map((r) => r.floor)).toEqual(rooms.map((r) => r.floor));
});
it("a shared color preserves the different finishes, walls, furniture and layout", () => {
  const { rooms } = daire();
  const updated = applySurfaces(rooms, undefined, { floor: "#123abc" });
  expect(updated).toEqual(rooms.map((r) => ({ ...r, floor: "#123abc" })));
  expect(surfaceSelection(updated)).toMatchObject({
    mixedFinish: true,
    colorCount: 1,
    floor: "#123abc",
    wall: undefined,
  });
  expect(applySurfaces(updated, undefined, { floor: "#123ABC" })).toBe(updated);
});
it("only edits the exact room, never another room with the same name", () => {
  const { rooms } = daire();
  rooms[1].name = rooms[0].name;
  const next = applySurfaces(rooms, rooms[1].id, { wall: "#207a73" });
  expect(next[0]).toBe(rooms[0]);
  expect(next[1]).toEqual({ ...rooms[1], wall: "#207a73" });
  expect(next.slice(2)).toEqual(rooms.slice(2));
  expect(applySurfaces(rooms, "missing", { floor: "#222222" })).toBe(rooms);
});
