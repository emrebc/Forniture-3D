import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { blankRoom, createItem, sample } from "../src/catalog";
import { distance } from "../src/drawing";
import { doorWarning, flush, footprint } from "../src/geometry";
import {
  aimDoor,
  doorPreview,
  DoorFields,
  DoorSymbol,
  startDoor,
} from "../src/PlanDoors";
import { wallFrame } from "../src/wallMath";
import { changeDoorKind } from "../src/planDoorsMath";

describe("Planda kapı yerleşimi", () => {
  it("mevcut kapıyı sürgülü yaparken kimlik, özel ad, ölçüler ve duvar konumunu korur", () => {
    const room = blankRoom();
    const original = createItem("door", 150, 5, {
      name: "Avlu",
      w: 102,
      h: 204,
    });
    room.items = [original];
    const state = startDoor(room, 0, original);
    const next = changeDoorKind(room, state, "balcony");
    const { error, item } = doorPreview(room, next);
    expect(error).toBeNull();
    expect(item).toMatchObject({
      id: original.id,
      name: "Avlu",
      w: 102,
      h: 204,
      x: 150,
      y: 7,
      d: 14,
      kind: "balcony",
    });
    expect(doorPreview(room, changeDoorKind(room, next, "door")).item).toEqual(
      original,
    );
  });
  it("iki çizim yönünde de A'dan kapı kenarına kadar ölçer ve içe açılır", () => {
    const room = blankRoom("Salon", 400, 350, -600, 120);
    for (const points of [room.points, [...room.points].reverse()]) {
      const target = { ...room, points };
      for (let i = 0; i < points.length; i++) {
        const state = {
          ...startDoor(target, i),
          offset: "30,5",
          width: "82.5",
          height: "215",
        };
        const { item, error } = doorPreview(target, state);
        expect(error).toBeNull();
        expect(item).toMatchObject({ kind: "door", w: 82.5, h: 215, base: 0 });
        expect(flush(item, target)).toBe(true);
        const wall = wallFrame(points, i);
        expect(distance(item, wall.at(30.5 + 82.5 / 2, 5))).toBeLessThan(1e-6);
        const [a, b] = footprint(item);
        expect(Math.min(distance(a, wall.a), distance(b, wall.a))).toBeCloseTo(
          30.5,
        );
      }
    }
    expect(room.items).toEqual([]);
  });

  it("sürüklerken en yakın duvarı seçer ve kapıyı köşelerde durdurur", () => {
    const room = blankRoom();
    const initial = startDoor(room, 0);
    expect(initial.offset).toBe("155");
    const moved = aimDoor(room, initial, { x: 405, y: 180 });
    expect(moved).toMatchObject({
      index: 1,
      offset: "135",
      item: initial.item,
    });
    expect(doorPreview(room, moved).item).toMatchObject({
      x: 395,
      y: 180,
      angle: 90,
    });
    expect(aimDoor(room, moved, { x: 400, y: 0 })).toMatchObject({
      index: 1,
      offset: "0",
    });
    expect(aimDoor(room, moved, { x: 400, y: 345 }).offset).toBe("260");
    expect(aimDoor(room, moved, { x: 100, y: 345 })).toMatchObject({
      index: 2,
      offset: "255",
    });
  });

  it("eğik duvarda B köşesine yaslanan kapı taşmaz", () => {
    const room = blankRoom();
    room.points = [
      { x: 100, y: 0 },
      { x: 450, y: 100 },
      { x: 350, y: 450 },
      { x: 0, y: 350 },
    ];
    const state = aimDoor(room, startDoor(room, 0), room.points[1]);
    const { item, error } = doorPreview(room, state);
    expect(error).toBeNull();
    expect(flush(item, room)).toBe(true);
    expect(distance(footprint(item)[1], room.points[1])).toBeLessThan(1e-6);
  });

  it("örnek evdeki kapıları düzenlerken doğru duvarı bulur ve kimliği korur", () => {
    for (const room of sample().rooms) {
      for (const existing of room.items.filter(
        (item) => item.kind === "door",
      )) {
        const state = startDoor(room, 0, existing);
        const { item, error } = doorPreview(room, state);
        expect(error).toBeNull();
        expect(item).toEqual(existing);
      }
    }
  });

  it("geçersiz girişleri reddeder ve çizilebilir önizlemeyi korur", () => {
    const room = blankRoom();
    const initial = startDoor(room, 0);
    for (const patch of [
      { offset: "" },
      { offset: "-1" },
      { width: "x" },
      { height: "," },
      { width: "0" },
      { height: "271" },
      { width: "0,01" },
      { width: "401" },
      { width: "9".repeat(400) },
      { offset: "310,1" },
    ]) {
      const state = { ...initial, ...patch };
      const { item, error } = doorPreview(room, state);
      expect(error).toBeTruthy();
      expect(
        [item.x, item.y, item.w, item.h, item.angle].every(Number.isFinite),
      ).toBe(true);
      const symbol = renderToStaticMarkup(
        createElement(DoorSymbol, {
          item,
          scale: 1,
          screen: (p) => p,
          status: "invalid",
        }),
      );
      expect(symbol).not.toMatch(/NaN|Infinity/);
      expect(symbol).toContain('pointer-events="none"');
    }
  });

  it("katı çakışmayı engeller, yalnızca açılma alanındaki eşyayı uyarı olarak gösterir", () => {
    const room = blankRoom();
    const state = startDoor(room, 0);
    room.items = [createItem("window", 200, 9)];
    expect(doorPreview(room, state).error).toContain("Pencere");
    room.items = [createItem("column", 195, 55)];
    expect(doorPreview(room, state).error).toBeNull();
    const item = doorPreview(room, state).item;
    expect(doorWarning(item, room)).toContain(
      "Kolon kapının açılmasını engelleyebilir.",
    );
  });

  it("boş ölçü girildiğinde etkilenen alanı işaretler", () => {
    const room = blankRoom();
    const state = { ...startDoor(room, 0), height: "" };
    const fields = renderToStaticMarkup(
      createElement(DoorFields, {
        room,
        state,
        change() {},
      }),
    );
    expect(fields).toContain('aria-label="Yükseklik" aria-invalid="true"');
  });
});
