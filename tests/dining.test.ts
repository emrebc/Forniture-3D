import { expect, it } from "vitest";
import { Box3, Color, Mesh, Vector3 } from "three";
import {
  diningKinds,
  diningLayout,
  diningParts,
  isDining,
} from "../src/dining";
import { createItem } from "../src/catalog";
import { inside } from "../src/geometry";
import { diningSet } from "../src/models/dining";
import { Builder } from "../src/models/builder";
import { remove } from "../src/interior";
import type { Item } from "../src/types";

function assemble(i: Item) {
  const b = new Builder();
  diningSet(b, i);
  return b.finish();
}

it("offers six distinct dining outlines without changing legacy single tables", () => {
  expect(isDining("roundTable")).toBe(false);
  expect(
    new Set(diningKinds.map((k) => JSON.stringify(diningLayout(k).rim))).size,
  ).toBe(6);
});

it.each(diningKinds)(
  "%s places every seat under its own place setting",
  (kind) => {
    const { rim, seats, outerW, outerD } = diningLayout(kind);
    expect(seats).toHaveLength(
      kind === "squareDining" || kind === "roundDining" ? 4 : 6,
    );
    for (const { x, y, angle, plateX, plateY } of seats) {
      expect(
        inside(
          { x: x - Math.sin(angle) * 12, y: y + Math.cos(angle) * 12 },
          rim,
        ),
      ).toBe(true);
      expect(
        inside(
          { x: x + Math.sin(angle) * 18, y: y - Math.cos(angle) * 18 },
          rim,
        ),
      ).toBe(false);
      for (let j = 0; j < 24; j++) {
        const a = (Math.PI * j) / 12;
        expect(
          inside(
            { x: plateX + 15 * Math.cos(a), y: plateY + 15 * Math.sin(a) },
            rim,
          ),
        ).toBe(true);
      }
    }
    const model = assemble(createItem(kind));
    const size = new Box3().setFromObject(model, true).getSize(new Vector3());
    expect(Math.abs(size.x - outerW)).toBeLessThan(4);
    expect(Math.abs(size.z - outerD)).toBeLessThan(5);
    remove(model);
  },
);

it.each(diningKinds)(
  "%s bakes every part swatch into the solid model",
  (kind) => {
    const i = createItem(kind);
    i.parts = Object.fromEntries(
      diningParts(i).map(({ key }, index) => [key, "#d33" + (301 + index)]),
    );
    const model = assemble(i);
    const palette = new Set<string>();
    for (const part of model.children) {
      if (!(part instanceof Mesh)) continue;
      const attr = part.geometry.attributes.color;
      const color = new Color();
      for (let k = 0; k < attr.count; k++)
        palette.add("#" + color.fromBufferAttribute(attr, k).getHexString());
    }
    for (const color of [i.color, ...Object.values(i.parts)])
      expect(palette.has(color)).toBe(true);
    remove(model);
  },
);

it("uses four reusable tabletop maps and keeps stone off the feet", () => {
  const maps = new Set();
  for (const topMaterial of [
    "oak",
    "walnut",
    "porcelain",
    "travertine",
  ] as const) {
    const model = assemble(
      createItem("ovalDining", 0, 0, {
        color: "#ff0000",
        topMaterial,
        legMaterial: "metal",
      }),
    );
    const slab = model.children.find((part) => {
      if (!(part instanceof Mesh)) return false;
      const attr = part.geometry.attributes.color;
      for (let k = 0; k < attr.count; k++)
        if (attr.getX(k) > 0.5 && !attr.getY(k) && !attr.getZ(k)) return true;
      return false;
    }) as Mesh;
    const stoneOrWood = slab.material as import("three").MeshStandardMaterial;
    expect(stoneOrWood.map?.userData.shared).toBe(true);
    slab.geometry.computeBoundingBox();
    if (topMaterial !== "oak")
      expect(slab.geometry.boundingBox?.min.y).toBeGreaterThan(70);
    maps.add(stoneOrWood.map);
    remove(model);
  }
  expect(maps.size).toBe(4);
});
