import { Buffer } from "node:buffer";
import { it, expect } from "vitest";
import { Mesh } from "three";
import { catalog, createItem, hasCounter } from "../src/catalog";
import { makeModel } from "../src/models";
import { partsFor } from "../src/parts";
import { furniture } from "../src/planSymbols";
import { modelParts } from "../src/modelParts";
import { remove } from "../src/interior";
import type { Item } from "../src/types";

function colorBuffer(i: Item) {
  const model = makeModel(i, !!i.decor);
  const buffers: Buffer[] = [];
  model.traverse((m) => {
    if (m instanceof Mesh)
      buffers.push(Buffer.from(m.geometry.attributes.color.array.buffer));
  });
  remove(model);
  return Buffer.concat(buffers);
}

const models = catalog.map(({ kind }) => createItem(kind));
it.each([
  ...models,
  createItem("bed", 0, 0, { w: 95 }),
  createItem("wardrobe", 0, 0, { doors: 0 }),
  createItem("kitchen", 0, 0, { doors: 0 }),
  ...(["coffee", "side", "nightstand"] as const).map((kind) =>
    createItem(kind, 0, 0, { decor: true }),
  ),
])("$name uses every editable color on the 3D mesh", (i) => {
  const parts = partsFor(i);
  if (i.kind !== "beam" && i.kind !== "column")
    expect(parts.length).toBeGreaterThan(0);
  expect(new Set(parts.map((p) => p.key)).size).toBe(parts.length);
  for (const part of parts) {
    expect(part.color, part.key).toMatch(/^#[0-9a-f]{6}$/i);
    expect(part.label.trim()).not.toBe("");
  }
  // Freeze inherited finishes so a main-color edit must affect its own geometry.
  const fixed = {
    ...i,
    parts: Object.fromEntries(parts.map((p) => [p.key, p.color])),
  };
  const original = colorBuffer(fixed);
  const highlight = "#fc04fe";
  expect(
    colorBuffer({ ...fixed, color: highlight }).equals(original),
    "main color",
  ).toBe(false);
  if (hasCounter(i.kind))
    expect(
      colorBuffer({ ...fixed, counter: highlight }).equals(original),
      "counter",
    ).toBe(false);
  for (const { key } of parts) {
    const changed = colorBuffer({
      ...fixed,
      parts: { ...fixed.parts, [key]: highlight },
    });
    expect(changed.equals(original), key).toBe(false);
  }
});

it("synchronizes inherited upholstery and only overrides edited parts", () => {
  const i = createItem("sectional", 0, 0, {
    color: "#012345",
    parts: { pillow1: "#fedcba" },
  });
  const p = Object.fromEntries(partsFor(i).map((p) => [p.key, p.color]));
  expect(p.pillow1).toBe("#fedcba");
  expect(p.pillow2).not.toBe(p.pillow1);
  expect(p.pillow3).not.toBe(p.pillow1);
  expect(p.seat).toBe(i.color);
  expect(p.back).toBe(i.color);
  expect(p.arms).toBe(i.color);
});

// Capture filled paths instead of relying on a browser's antialiasing.
it.each(models.filter((i) => modelParts(i).some((p) => p.key === "pillow1")))(
  "$name paints every individual pillow on its plan",
  (i) => {
    const pillows = modelParts(i).filter((p) =>
      /^(pillow|cushion)/.test(p.key),
    );
    const parts = Object.fromEntries(
      pillows.map((p, k) => [p.key, "#fb013" + k]),
    );
    const fills: string[] = [];
    const noop = () => {};
    const g = {
      fillStyle: "",
      translate: noop,
      rotate: noop,
      scale: noop,
      save: noop,
      restore: noop,
      beginPath: noop,
      roundRect: noop,
      ellipse: noop,
      stroke: noop,
      moveTo: noop,
      lineTo: noop,
      fill() {
        fills.push(this.fillStyle);
      },
    };
    furniture(g as unknown as CanvasRenderingContext2D, { ...i, parts }, 1);
    for (const color of Object.values(parts)) expect(fills).toContain(color);
  },
);
