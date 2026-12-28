import { it, expect } from "vitest";
import { Box3, Vector3, Mesh } from "three";
import { catalog, createItem } from "../src/catalog";
import { makeModel } from "../src/models";
import { overallHeight } from "../src/decor";
import { remove } from "../src/interior";

it.each(catalog)("$name follows edited width, depth and height", (p) => {
  const i = createItem(p.kind, 0, 0, {
    w: p.w * 1.25,
    d: p.d * 0.8,
    h: p.h * 1.17,
  });
  const model = makeModel(i);
  const box = new Box3().setFromObject(model, true);
  const size = box.getSize(new Vector3());
  expect(box.min.y).toBeCloseTo(0, 3);
  expect(size.x).toBeCloseTo(i.w, 3);
  expect(size.y).toBeCloseTo(i.h, 3);
  expect(size.z).toBeCloseTo(i.d, 3);
  remove(model);
});
it("door count changes the actual cabinet mesh", () => {
  for (const kind of ["wardrobe", "kitchen", "cabinet"] as const) {
    const vertices = (n: number) => {
      const model = makeModel(createItem(kind, 0, 0, { doors: n }));
      let result = 0;
      model.traverse((part) => {
        if (part instanceof Mesh)
          result += part.geometry.attributes.position.count;
      });
      remove(model);
      return result;
    };
    expect(vertices(7)).toBeGreaterThan(vertices(3));
  }
});
it("decorative meshes stay inside their reserved vertical envelope", () => {
  for (const kind of ["coffee", "side", "nightstand"] as const) {
    const i = createItem(kind, 0, 0, { decor: true });
    const model = makeModel(i, true);
    const bounds = new Box3().setFromObject(model, true);
    expect(bounds.max.y).toBeLessThanOrEqual(overallHeight(i));
    remove(model);
  }
});
