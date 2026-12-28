import { it, expect } from "vitest";
import { blankRoom, createItem as item } from "../src/catalog";
import {
  placementError,
  footprint,
  sharedDoors,
  snapToWall,
  roomError,
  findSpot,
  doorWarning,
  inside,
} from "../src/geometry";
import { parseProject } from "../src/validation";
import { daire } from "../src/daire";
import { diningKinds } from "../src/dining";
import { diningFit } from "../src/diningFit";
import { makeModel } from "../src/models";
import { Mesh } from "three";
import { remove } from "../src/interior";
import { startDoor, doorPreview } from "../src/planDoorsMath";
const read = (file: unknown) => parseProject(JSON.stringify(file));
it("keeps parked models, finishes and custom components across export", () => {
  const p = daire();
  const staged = item("roundDining", 300, 150, {
    parts: { seat: "#da739c" },
    legMaterial: "metal",
    topMaterial: "porcelain",
  });
  p.staged = [staged];
  for (const finish of ["tile", "stone", "herringbone", "laminate"] as const) {
    p.rooms[1].finish = finish;
    expect(read(p)).toStrictEqual(p);
  }
  for (const bad of [
    { id: p.rooms[0].id },
    { locked: true },
    { parts: { seat: "green" } },
    { parts: { constructor: "#ffffff" } },
    { legMaterial: "porcelain" },
    { topMaterial: "plastic" },
  ]) {
    expect(() => read({ ...p, staged: [{ ...staged, ...bad }] })).toThrow();
  }
});
it("only upgrades the exact former kitchen group and leaves rearranged chairs alone", () => {
  const p = daire();
  const r = p.rooms[3];
  const table = item("roundTable", 176, 117, {
    w: 105,
    d: 105,
    color: "#be8a5c",
    name: "Yuvarlak yemek masası",
  });
  const chairs = [45, 135, 225, 315].map((angle) =>
    item(
      "chair",
      176 + Math.sin((angle * Math.PI) / 180) * 79,
      117 - Math.cos((angle * Math.PI) / 180) * 79,
      { w: 43, d: 46, angle, color: "#a67651" },
    ),
  );
  r.items = r.items
    .filter((i) => i.kind !== "roundDining")
    .concat(table, ...chairs);
  const converted = read(p).rooms[3].items;
  expect(converted.filter((i) => i.kind === "chair")).toHaveLength(0);
  expect(converted.find((i) => i.id === table.id)).toMatchObject({
    kind: "roundDining",
    w: 144,
    d: 144,
  });
  chairs[0].x++;
  expect(read(p)).toEqual(p);
  chairs[0].x--;
  chairs[0].parts = { legs: "#da739c" };
  expect(read(p)).toEqual(p);
});
it("prevents blocking an exterior balcony slider and never connects another room", () => {
  const a = blankRoom(),
    b = blankRoom("Yan oda", 400, 350, 400, 0);
  const sliding = doorPreview(a, startDoor(a, 1, undefined, "balcony")).item;
  expect(placementError(sliding, a, [a, b])).toContain("dış duvar");
  const valid = findSpot(sliding, a, [a, b])!;
  expect(valid.angle).not.toBe(sliding.angle);
  expect(placementError(valid, a, [a, b])).toBeNull();
  a.items = [sliding];
  expect(sharedDoors(b, [a, b])).toEqual([]);
  expect(roomError(b, [a, b])).toContain("balkon");
  expect(() => read({ name: "Ev", rooms: [a, b] })).toThrow(/balkon/i);
  b.y = 310;
  expect(roomError(b, [a, b])).toBeNull();
  const object = item("chair", 340, 170);
  expect(doorWarning(object, a)).toBeFalsy();
  expect(snapToWall(sliding, a).angle).toBe(90);
});
it.each(["runner", "roundRug"] as const)(
  "layers furniture over a thin %s only",
  (kind) => {
    const r = blankRoom();
    const rug = item(kind, 180, 175);
    r.items = [rug];
    expect(placementError(item("bench", 180, 175), r)).toBeNull();
    expect(placementError(item("rug", 180, 175), r)).toBeTruthy();
    rug.h = 6;
    expect(placementError(item("bench", 180, 175), r)).toBeTruthy();
  },
);
it("fits the mirrored chaise without reserving the open corner", () => {
  const r = blankRoom();
  const l = item("cornerRight", 200, 180);
  r.items = [l];
  expect(placementError(item("column", 120, 230), r)).toBeNull();
  expect(placementError(item("column", 300, 230), r)).toBeTruthy();
});
it("a table reserves the chair backs and clears unused corners", () => {
  const r = blankRoom("Mutfak", 500, 500);
  r.items = [item("roundDining", 250, 250)];
  expect(
    placementError(item("column", 323, 323, { w: 12, d: 12 }), r),
  ).toBeNull();
  expect(
    placementError(item("column", 250, 330, { w: 12, d: 12 }), r),
  ).toBeTruthy();
});
it.each(diningKinds)(
  "all vertices of %s remain within the reserved area",
  (kind) => {
    const t = item(kind);
    const fit = diningFit(t);
    expect(fit.outline.length).toBeGreaterThan(5);
    const hull = footprint(t).map((p) => ({
      x: p.x * 1.00001,
      y: p.y * 1.00001,
    }));
    const m = makeModel(t);
    for (const mesh of m.children) {
      if (!(mesh instanceof Mesh)) continue;
      const attr = mesh.geometry.attributes.position;
      let missed = 0;
      for (let j = 0; j < attr.count; j++)
        if (!inside({ x: attr.getX(j), y: attr.getZ(j) }, hull)) missed++;
      expect(missed).toBe(0);
    }
    remove(m);
  },
);

import { isCircular, dimensions, sizeLabel } from "../src/measurements";
it.each([
  "roundDining",
  "roundRug",
  "roundCoffee",
  "roundTable",
  "plant",
  "pouf",
  "lamp",
] as const)("edits %s by its real radius and preserves both axes", (kind) => {
  const original = item(kind, 250, 250);
  const scale = kind === "roundDining";
  const patch = dimensions(original, scale).resize("w", 2 * 52.75);
  const edited = { ...original, ...patch };
  expect(isCircular(edited)).toBe(true);
  expect(edited.w).toBe(edited.d);
  expect(dimensions(edited, scale).w).toBeCloseTo(105.5, 6);
  expect(sizeLabel(edited)).toContain("Ø 105,5");
  const r = blankRoom("Oda", 500, 500);
  r.items = [edited];
  expect(read({ name: "Ölçü", rooms: [r] }).rooms[0].items[0]).toEqual(edited);
  const oval = { ...edited, d: edited.d + 10 };
  expect(isCircular(oval)).toBe(false);
  expect(dimensions(oval).resize("w", 90)).toEqual({ w: 90 });
});
