import { Buffer } from "node:buffer";
import { it, expect } from "vitest";
import { Mesh } from "three";
import { blankRoom, catalog, createItem, hasCounter } from "../src/catalog";
import { makeModel } from "../src/models";
import {
  editableFinishes,
  finishChange,
  partsFor,
  renderParts,
} from "../src/parts";
import { diningKinds } from "../src/dining";
import { parseProject } from "../src/validation";
import { furniture } from "../src/planSymbols";
import { modelParts, modelColors } from "../src/modelParts";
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
])("$name uses every stored color on the 3D mesh", (i) => {
  const parts = renderParts(i);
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
  expect(p.pillow3).toBeUndefined();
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
    if (["sofa", "sectional", "cornerRight"].includes(i.kind)) {
      expect(fills.filter((c) => c === parts.pillow1)).toHaveLength(2);
      expect(fills.filter((c) => c === parts.pillow2)).toHaveLength(1);
    }
  },
);

it.each(diningKinds)(
  "keeps only table and chair finishes editable for %s",
  (kind) => {
    expect(partsFor(createItem(kind)).map((p) => p.key)).toEqual([
      "legs",
      "chairFrame",
      "seat",
      "back",
    ]);
  },
);

it("omits props and hardware details while retaining upholstery, furniture and fixtures", () => {
  const keys = (kind: Item["kind"]) =>
    partsFor(createItem(kind, 0, 0, { decor: true })).map((p) => p.key);
  expect(keys("workstation")).toEqual(["legs"]);
  expect(keys("coffee")).toEqual(["shelf", "legs"]);
  expect(keys("shelf")).toEqual(["shelf"]);
  expect(keys("vanity")).toEqual(["legs", "drawers", "handles", "frame"]);
  expect(keys("tv")).toEqual(["doors", "slats", "shelf", "legs"]);
  expect(keys("sinkUnit")).toEqual([]);
  expect(keys("chester")).toEqual([
    "seat",
    "back",
    "arms",
    "pillow1",
    "pillow2",
    "legs",
  ]);
  expect(keys("ficus")).toEqual(["pot"]);
  expect(keys("art")).toEqual(["frame"]);
});

it("preserves hidden place settings through editing, export and rendering", () => {
  const r = blankRoom();
  const old = {
    plate: "#fddbfe",
    cutlery: "#db2424",
    placemat: "#764728",
    napkin: "#2e3699",
    bowl: "#118057",
  };
  const i = createItem("roundDining", 180, 170, { parts: old });
  r.items = [i];
  const loaded = parseProject(JSON.stringify({ name: "Mutfak", rooms: [r] }))
    .rooms[0].items[0];
  expect(loaded.parts).toEqual(old);
  expect(colorBuffer(loaded).equals(colorBuffer(i))).toBe(true);
  const next = { ...loaded, parts: { ...loaded.parts, legs: "#b69a55" } };
  expect(
    Object.fromEntries(renderParts(next).map((p) => [p.key, p.color])),
  ).toMatchObject({ ...old, legs: "#b69a55" });
  expect(partsFor(next).map((p) => p.key)).not.toContain("plate");
});

it.each(catalog.filter((entry) => hasCounter(entry.kind)))(
  "$name exposes only a countertop and a combined cabinet finish",
  ({ kind }) => {
    const i = createItem(kind, 0, 0, {
      parts: {
        handles: "#aa00cc",
        base: "#777777",
        ...(kind === "island" ? {} : { doors: "#ab3800" }),
      },
    });
    const options = editableFinishes(i);
    expect(options.map((o) => o.label)).toEqual(["Tezgâh üstü", "Dolaplar"]);
    expect(options[1].color).toBe(i.parts?.doors ?? i.color);
    const top = { ...i, counter: "#f1abab" };
    expect(top.parts).toEqual(i.parts);
    const changed = { ...top, ...finishChange(top, options[1], "#abc123") };
    expect(changed.counter).toBe(top.counter);
    expect(changed.parts).toEqual({ handles: "#aa00cc" });
    expect(changed.color).toBe("#abc123");
    if (kind !== "island")
      expect(modelParts(changed).find((p) => p.key === "doors")?.color).toBe(
        "#abc123",
      );
    expect(i.parts?.base).toBe("#777777");
  },
);
it("keeps the desk sides clear and offers only tabletop and leg finishes", () => {
  const desk = createItem("workstation");
  expect(editableFinishes(desk).map((p) => p.label)).toEqual([
    "Masa tablası",
    "Ayaklar",
  ]);
  const model = makeModel(desk);
  let overhang = 0;
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const pos = part.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      if (pos.getY(k) > 76.01)
        overhang = Math.max(overhang, Math.abs(pos.getX(k)));
    }
  });
  expect(overhang).toBeCloseTo(35, 1);
  remove(model);
});

it.each(["sofa", "sectional", "cornerRight"] as const)(
  "%s links both square pillows without losing a legacy color before the first edit",
  (kind) => {
    const old = createItem(kind, 0, 0, {
      parts: {
        pillow1: "#112233",
        pillow2: "#223344",
        pillow3: "#334455",
        back: "#556677",
      },
    });
    const pillows = editableFinishes(old).filter((p) =>
      p.key.startsWith("pillow"),
    );
    expect(pillows.map((p) => p.label)).toEqual([
      "Kare yastıklar",
      "Dikdörtgen yastık",
    ]);
    const rect = { ...old, ...finishChange(old, pillows[1], "#ba6010") };
    expect(modelColors(rect)).toMatchObject({
      pillow1: "#112233",
      pillow2: "#ba6010",
      pillow3: "#334455",
    });
    const pair = { ...rect, ...finishChange(rect, pillows[0], "#112233") };
    expect(pair.parts).toEqual({
      pillow1: "#112233",
      pillow2: "#ba6010",
      back: "#556677",
    });
    expect(modelColors(pair).pillow3).toBe("#112233");
    expect(colorBuffer(pair).equals(colorBuffer(rect))).toBe(false);
    expect(
      colorBuffer(pair).equals(
        colorBuffer({ ...pair, parts: { ...pair.parts, pillow3: "#112233" } }),
      ),
    ).toBe(true);
    const reset = { ...rect, ...finishChange(rect, pillows[0]) };
    expect(reset.parts).toEqual({ pillow2: "#ba6010", back: "#556677" });
    expect(modelColors(reset).pillow3).toBe(modelColors(reset).pillow1);
    expect(old.parts?.pillow3).toBe("#334455");
  },
);
it.each(["loveseat", "chester", "moduleSofa", "tuxSofa"] as const)(
  "%s keeps two independently editable side pillows",
  (kind) => {
    const i = createItem(kind);
    const options = editableFinishes(i).filter((p) =>
      p.key.startsWith("pillow"),
    );
    expect(options.map((p) => p.label)).toEqual(["Sol yastık", "Sağ yastık"]);
    const left = { ...i, ...finishChange(i, options[0], "#113355") };
    expect(modelColors(left).pillow2).toBe(options[1].color);
    expect(modelColors(left).pillow3).toBeUndefined();
  },
);
it.each(["lamp", "arcLamp"] as const)(
  "%s offers shade, body and base only",
  (kind) => {
    expect(editableFinishes(createItem(kind)).map((p) => p.label)).toEqual([
      "Şapka",
      "Gövde",
      "Kaide",
    ]);
  },
);
it("links an old lamp's trim to the shade on a recolor or reset and leaves its body untouched", () => {
  const old = createItem("lamp", 0, 0, {
    parts: { stem: "#605040", trim: "#103050", base: "#557799" },
  });
  const [shade, body] = editableFinishes(old);
  const untouched = { ...old, ...finishChange(old, body, "#224466") };
  expect(untouched.parts?.trim).toBe("#103050");
  for (const color of ["#ffeedd", old.color, undefined]) {
    const updated = { ...old, ...finishChange(old, shade, color) };
    expect(updated.parts).toEqual({ stem: "#605040", base: "#557799" });
    expect(
      colorBuffer(updated).equals(
        colorBuffer({
          ...updated,
          parts: { ...updated.parts, trim: updated.color },
        }),
      ),
    ).toBe(true);
  }
  expect(old.parts?.trim).toBe("#103050");
});
