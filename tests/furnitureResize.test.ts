import { expect, it } from "vitest";
import { blankRoom, createItem } from "../src/catalog";
import { footprint, placementError } from "../src/geometry";
import { resizeFurniture, type ResizeHandle } from "../src/furnitureResize";
import type { Item, Point } from "../src/types";

const box = (x: number, y: number, w = 80, d = 60) =>
  createItem("cabinet", x, y, { w, d });
const right = { x: 1, y: 0 } as const;
const corner = { x: 1, y: 1 } as const;
function grip(
  item: Item,
  handle: ResizeHandle,
  slide: Point,
  others: Item[] = [],
  snap = true,
  scale = 1,
) {
  const room = {
    ...blankRoom("Salon", 500, 400, 70, 30),
    items: [item, ...others],
  };
  const result = resizeFurniture(
    item,
    handle,
    slide,
    room,
    [room],
    scale,
    snap,
  );
  const error = placementError(result.i, room, [room]);
  if (result.guide) expect(error).toBeNull();
  return { ...result, error };
}
it.each([0, 37, 90, 135, 180, 276])(
  "keeps opposite sides and corners fixed at %i°",
  (angle) => {
    const i = { ...box(250.1, 200), angle };
    const a = (angle * Math.PI) / 180;
    for (const x of [-1, 0, 1] as const)
      for (const y of [-1, 0, 1] as const) {
        if (!x && !y) continue;
        const slide = {
          x: 10.1 * Math.cos(a) + 3 * Math.sin(a),
          y: 10.1 * Math.sin(a) - 3 * Math.cos(a),
        };
        const { i: next } = grip(i, { x, y }, slide);
        expect(next.w).toBeCloseTo(80 + 10.1 * x);
        expect(next.d).toBeCloseTo(60 - 3 * y);
        const j = x > 0 ? (y > 0 ? 0 : 3) : y > 0 ? 1 : 2;
        const fixed = footprint(i)[j];
        expect(footprint(next)[j].x).toBeCloseTo(fixed.x, 8);
        expect(footprint(next)[j].y).toBeCloseTo(fixed.y, 8);
        expect(i).toMatchObject({ w: 80, d: 60, x: 250.1, y: 200 });
      }
  },
);
it.each([
  "roundDining",
  "roundRug",
  "roundCoffee",
  "squareDining",
  "lamp",
] as const)(
  "preserves %s proportions when pulling an edge or corner",
  (kind) => {
    const i = createItem(kind, 200, 180, { w: 100, d: 100 });
    expect(grip(i, right, { x: 30, y: 26 }).i).toMatchObject({
      w: 130,
      d: 130,
      x: 215,
      y: 180,
    });
    expect(grip(i, corner, { x: 30, y: 20 }).i).toMatchObject({
      w: 125,
      d: 125,
      x: 212.5,
      y: 192.5,
    });
  },
);
it("does not turn legacy ellipses into circles or invert the furniture on crossing the anchor", () => {
  const i = createItem("lamp", 240, 180, { w: 40, d: 50 });
  expect(grip(i, right, { x: -93, y: 12 }).i).toMatchObject({
    w: 10,
    d: 50,
    x: 225,
    y: 180,
  });
});
it("does not resize wall openings or locked items", () => {
  for (const i of [
    createItem("door", 100, 5),
    { ...box(80, 100), locked: true },
  ])
    expect(grip(i, right, { x: 40, y: 12 }).i).toBe(i);
});
it("snaps the pulled edge to its neighbour with 1 mm clearance without shifting the back edge", () => {
  const a = box(100, 200),
    b = box(240, 210);
  const hit = grip(a, right, { x: 63, y: -111 }, [b]);
  expect(hit.i).toMatchObject({ w: 139.9, x: 129.95, d: 60, y: 200 });
  expect(hit.guide).toMatchObject({
    kind: "edge",
    a: { x: 270, y: 210 },
    b: { x: 270, y: 260 },
  });
  expect(grip(a, right, { x: 63, y: 0 }, [b], false).guide).toBeUndefined();
  expect(grip(a, right, { x: 63, y: 0 }, [b], true, 5).guide).toBeUndefined();
});
it("snaps parallel rotated edges in the local frame", () => {
  const angle = 39,
    t = (angle * Math.PI) / 180,
    c = Math.cos(t),
    s = Math.sin(t);
  const a = { ...box(180, 150), angle },
    b = { ...box(180 + 110 * c, 150 + 110 * s), angle };
  const hit = grip(a, right, { x: 35 * c, y: 35 * s }, [b]);
  expect(hit.i.w).toBeCloseTo(109.9);
  expect(hit.i.x).toBeCloseTo(180 + 14.95 * c);
  expect(hit.i.y).toBeCloseTo(150 + 14.95 * s);
});
it("aligns the dragged corner with the near end and the side at once", () => {
  const a = box(100, 200),
    b = box(240, 220);
  const hit = grip(a, corner, { x: 58, y: 22 }, [b]);
  expect(hit.guide?.kind).toBe("ends");
  expect(hit.i).toMatchObject({ w: 139.9, x: 129.95, d: 80, y: 210 });
});
it("catches two walls without a furniture gap and keeps deep overflow as an invalid preview", () => {
  const i = box(250, 200);
  const hit = grip(i, corner, { x: 215, y: 168 });
  expect(hit.i).toMatchObject({ w: 290, d: 230, x: 355, y: 285 });
  expect(hit.guide?.wall).toBe(true);
  const bad = grip(i, right, { x: 240, y: 0 });
  expect(bad.i.w).toBe(320);
  expect(bad.error).toContain("sınır");
  expect(bad.guide).toBeUndefined();
});
it("allows the red preview through deep overlaps without snapping to blocked targets", () => {
  const hit = grip(box(100, 200), right, { x: 63, y: 0 }, [
    box(240, 200),
    box(172, 200, 30, 30),
  ]);
  expect(hit.i.w).toBe(143);
  expect(hit.guide).toBeUndefined();
  expect(hit.error).toContain("temas");
});
it("respects rug and vertical layers", () => {
  const i = box(100, 200),
    b = box(240, 210);
  for (const target of [
    { ...b, base: 130 },
    createItem("rug", 240, 210, { w: 80, d: 60 }),
  ])
    expect(grip(i, right, { x: 63, y: 0 }, [target])).toMatchObject({
      i: { w: 143 },
      error: null,
    });
});
it("uses the correct side of round and sloping targets", () => {
  const a = box(100, 200);
  const b = createItem("lamp", 240, 200, { w: 80, d: 80 });
  const c = { ...box(250, 200, 60, 60), angle: 45 };
  expect(grip(a, right, { x: 64, y: 0 }, [b]).i.w).toBeCloseTo(139.9);
  expect(grip(a, right, { x: 64, y: 0 }, [c]).i.w).toBeCloseTo(
    190 - 30 * Math.SQRT2 - 0.1,
  );
  const lamp = createItem("lamp", 100, 200, { w: 80, d: 80 });
  expect(grip(lamp, right, { x: 64, y: 0 }, [b]).i.w).toBeCloseTo(139.9);
});
it("aligns an end while the adjacent side is stationary", () => {
  const a = box(100, 200),
    b = box(120, 139.9, 120, 60);
  const hit = grip(a, right, { x: 37, y: 0 }, [b]);
  expect(hit.i).toMatchObject({ w: 120, x: 120, d: 60, y: 200 });
  expect(hit.guide?.kind).toBe("ends");
  expect(
    grip(a, right, { x: 37, y: 0 }, [{ ...b, y: 136 }]).guide,
  ).toBeUndefined();
});
it("can catch two neighbouring faces without moving the opposite corner", () => {
  const a = box(100, 200),
    b = box(240, 210, 80, 180),
    c = box(100, 300, 158, 80);
  const hit = grip(a, corner, { x: 62, y: 34 }, [b, c]);
  expect(hit.i).toMatchObject({ w: 139.9, x: 129.95, d: 89.9, y: 214.95 });
});
it("catches only the actual return of an L sofa", () => {
  const sofa = createItem("sectional", 230, 200, { w: 300, d: 200 });
  const a = box(275, 260, 40, 40);
  const hit = grip(a, { x: -1, y: 0 }, { x: -70, y: 0 }, [sofa]);
  expect(hit.i.x - hit.i.w / 2).toBeCloseTo(230 - 0.14 * 300 + 0.1);
});
it("brings a rotated cabinet tip to a straight wall without moving the anchor", () => {
  const i = { ...box(400, 200), angle: 45 };
  const hit = grip(i, right, { x: 52, y: 52 });
  expect(hit.guide).toMatchObject({ wall: true, kind: "point" });
  expect(Math.max(...footprint(hit.i).map((p) => p.x))).toBeCloseTo(500, 6);
  expect(footprint(hit.i)[0].x).toBeCloseTo(footprint(i)[0].x);
});
it("keeps exactly one millimetre normal clearance to a sloping face", () => {
  const b = { ...box(270, 200, 80, 240), angle: 30 };
  const a = box(100, 200);
  const hit = grip(a, right, { x: 64, y: 0 }, [b]);
  expect(hit.guide?.kind).toBe("point");
  const tip = footprint(hit.i)[2];
  expect(
    (b.x - tip.x) * Math.cos(Math.PI / 6) + (b.y - tip.y) * 0.5,
  ).toBeCloseTo(40.1, 6);
});
it("catches round furniture even when the centres are offset", () => {
  const a = createItem("pouf", 100, 180, { w: 60, d: 60 });
  const b = createItem("lamp", 220, 200, { w: 50, d: 50 });
  const hit = grip(a, right, { x: 64, y: 0 }, [b]);
  expect(hit.guide?.kind).toBe("point");
  expect(hit.i.x - hit.i.w / 2).toBe(70);
  expect(Math.hypot(hit.i.x - b.x, hit.i.y - b.y)).toBeCloseTo(
    25 + hit.i.w / 2 + 0.1,
    6,
  );
});
it("keeps a rotated round lamp tangent to a wall", () => {
  const a = createItem("lamp", 400, 200, { w: 60, d: 60, angle: 45 });
  const hit = grip(a, right, { x: 56, y: 56 });
  expect(hit.guide?.wall).toBe(true);
  expect(hit.i.x + hit.i.w / 2).toBeCloseTo(500, 6);
});
