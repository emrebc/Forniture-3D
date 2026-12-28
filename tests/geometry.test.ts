import { describe, expect, it } from "vitest";
import {
  area,
  bounds,
  findSpot,
  footprint,
  inside,
  isWall,
  placementError,
  polygonError,
  roomError,
  snapToWall,
} from "../src/geometry";
import { blankRoom, catalog, createItem, rect, sample } from "../src/catalog";
import type { Item, Room } from "../src/types";

const points = (...ps: [number, number][]) => ps.map(([x, y]) => ({ x, y }));
const room = (items: Item[] = [], props: Partial<Room> = {}) => ({
  ...blankRoom("Oda", 500, 400),
  items,
  ...props,
});
const box = (x = 100, y = 100, props: Partial<Item> = {}) =>
  createItem("cabinet", x, y, { w: 100, d: 100, h: 100, ...props });
const notch = points(
  [0, 0],
  [195, 0],
  [195, 250],
  [205, 250],
  [205, 0],
  [500, 0],
  [500, 400],
  [0, 400],
);

describe("simple polygons and measurement", () => {
  it("preserves actual area, winding and extent for a room with an inward alcove", () => {
    expect(area(notch)).toBe(197500);
    expect(area([...notch].reverse())).toBe(197500);
    expect(bounds(notch)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 500,
      maxY: 400,
      w: 500,
      d: 400,
    });
    expect(polygonError(notch)).toBeNull();
    expect(inside({ x: 195, y: 150 }, notch)).toBe(true);
    expect(inside({ x: 200, y: 150 }, notch)).toBe(false);
    expect(inside({ x: 200, y: 250 }, notch)).toBe(true);
    expect(inside({ x: 205, y: 250 }, notch)).toBe(true);
    expect(inside({ x: 195, y: 0 }, notch)).toBe(true);
  });
  it("accepts collinear helper points and negative coordinates", () => {
    const ps = points([-100, -20], [-50, -20], [0, -20], [0, 0], [-100, 0]);
    expect(polygonError(ps)).toBeNull();
    expect(area(ps)).toBe(2000);
  });
  it("rejects unclosed, degenerate, crossing, tangent or retraced outlines", () => {
    for (const ps of [
      [],
      points([0, 0], [5, 5]),
      points([0, 0], [5, 5], [10, 10]),
      points([0, 0], [5, 5], [5, 5], [5, 0]),
      points([0, 0], [5, 5], [0, 5], [5, 0]),
      points([0, 0], [5, 0], [5, 5], [3, 0], [0, 5]),
      points([0, 0], [5, 0], [2, 0], [2, 5], [0, 5]),
      points([0, 0], [NaN, 0], [0, 5]),
    ])
      expect(polygonError(ps)).toBeTruthy();
  });
  it("measures rotated precision without rounding footprint corners", () => {
    const pts = footprint(box(0, 0, { w: 62.2, d: 41.7, angle: 31.1 }));
    expect(area(pts)).toBeCloseTo(62.2 * 41.7, 9);
    expect(
      bounds(footprint(box(0, 0, { w: 62.2, d: 41.7, angle: 90 }))).w,
    ).toBeCloseTo(41.7);
  });
});

describe("room interiors in global coordinates", () => {
  const fixed = room([], { x: 310, y: -400, name: "Salon" });
  it("permits exact shared walls in either direction and corner contact", () => {
    for (const ps of [rect(100, 400), rect(100, 400).reverse()]) {
      for (const y of [-400, -200, 0]) {
        expect(
          roomError(room([], { x: 810, y, points: ps }), [fixed]),
        ).toBeNull();
      }
    }
  });
  it("detects aligned slivers, coincidence, containment and crossings", () => {
    for (const other of [
      room([], { x: 809.99, y: -400 }),
      room([], { x: 310, y: -400, points: rect(500, 400).reverse() }),
      room([], { x: 320, y: -380, points: rect(25, 25) }),
      room([], { x: 500, y: -500, points: rect(30, 600) }),
    ]) {
      expect(roomError(other, [fixed])).toContain("Salon");
      expect(roomError(fixed, [other])).toBeTruthy();
    }
  });
  it("permits another room exactly inside a recess but rejects crossing the inner edge", () => {
    const a = room([], { points: notch }),
      b = room([], { points: rect(10, 250), x: 195 });
    expect(roomError(a, [b])).toBeNull();
    expect(roomError({ ...b, y: 1 }, [a])).toBeTruthy();
  });
  it("validates all existing objects on a room resize and ignores the previous room itself", () => {
    const old = room([box()]);
    expect(roomError(old, [old])).toBeNull();
    expect(roomError({ ...old, height: 99.99 }, [old])).toContain("tavan");
    expect(roomError({ ...old, points: rect(140, 200) }, [old])).toContain(
      "sınır",
    );
  });
});

describe("placement and vertical clearance", () => {
  it("allows a flush wall and rejects even a narrow overflow", () => {
    expect(placementError(box(50, 50), room())).toBeNull();
    expect(placementError(box(49.99, 50), room())).toContain("sınır");
    expect(placementError(box(50, 50, { angle: 1 }), room())).toContain(
      "sınır",
    );
  });
  it("rejects an item bridging a notch, even if every vertex lies inside or on the perimeter", () => {
    for (const y of [100, 50, 200]) {
      const item = box(200, y, { w: 200 });
      expect(footprint(item).every((p) => inside(p, notch))).toBe(true);
      expect(placementError(item, room([], { points: notch }))).toContain(
        "sınır",
      );
    }
    expect(
      placementError(box(200, 300), room([], { points: notch })),
    ).toBeNull();
  });
  it("rejects a notch crossing an entire edge through vertices alone", () => {
    const pts = points(
      [0, 0],
      [160, 0],
      [160, 50],
      [200, 110],
      [240, 50],
      [240, 0],
      [500, 0],
      [500, 400],
      [0, 400],
    );
    expect(
      placementError(box(200, 100), room([], { points: pts })),
    ).toBeTruthy();
  });
  it("allows editing in place but prevents overlap, side or corner tangency and enclosure", () => {
    const i = box(),
      r = room([i]);
    expect(placementError({ ...i, angle: 45 }, r)).toBeNull();
    for (const other of [
      box(199.9),
      box(200),
      box(200, 200),
      box(100, 100, { w: 1, d: 1 }),
    ]) {
      expect(placementError(other, r)).toContain("temas");
    }
    expect(placementError(box(200.01), r)).toBeNull();
  });
  it("does not confuse rotated bounding boxes with actual solids", () => {
    const r = room([box()]);
    const x = 150 + Math.sqrt(5000);
    expect(placementError(box(x, 100, { angle: 45 }), r)).toBeTruthy();
    expect(placementError(box(x, 200, { angle: 45 }), r)).toBeNull();
    expect(placementError(box(x + 0.01, 100, { angle: 45 }), r)).toBeNull();
  });
  it("uses the exact left-hand sectional silhouette even when rotated", () => {
    for (const angle of [0, 90, 180, 270, 33]) {
      const a = (angle * Math.PI) / 180;
      const r = room([
        createItem("sectional", 250, 200, { w: 200, d: 180, angle }),
      ]);
      const at = (x: number, y: number) =>
        box(
          250 + x * Math.cos(a) - y * Math.sin(a),
          200 + x * Math.sin(a) + y * Math.cos(a),
          { angle, w: 20, d: 20 },
        );
      expect(placementError(at(40, 50), r)).toBeNull();
      expect(placementError(at(-18, 50), r)).toContain("temas");
      expect(placementError(at(-17.99, 50), r)).toBeNull();
      expect(placementError(at(40, 15.4), r)).toContain("temas");
    }
  });
  it("checks the ceiling, floor and true vertical contact under a beam", () => {
    const beam = createItem("beam", 200, 100, { base: 230, h: 40 }),
      r = room([beam]);
    expect(placementError(box(180, 100, { h: 229.99 }), r)).toBeNull();
    expect(placementError(box(180, 100, { h: 230 }), r)).toContain("temas");
    expect(placementError({ ...beam, base: 230.01 }, r)).toContain("tavan");
    expect(placementError({ ...beam, base: -0.01 }, r)).toContain("zemin");
  });
  it("allows a floor rug under furniture, never a second rug or a tall block", () => {
    const rug = createItem("rug", 200, 200),
      c = box();
    expect(placementError(rug, room([c]))).toBeNull();
    expect(placementError(c, room([rug]))).toBeNull();
    expect(placementError({ ...rug, id: "new" }, room([rug]))).toBeTruthy();
    expect(placementError({ ...rug, h: 20 }, room([c]))).toBeTruthy();
  });
  it("rejects zero, negative and non-finite dimensions and coordinates", () => {
    for (const patch of [
      { w: 0 },
      { d: -1 },
      { x: NaN },
      { y: Infinity },
      { h: NaN },
      { angle: Infinity },
      { base: NaN },
    ]) {
      expect(placementError({ ...box(), ...patch }, room())).toBeTruthy();
    }
  });
});

describe("ellipses and circles", () => {
  it("keeps numerical precision for long, narrow, parallel ellipses", () => {
    const angle = 31,
      rad = (angle * Math.PI) / 180,
      w = 99999.9;
    const a = createItem("pouf", 100000, 100000, { w, d: 0.1, angle });
    const r = room([a], { points: rect(300000, 300000) });
    for (const gap of [-0.01, 0, 0.01]) {
      const b = createItem(
        "pouf",
        a.x + (w + gap) * Math.cos(rad),
        a.y + (w + gap) * Math.sin(rad),
        { w, d: 0.1, angle },
      );
      expect(!!placementError(b, r)).toBe(gap <= 0);
    }
  });
  it("recognizes tangency between two round objects at irrational angles", () => {
    const r = room([createItem("plant", 200, 200, { w: 100, d: 100 })]);
    const at = (distance: number) =>
      createItem(
        "pouf",
        200 + Math.cos(0.17) * distance,
        200 + Math.sin(0.17) * distance,
        { w: 80, d: 80 },
      );
    expect(placementError(at(90), r)).toBeTruthy();
    expect(placementError(at(90.01), r)).toBeNull();
  });
  it("tests curved boundaries analytically, beyond the rendered polygon sample resolution", () => {
    const e = createItem("roundTable", 150, 200, { w: 200, d: 70, angle: 31 });
    const x =
      150 +
      Math.hypot(
        100 * Math.cos((31 * Math.PI) / 180),
        35 * Math.sin((31 * Math.PI) / 180),
      );
    expect(
      placementError(e, room([box(x + 50, 200, { d: 200 })])),
    ).toBeTruthy();
    expect(
      placementError(e, room([box(x + 50.01, 200, { d: 200 })])),
    ).toBeNull();
    expect(placementError(e, room([], { points: rect(x, 400) }))).toBeNull();
    expect(
      placementError(e, room([], { points: rect(x - 0.001, 400) })),
    ).toBeTruthy();
  });
  it("separates rotated ellipses along a shared normal in either order", () => {
    const tangent = (w: number, d: number, angle: number) => {
      const x = Math.cos((angle * Math.PI) / 180),
        y = Math.sin((angle * Math.PI) / 180);
      const xx = w * w * x * x + d * d * y * y;
      return {
        x: Math.sqrt(xx) / 2,
        y: ((w * w - d * d) * x * y) / (2 * Math.sqrt(xx)),
      };
    };
    for (let angle = 0; angle < 180; angle += 7) {
      const a = createItem("lamp", 200, 200, { w: 114, d: 34, angle });
      const t = tangent(114, 34, angle),
        u = tangent(97, 51, angle + 46);
      const b = createItem("pouf", 200 + t.x + u.x, 200 + t.y + u.y, {
        w: 97,
        d: 51,
        angle: angle + 46,
      });
      for (const gap of [-0.02, 0, 0.02]) {
        const shifted = { ...b, x: b.x + gap };
        expect(!!placementError(shifted, room([a]))).toBe(gap <= 0);
        expect(!!placementError(a, room([shifted]))).toBe(gap <= 0);
      }
    }
  });
});

describe("wall placement and automatic suggestions", () => {
  it("snaps rear face to each side with +Z pointing into the room, independent of winding", () => {
    for (const ps of [rect(500, 400), rect(500, 400).reverse()]) {
      const r = room([], { points: ps });
      for (const [x, y, angle] of [
        [100, 0, 0],
        [500, 180, 90],
        [200, 400, 180],
        [0, 230, 270],
      ]) {
        const door = createItem("door", x, y);
        const snap = snapToWall(door, r);
        expect(snap.angle).toBe(angle);
        expect(placementError(snap, r)).toBeNull();
        expect(placementError(door, r)).toBeTruthy();
      }
    }
  });
  it("handles sloped walls, endpoints and collinear helper points", () => {
    const r = room([], {
      points: points([0, 0], [200, 100], [400, 200], [400, 400], [0, 400]),
    });
    for (const [x, y] of [
      [10, 5],
      [200, 100],
      [395, 195],
    ]) {
      const win = snapToWall(createItem("window", x, y, { w: 330 }), r);
      expect(placementError(win, r)).toBeNull();
    }
  });
  it("does not magnetize ordinary furniture", () => {
    const i = box();
    expect(snapToWall(i, room())).toBe(i);
    expect(
      catalog
        .filter((entry) => isWall(entry.kind))
        .map((entry) => entry.kind)
        .sort(),
    ).toEqual(["art", "balcony", "curtain", "door", "wallShelf", "window"]);
  });
  it("returns null for an impossible fit and finds space away from a blocked wall", () => {
    const i = createItem("door", 100, 5);
    const r = room([i]);
    expect(findSpot({ ...i, id: "second", w: 501 }, r)).toBeNull();
    expect(findSpot(box(100, 100, { w: 501 }), r)).toBeNull();
    const candidate = findSpot({ ...i, id: "second" }, r);
    expect(candidate).toBeTruthy();
    expect(placementError(candidate!, r)).toBeNull();
  });
  it("can fill a tight slot against the perimeter and does not mutate the request", () => {
    const i = box(0, 0, { w: 99.99, d: 400 });
    const r = room([box(200, 200, { w: 400, d: 400 })]);
    expect(findSpot(i, r)?.x).toBeCloseTo(450.005);
    expect(i.x).toBe(0);
    expect(findSpot({ ...i, w: 100 }, r)).toBeNull();
  });
  it("starts every catalogue item at a valid place in an empty room", () => {
    for (const entry of catalog) {
      const r = room();
      const found = findSpot(createItem(entry.kind), r);
      expect(found, entry.name).toBeTruthy();
      expect(placementError(found!, r)).toBeNull();
    }
  });
  it("ships a valid furnished demo, with all rooms checked against one another", () => {
    const p = sample();
    for (const r of p.rooms) expect(roomError(r, p.rooms), r.name).toBeNull();
  });
});

it("includes optional tabletop decor in ceiling and elevated collision checks", () => {
  const coffee = createItem("coffee", 250, 200, { decor: true });
  expect(placementError({ ...coffee, base: 230 }, room())).toContain("tavan");
  const raised = createItem("side", 273, 200, { base: 41, h: 10 });
  expect(placementError(raised, room([coffee]))).toContain("temas");
  expect(
    placementError(raised, room([{ ...coffee, decor: false }])),
  ).toBeNull();
});
it("warns about a door swing while preserving valid closed door placements", async () => {
  const { doorWarning } = await import("../src/geometry");
  const door = createItem("door", 250, 5);
  const sofa = createItem("sofa", 250, 58);
  expect(placementError(sofa, room([door]))).toBeNull();
  expect(doorWarning(sofa, room([door]))).toContain("kapının");
  expect(doorWarning({ ...sofa, y: 200 }, room([door]))).toBeNull();
});
