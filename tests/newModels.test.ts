import { Mesh } from "three";
import { expect, it } from "vitest";
import { createItem } from "../src/catalog";
import { remove } from "../src/interior";
import { makeModel } from "../src/models";
import type { Kind } from "../src/types";

function vertexCount(kind: Kind, doors: number) {
  const model = makeModel(createItem(kind, 0, 0, { doors }));
  let total = 0;
  model.traverse((part) => {
    if (part instanceof Mesh) total += part.geometry.attributes.position.count;
  });
  remove(model);
  return total;
}

it.each(["kitchen", "wardrobe"] as const)(
  "%s omits handles on the blind corner",
  (kind) => {
    expect(vertexCount(kind, 0)).toBeLessThan(vertexCount(kind, 1));
  },
);

it.each(["sinkUnit", "hobUnit"] as const)(
  "%s has adjustable doors and a counter flush with a standard 90 cm unit",
  (kind) => {
    expect(vertexCount(kind, 2)).toBeLessThan(vertexCount(kind, 4));
    // Pure red is used only by the customizable stone slab.
    const model = makeModel(createItem(kind, 0, 0, { counter: "#ff0000" }));
    let highest = -Infinity;
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const { position, color } = part.geometry.attributes;
      for (let k = 0; k < position.count; k++) {
        if (color.getX(k) > 0.5 && !color.getY(k) && !color.getZ(k))
          highest = Math.max(highest, position.getY(k));
      }
    });
    remove(model);
    expect(highest).toBeCloseTo(90, 3);
  },
);
