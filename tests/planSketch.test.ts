import { describe, it, expect } from "vitest";
import { blankRoom, createItem, sample } from "../src/catalog";
import {
  area,
  bounds,
  doorConflict,
  inside,
  placementError,
  roomError,
} from "../src/geometry";
import {
  labelPoint,
  localize,
  nextRoom,
  relativePoint,
  snapToPlan,
  startPlan,
} from "../src/planSketch";
import { otherSide, sharedDoors } from "../src/geometry";
import { startDoor, doorPreview } from "../src/planDoorsMath";
import { preset } from "../src/drawing";
describe("Ortak çizim alanı", () => {
  it("yeni odayı çizimsiz başlatır ve önceki odaları değiştirmez", () => {
    const a = blankRoom("Salon", 475.5, 350, -45.5, 20);
    const b = nextRoom([a]);
    const state = startPlan(b, [a]);
    expect(state.open).toBe(true);
    expect(state.index).toBe(1);
    expect(state.rooms[0]).toBe(a);
    expect(b).toMatchObject({ x: 430, y: 20, points: [], items: [] });
  });
  it("ilk nokta solda veya yukarıdayken kapının mutlak konumunu korur", () => {
    const r = blankRoom("Oda", 390, 360, 520, -100);
    r.points = r.points.map((p) => ({ x: p.x - 800, y: p.y + 50 }));
    r.items.push(doorPreview(r, startDoor(r, 2)).item);
    const mapped = localize(r);
    expect(mapped).toMatchObject({ x: -280, y: -50 });
    expect(relativePoint(r.items[0], r)).toEqual(
      relativePoint(mapped.items[0], mapped),
    );
    expect(roomError(mapped, [])).toBeNull();
    expect(localize(r, true)).toMatchObject({ x: 0, y: 0 });
  });
  it("ondalıklı köşe ve duvarları yakalarken dik açı kilidini korur", () => {
    const points = [blankRoom("A", 423.5, 294.75).points];
    expect(
      snapToPlan({ x: 424, y: 296 }, { x: 420, y: 300 }, points, 6),
    ).toEqual({ x: 423.5, y: 294.75 });
    expect(
      snapToPlan({ x: 425, y: 156 }, { x: 430, y: 160 }, points, 6),
    ).toEqual({ x: 423.5, y: 160 });
    expect(
      snapToPlan({ x: 425, y: 157 }, { x: 430, y: 155.25 }, points, 6, "y"),
    ).toEqual({ x: 423.5, y: 155.25 });
    expect(
      snapToPlan({ x: 428, y: 157 }, { x: 430, y: 155.25 }, points, 3, "y"),
    ).toEqual({ x: 430, y: 155.25 });
  });
  it("L odanın adını boş köşeye taşımaz", () => {
    const p = preset(
      { w: 500, d: 500, minX: 0, minY: 0 },
      { right: true, bottom: false, width: 370, depth: 325 },
    );
    expect(inside(labelPoint(p), p)).toBe(true);
    expect(bounds(p).w).toBe(500);
    expect(area(p)).toBe(129750);
  });
});
describe("Ortak kapı", () => {
  const a = blankRoom("Salon", 430, 360),
    b = blankRoom("Mutfak", 330, 360, 430, 0);
  const door = doorPreview(a, {
    ...startDoor(a, 1),
    width: "95",
    offset: "105",
  }).item;
  a.items = [door];
  it("tek kapının arka yüzünü yalnız bitişik odaya taşır", () => {
    const [record] = sharedDoors(b, [a, b]);
    expect(record.face).toMatchObject({ x: 5, y: 152.5, angle: 270 });
    expect(placementError(record.face, b)).toBeNull();
    expect(b.items).toHaveLength(0);
    expect(sharedDoors({ ...b, x: 431 }, [a, b])).toHaveLength(0);
    expect(sharedDoors({ ...b, y: 150 }, [a, b])).toHaveLength(0);
    expect(otherSide(door, a, a)).toBeNull();
    expect(sharedDoors({ ...b, height: 150 }, [a, b])).toHaveLength(0);
  });
  it("ortak duvarın karşı yüzünde kısmen çakışan ikinci kapıyı da reddeder", () => {
    const next = doorPreview(b, {
      ...startDoor(b, 3),
      width: "95",
      offset: "140",
    }).item;
    expect(placementError(next, b, [a, b])).toContain("Ortak duvarda");
    expect(doorConflict({ ...next, y: 247.5 }, b, [a])).toContain("temas");
    expect(doorConflict({ ...next, y: 247.6 }, b, [a])).toBeNull();
    const chair = createItem("armchair", 42.5, 147, { w: 85, d: 86 });
    expect(placementError(chair, b, [a, b])).toContain("kapısıyla temas");
    expect(roomError({ ...b, items: [chair] }, [a])).toContain("temas");
    expect(roomError({ ...b, x: 435, items: [chair] }, [a])).toBeNull();
    expect(placementError({ ...chair, x: 52.5 }, b, [a, b])).toContain(
      "kapısıyla temas",
    );
    expect(placementError({ ...chair, x: 52.6 }, b, [a, b])).toBeNull();
    expect(placementError(door, a, [a, { ...b, items: [chair] }])).toContain(
      "Berjer",
    );
    expect(sharedDoors({ ...b, items: [next] }, [a, b])).toHaveLength(0);
    expect(doorConflict(door, a, [a])).toBeNull();
  });
});

describe("Eski ortak duvar kayıtları", () => {
  it("önceki örneği yerleşimlerini değiştirmeden düzenler ve yeni teması reddeder", () => {
    const previous = sample().rooms;
    const [salon, , mutfak] = previous;
    const door = createItem("door", 55, 5, { w: 86 });
    mutfak.items.push(door);
    const art = salon.items.find((i) => i.kind === "art" && i.angle === 90)!;
    art.y = 224;
    for (const room of previous) {
      const rename = { ...room, name: room.name + " 1" };
      expect(roomError(rename, previous, { previous })).toBeNull();
    }
    expect(placementError(door, mutfak, previous)).toContain("temas");
    expect(
      placementError({ ...door, x: 54 }, mutfak, previous, previous),
    ).toContain("temas");
    expect(
      placementError({ ...art, y: 223 }, salon, previous, previous),
    ).toContain("temas");
    expect(roomError({ ...mutfak, x: 1 }, previous, { previous })).toContain(
      "temas",
    );
    expect(
      roomError(
        { ...mutfak, items: mutfak.items.filter((i) => i !== door) },
        previous,
      ),
    ).toBeNull();
  });
});
