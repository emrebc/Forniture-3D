import { expect, it } from "vitest";
import { blankRoom, createItem } from "../src/catalog";
import {
  canWait,
  freeSideSpot,
  fullyOutside,
  isOutside,
  outsideError,
  outsideRoom,
  storeOutside,
} from "../src/outside";
import { bounds, footprint } from "../src/geometry";
import { parseProject } from "../src/validation";
import type { OutsideItem, Project } from "../src/types";

const box = (x: number, y: number) =>
  createItem("cabinet", x, y, { w: 80, d: 60 });
const salon = blankRoom("Salon", 400, 300, 120, -50);
const study = blankRoom("Hobi", 250, 200, 520, -50);
const parse = (data: unknown) => parseProject(JSON.stringify(data));

it("builds world-space bounds of the visible rooms without mutating them", () => {
  const before = structuredClone([salon, study]);
  const space = outsideRoom([salon, study]);
  expect(isOutside(space)).toBe(true);
  expect(isOutside(salon)).toBe(false);
  expect(space).toMatchObject({
    id: "@outside",
    name: "Plan dışında",
    x: 0,
    y: 0,
    items: [],
    points: [
      { x: 120, y: -50 },
      { x: 770, y: -50 },
      { x: 770, y: 250 },
      { x: 120, y: 250 },
    ],
  });
  expect([salon, study]).toEqual(before);
});
it.each([
  ["left", 60, 120, -60, 20, 460, 70],
  ["right", 580, 90, 60, -10, 830, 40],
  ["top", 330, -95, 10, -45, 655, -95],
  ["bottom", 290, 300, -30, 50, 615, 200],
] as const)(
  "keeps %s offsets relative to the new side midpoint",
  (side, x, y, dx, dy, nx, ny) => {
    const item = box(x, y);
    const space = outsideRoom([salon]);
    const record = storeOutside(item, space);
    expect(record).toEqual({ side, item: { ...item, x: dx, y: dy } });
    const other = outsideRoom([study], [record]);
    expect(other.items[0]).toEqual({ ...item, x: nx, y: ny });
    expect(outsideError(other.items[0], other)).toBeNull();
    expect(outsideRoom([salon], [record]).items[0]).toEqual(item);
  },
);
it("requires full clearance including rotated corners and exact ellipse extrema", () => {
  const space = outsideRoom([salon]);
  expect(fullyOutside(box(562, 50), space)).toBe(true);
  expect(fullyOutside(box(561.99, 50), space)).toBe(false);
  expect(fullyOutside({ ...box(562, 50), angle: 45 }, space)).toBe(false);
  expect(outsideError(box(535, 250), space)).toContain("dışına");
  const angle = 23;
  const a = (angle * Math.PI) / 180;
  const radius = Math.hypot(50 * Math.cos(a), 30 * Math.sin(a));
  const lamp = createItem("lamp", 522 + radius, 80, { w: 100, d: 60, angle });
  expect(fullyOutside(lamp, space)).toBe(true);
  expect(fullyOutside({ ...lamp, x: lamp.x - 0.001 }, space)).toBe(false);
});
it("blocks stacking, rug overlap and edge contact, ignoring the item itself", () => {
  const space = outsideRoom([salon]);
  const a = box(580, 120);
  space.items.push(a);
  expect(outsideError(a, space)).toBeNull();
  for (const i of [
    box(660, 120),
    createItem("rug", 580, 120, { w: 70, d: 50 }),
    { ...box(580, 120), base: 190 },
  ])
    expect(outsideError(i, space)).toContain("temas");
  expect(outsideError(box(660.1, 120), space)).toBeNull();
});
it("keeps structural and wall-attached elements on the plan", () => {
  const space = outsideRoom([salon]);
  for (const kind of [
    "beam",
    "column",
    "door",
    "balcony",
    "window",
    "curtain",
    "wallShelf",
    "art",
  ] as const) {
    const i = createItem(kind, 1500, 100);
    expect(canWait(i)).toBe(false);
    expect(outsideError(i, space)).toBeTruthy();
  }
  expect(canWait(box(580, 120))).toBe(true);
});
it("fills the nearest open positions beside the right edge, alternating up and down", () => {
  const space = outsideRoom([salon]);
  for (let j = 0; j < 5; j++) {
    const item = freeSideSpot(box(0, 0), space);
    expect(outsideError(item, space)).toBeNull();
    expect(item.x).toBe(700);
    space.items.push(item);
  }
  expect(space.items.map((i) => i.y)).toEqual([100, 28, 172, -44, 244]);
  const tilted = freeSideSpot({ ...box(10, 120), angle: 38 }, space);
  expect(outsideError(tilted, space)).toBeNull();
  expect(bounds(footprint(tilted)).minX).toBeCloseTo(660);
});
it("resolves collisions caused by shrinking the active view without editing stored geometry", () => {
  const tiny = blankRoom("Depo", 100, 100);
  const stored: OutsideItem[] = [
    { side: "right", item: box(60, -100) },
    { side: "top", item: box(110, -50) },
  ];
  const before = structuredClone(stored);
  const first = outsideRoom([salon], stored);
  const small = outsideRoom([tiny], stored);
  expect(small.items[0]).toMatchObject({ x: 160, y: -50 });
  expect(small.items[1].x).not.toBe(160);
  for (const i of small.items) expect(outsideError(i, small)).toBeNull();
  expect(outsideRoom([salon], stored)).toEqual(first);
  expect(stored).toEqual(before);
});
it("preserves legacy projects and strips extra outside fields during import", () => {
  const p: Project = { name: "Yeni", rooms: [salon] };
  expect(parse(p)).toEqual(p);
  const outside = storeOutside(box(580, 100), outsideRoom([salon]));
  const extra = {
    ...outside,
    unknown: 42,
    item: { ...outside.item, private: true },
  };
  expect(parse({ ...p, outside: [extra] })).toEqual({
    ...p,
    outside: [outside],
  });
});
it("rejects invalid sides, dimensions, structure, duplicate ids and excessive totals", () => {
  const p: Project = { name: "Yeni", rooms: [salon], staged: [box(0, 0)] };
  const item = box(60, 0);
  for (const outside of [
    null,
    [null],
    [{ side: "nope", item }],
    [{ side: "left", item }],
    [{ side: "right", item: { ...item, w: 0 } }],
    [{ side: "right", item: { ...item, kind: "column" } }],
    [{ side: "right", item: { ...item, id: salon.id } }],
    [{ side: "right", item: { ...item, id: p.staged![0].id } }],
  ])
    expect(() => parse({ ...p, outside })).toThrow();
  const outside = Array.from({ length: 600 }, (_, j) => ({
    side: "right",
    item: { ...item, id: "x" + j, y: j * 100 },
  }));
  expect(() => parse({ ...p, outside })).toThrow(/599/);
  expect(parse({ ...p, outside: outside.slice(1) }).outside).toHaveLength(599);
});
