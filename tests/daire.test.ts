import { describe, expect, it } from "vitest";
import { diningLayout } from "../src/dining";
import { daire } from "../src/daire";
import {
  area,
  bounds,
  doorWarning,
  footprint,
  inside,
  roomError,
  sharedDoors,
} from "../src/geometry";
import { parseProject } from "../src/validation";
import type { Item, Kind, Point, Room } from "../src/types";

const project = daire();
const { rooms } = project;
const by = (r: Room, kind: Kind) => r.items.filter((i) => i.kind === kind);
const room = (pattern: RegExp) => rooms.find((r) => pattern.test(r.name))!;
const hall = room(/^Hol/);
const salon = room(/^Salon/);
const office = room(/^Hobi/);
const kitchen = room(/^Mutfak/);
const dressing = room(/^Giyinme/);
const bedroom = room(/^Yatak/);

// Item-local horizontal and forward axes (cm). Doors face into their room.
function at(i: Item, side: number, forward: number): Point {
  const a = (i.angle * Math.PI) / 180;
  return {
    x: i.x + side * Math.cos(a) - forward * Math.sin(a),
    y: i.y + side * Math.sin(a) + forward * Math.cos(a),
  };
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const front = (i: Item) => at(i, 0, i.d / 2 + 30);

describe("110 m² · 3+1", () => {
  it("yeniden açılır, tam 110 m² yer kaplar ve odalar çakışmaz", () => {
    expect(parseProject(JSON.stringify(project)).rooms).toEqual(rooms);
    expect(rooms).toHaveLength(8);
    expect(rooms.reduce((n, r) => n + area(r.points), 0)).toBeCloseTo(1100000);
    const extent = bounds(
      rooms.flatMap((r) =>
        r.points.map((p) => ({ x: p.x + r.x, y: p.y + r.y })),
      ),
    );
    expect(extent).toMatchObject({ w: 1100, d: 1000 });
    const bath = room(/^Banyo/),
      wc = room(/^Küçük WC/);
    for (const wetRoom of [bath, wc]) {
      expect(wetRoom.finish).toBe("tile");
      expect(
        wetRoom.items.every((i) => i.kind === "door" || i.kind === "window"),
      ).toBe(true);
    }
    expect(salon.x).toBeLessThan(bath.x);
    expect(bath.x).toBeLessThan(office.x);
    expect(kitchen.y).toBeGreaterThan(salon.y);
    expect(dressing.y).toBeGreaterThan(kitchen.y);
    expect(dressing.x).toBeLessThan(bedroom.x);
    for (const r of rooms) expect(roomError(r, rooms), r.name).toBeNull();
  });
  it("hol yedi bağımsız mekâna açılır, kapı kanatları eşyaya takılmaz", () => {
    expect(hall.points).toHaveLength(6);
    const { w, d } = bounds(hall.points);
    for (const p of [
      { x: 70, y: 70 },
      { x: w - 70, y: 70 },
      { x: 70, y: d - 70 },
    ])
      expect(inside(p, hall.points)).toBe(true);
    expect(inside({ x: w - 70, y: d - 70 }, hall.points)).toBe(false);
    const [entrance] = by(hall, "door");
    expect(entrance.x + hall.x + entrance.d / 2).toBe(1100);
    const links = sharedDoors(hall, rooms);
    expect(links.map((l) => l.owner.name).sort()).toEqual(
      rooms
        .filter((r) => r !== hall)
        .map((r) => r.name)
        .sort(),
    );
    for (const r of rooms) {
      const doors = by(r, "door");
      expect(doors, r.name).toHaveLength(1);
      expect(doors[0].w, r.name).toBeGreaterThanOrEqual(80);
      expect(doorWarning(doors[0], r), r.name).toBeNull();
    }
  });
  it("oturma, hobi, mutfak, giyinme ve yatak odalarında istenen eşyalar yönleriyle eşleşir", () => {
    function has(r: Room, ...kinds: Kind[]) {
      expect(
        r.items.map((i) => i.kind),
        r.name,
      ).toEqual(expect.arrayContaining(kinds));
    }
    has(salon, "sectional", "tv", "coffee", "ovalDining", "armchair");
    const [sofa] = by(salon, "sectional"),
      [tv] = by(salon, "tv");
    expect(distance(front(sofa), tv)).toBeLessThan(distance(sofa, tv));
    expect(distance(front(tv), sofa)).toBeLessThan(distance(sofa, tv));
    expect(distance(front(sofa), by(salon, "ovalDining")[0])).toBeGreaterThan(
      distance(sofa, by(salon, "ovalDining")[0]),
    );
    has(office, "workstation", "officeChair", "loveseat");
    const [desk] = by(office, "workstation"),
      [seat] = by(office, "officeChair");
    expect(distance(front(desk), seat)).toBeLessThan(45);
    expect(distance(front(seat), desk)).toBeLessThan(distance(seat, desk));
    has(kitchen, "roundDining", "sinkUnit", "hobUnit", "fridge");
    const [door] = by(kitchen, "door"),
      [table] = by(kitchen, "roundDining");
    expect(distance(front(door), table)).toBeLessThan(distance(door, table));
    expect(Math.abs(door.y - table.y)).toBeLessThan(table.d / 2);
    const [sink] = by(kitchen, "sinkUnit"),
      [hob] = by(kitchen, "hobUnit");
    // From the east entrance one faces west, with the worktop to the south.
    expect(door.angle).toBe(90);
    expect(sink.angle).toBe(180);
    expect(hob.angle).toBe(90);
    expect(Math.min(sink.y, hob.y)).toBeGreaterThan(door.y);
    expect(by(kitchen, "chair")).toHaveLength(0);
    expect(diningLayout(table.kind).seats).toHaveLength(4);
    has(dressing, "vanity", "wardrobe");
    const units = by(dressing, "wardrobe").filter((i) => i.doors > 0);
    expect(units.map((i) => i.doors).sort()).toEqual([4, 5]);
    expect(Math.abs(units[0].angle - units[1].angle) % 180).toBe(90);
    expect(
      distance(front(by(dressing, "vanity")[0]), by(dressing, "pouf")[0]),
    ).toBeLessThan(20);
    const [bed] = by(bedroom, "bed");
    expect(bed.w).toBeGreaterThanOrEqual(150);
    const nightstands = by(bedroom, "nightstand");
    expect(nightstands).toHaveLength(2);
    for (const sign of [-1, 1]) {
      const side = at(bed, sign * (bed.w / 2 + 30), -bed.d / 2 + 30);
      expect(nightstands.some((i) => distance(i, side) < 40)).toBe(true);
    }
  });
});

// Walk a 60 cm diameter disk on a 5 cm grid, separately on each side
// of the open doors. This checks circulation in the furnished example,
// not building-code compliance or wheelchair access.
const step = 5,
  radius = 30;
function closeToEdge(point: Point, polygon: Point[]) {
  return polygon.some((a, j) => {
    const b = polygon[(j + 1) % polygon.length];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const x = point.x - a.x,
      y = point.y - a.y;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)));
    return (x - t * dx) ** 2 + (y - t * dy) ** 2 < radius ** 2 - 1e-5;
  });
}
function openDoor(i: Item) {
  // Match the hinge used by doorWarning, then open the leaf 90 degrees.
  return { ...i, ...at(i, -i.w / 2, (i.w + i.d) / 2), w: 4, d: i.w };
}
function walk(r: Room) {
  const obstacles = r.items
    .filter((i) => i.kind !== "rug" && i.base < 190)
    .map((item) => {
      const shape = footprint(item.kind === "door" ? openDoor(item) : item);
      return { shape, box: bounds(shape) };
    });
  function blocked(p: Point) {
    if (!inside(p, r.points) || closeToEdge(p, r.points)) return true;
    return obstacles.some(
      ({ shape, box }) =>
        p.x > box.minX - radius &&
        p.x < box.maxX + radius &&
        p.y > box.minY - radius &&
        p.y < box.maxY + radius &&
        (inside(p, shape) || closeToEdge(p, shape)),
    );
  }
  const start = front(by(r, "door")[0]);
  const queue: Point[] = [];
  const seen = new Set<string>();
  function visit(p: Point) {
    const k = p.x + "," + p.y;
    if (seen.has(k)) return;
    seen.add(k);
    if (!blocked(p)) queue.push(p);
  }
  visit({
    x: Math.round(start.x / step) * step,
    y: Math.round(start.y / step) * step,
  });
  for (const { x, y } of queue) {
    visit({ x: x + step, y });
    visit({ x: x - step, y });
    visit({ x, y: y + step });
    visit({ x, y: y - step });
  }
  return (target: Point) =>
    queue.reduce((d, p) => Math.min(d, distance(p, target)), Infinity);
}
it("dış kapıdan her eşiğe, oda girişlerinden eşyalara kesintisiz yürünebilir", () => {
  for (const r of rooms) {
    const nearest = walk(r);
    const check = (i: Item, target = front(i), reach = 20) =>
      expect
        .soft(
          nearest(target),
          r.name +
            " / " +
            i.name +
            " @ " +
            Math.round(target.x) +
            "," +
            Math.round(target.y),
        )
        .toBeLessThanOrEqual(reach);
    check(by(r, "door")[0], undefined, 5);
    for (const { face } of sharedDoors(r, rooms)) check(face, undefined, 5);
    for (const i of r.items) {
      if (i.kind === "bed") {
        for (const s of [-1, 1]) check(i, at(i, s * (i.w / 2 + 30), 0));
      } else if (i.kind === "wardrobe") {
        for (let n = 0; n < i.doors; n++)
          check(i, at(i, i.w * ((n + 0.5) / i.doors - 0.5), i.d / 2 + 30));
      } else if (i.kind === "sectional") {
        check(i, at(i, i.w * 0.2, i.d * 0.03 + 30));
      } else if (
        ["sinkUnit", "hobUnit", "fridge", "loveseat", "armchair"].includes(
          i.kind,
        )
      ) {
        check(i);
      } else if (["officeChair", "pouf", "chair"].includes(i.kind)) {
        check(i, i, 70);
      } else if (i.kind === "roundDining") {
        const layout = diningLayout(i.kind);
        for (const { x, y } of layout.seats) {
          check(
            i,
            at(i, (x * i.w) / layout.outerW, (y * i.d) / layout.outerD),
            70,
          );
        }
      } else if (i.kind === "ovalDining") {
        for (const s of [-1, 1])
          for (const x of [-0.3, 0, 0.3])
            check(i, at(i, i.w * x, s * (i.d / 2 + 30)));
      }
    }
  }
});
