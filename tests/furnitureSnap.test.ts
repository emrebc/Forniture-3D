import { expect, it } from "vitest";
import { blankRoom, createItem } from "../src/catalog";
import { footprint, placementError } from "../src/geometry";
import { snapFurniture, snapGap } from "../src/furnitureSnap";
import type { Item } from "../src/types";

const box = (x: number, y: number, w = 80, d = 60) =>
  createItem("cabinet", x, y, { w, d });
const roomWith = (...items: Item[]) => ({
  ...blankRoom("Oda", 600, 500, 75, 150),
  items,
});
function snap(item: Item, ...fixed: Item[]) {
  const room = roomWith(...fixed);
  const hit = snapFurniture(item, room, [room], 1);
  if (hit) expect(placementError(hit.i, room, [room])).toBeNull();
  return hit;
}
it.each([
  [284, 205, 280.1, 200],
  [117, 197, 119.9, 200],
  [204, 263, 200, 260.1],
  [196, 137, 200, 139.9],
  [278, 198, 280.1, 200],
])("matches flush endpoints from (%s, %s) without touching", (x, y, a, b) => {
  const item = box(x, y);
  const fixed = { ...box(200, 200), locked: true };
  const hit = snap(item, fixed);
  expect(hit?.guide.kind).toBe("ends");
  expect(hit?.i).toEqual({ ...item, x: a, y: b });
  expect(item).toMatchObject({ x, y });
  expect(fixed).toMatchObject({ x: 200, y: 200 });
});
it("uses the nearer end for unequal lengths, but lets an edge slide past the middle", () => {
  const target = box(200, 200, 80, 140);
  expect(snap(box(283, 163), target)?.i).toMatchObject({ x: 280.1, y: 160 });
  expect(snap(box(283, 238), target)?.i).toMatchObject({ x: 280.1, y: 240 });
  const hit = snap(box(283, 221), target);
  expect(hit?.i).toMatchObject({ x: 280.1, y: 221 });
  expect(hit?.guide).toMatchObject({
    kind: "edge",
    a: { x: 315, y: 341 },
    b: { x: 315, y: 401 },
  });
});
it.each([15, 37, 90, 119, 185, 270, 333])(
  "uses the actual edge at %i degrees",
  (angle) => {
    const t = (angle * Math.PI) / 180;
    const fixed = { ...box(260, 230), angle };
    const moving = {
      ...box(260 + 83 * Math.cos(t), 230 + 83 * Math.sin(t)),
      angle,
    };
    const hit = snap(moving, fixed)!;
    expect(hit.guide.kind).toBe("ends");
    expect(hit.i.angle).toBe(angle);
    expect(hit.i.x).toBeCloseTo(260 + 80.1 * Math.cos(t), 6);
    expect(hit.i.y).toBeCloseTo(230 + 80.1 * Math.sin(t), 6);
  },
);
it("matches a perpendicular end and two separated corners", () => {
  const fixed = box(200, 200);
  expect(snap({ ...box(274, 205, 60, 60), angle: 90 }, fixed)?.i).toMatchObject(
    { x: 270.1, y: 200 },
  );
  const corner = snap(box(283, 264), fixed)!;
  expect(corner.guide.kind).toBe("point");
  expect(Math.hypot(corner.i.x - 280, corner.i.y - 260)).toBeCloseTo(snapGap);
});
it.each(["sectional", "cornerRight"] as const)(
  "uses the return of %s and keeps the open area usable",
  (kind) => {
    const sofa = createItem(kind, 280, 200, { w: 300, d: 200 });
    const dir = kind === "sectional" ? 1 : -1;
    const hit = snap(box(280 - 18 * dir, 247, 40, 40), sofa);
    expect(hit?.i.x).toBeCloseTo(280 + dir * (-42 + 20.1));
    expect(hit?.i.y).toBeCloseTo(247);
  },
);
it("respects vertical layers, rugs, structural tools, self and distance limits", () => {
  const moving = box(283, 200);
  const fixed = box(200, 200);
  for (const i of [
    { ...fixed, id: moving.id },
    { ...fixed, base: 160 },
    createItem("rug", 200, 200, { w: 80, d: 60 }),
    { ...fixed, kind: "door" as const },
    { ...fixed, kind: "beam" as const },
  ])
    expect(snap(moving, i)).toBeUndefined();
  expect(snap(box(302, 200), fixed)).toBeUndefined();
  const r = roomWith(fixed);
  expect(snapFurniture(moving, r, [r], 5)).toBeUndefined();
  expect(snapFurniture(box(295, 200), r, [r], 0.12)).toBeUndefined();
});
it("rejects a snap that crosses a wall or another solid and does not rescue deep overlaps", () => {
  expect(snap(box(558, 200), box(480, 200))).toBeUndefined();
  expect(snap(box(240, 200), box(200, 200))).toBeUndefined();
  expect(
    snap(box(280, 200), box(200, 200), box(310, 200, 30, 38)),
  ).toBeUndefined();
});
it("handles a round lamp against a cabinet and a second round item in either order", () => {
  const lamp = createItem("lamp", 265, 200, { w: 40, d: 40 });
  expect(snap(lamp, box(200, 200))?.i.x).toBeCloseTo(260.1);
  expect(snap(box(200, 200), lamp)?.i.x).toBeCloseTo(204.9);
  expect(
    snap(lamp, createItem("pouf", 220, 200, { w: 40, d: 40 }))?.i.x,
  ).toBeCloseTo(260.1);
});
it("keeps a tilted corner tangential to a cabinet face", () => {
  const block = { ...box(284, 200, 60, 60), angle: 45 };
  const fixed = box(200, 200);
  const hit = snap(block, fixed)!;
  expect(Math.min(...footprint(hit.i).map((p) => p.x))).toBeCloseTo(240.1);
});
it.each(["sectional", "cornerRight"] as const)(
  "fits inside the elbow of %s while clearing both faces",
  (kind) => {
    const sofa = createItem(kind, 280, 200, { w: 300, d: 200 });
    const dir = kind === "sectional" ? 1 : -1;
    const hit = snap(box(280 - 25 * dir, 223, 40, 40), sofa);
    expect(hit?.i.x).toBeCloseTo(280 + dir * (-42 + 20.1));
    expect(hit?.i.y).toBeCloseTo(226.1);
  },
);
it("holds two near-diagonal tips even after the pointer passes the corner", () => {
  const hit = snap(box(278, 258), box(200, 200))!;
  expect(hit.guide.kind).toBe("point");
  expect(Math.hypot(hit.i.x - 280, hit.i.y - 260)).toBeCloseTo(snapGap);
});
