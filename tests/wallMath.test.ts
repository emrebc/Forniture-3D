import { describe, expect, it } from "vitest";
import { blankRoom, createItem, sample } from "../src/catalog";
import {
  area,
  footprint,
  placementError,
  roomError,
  continuousWalls,
  changeItem,
  refitItem,
  flush,
} from "../src/geometry";
import { wallPreview } from "../src/wallMath";
import type { WallDetailSpec } from "../src/wallMath";

const detail: WallDetailSpec = {
  mode: "beam",
  index: 0,
  width: 120,
  offset: 30,
  depth: 25,
  drop: 40,
};
const beam = createItem("beam");

describe("kiriş ve duvar detayı", () => {
  it("kirişi doğru duvara, tavandan sarkacak şekilde ekler", () => {
    const room = blankRoom();
    for (const points of [room.points, [...room.points].reverse()]) {
      for (let index = 0; index < points.length; ++index) {
        const input = { ...room, points, height: 315 };
        const { next, patch, error } = wallPreview(
          input,
          [input],
          { ...detail, index },
          beam,
        );
        expect(error).toBeNull();
        expect(next.points).toEqual(points);
        expect(next.items[0]).toMatchObject({
          kind: "beam",
          w: 120,
          d: 25,
          base: 275,
          h: 40,
        });
        for (const p of patch) {
          expect(
            footprint(next.items[0]).some(
              (q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6,
            ),
          ).toBe(true);
        }
        expect(input.items).toHaveLength(0);
      }
    }
  });
  it("eğik duvarda yuvarlanan tam uzunluk köşede milimetrik taşma yapmaz", () => {
    const room = blankRoom();
    room.points = [
      { x: 100, y: 0 },
      { x: 450, y: 100 },
      { x: 350, y: 450 },
      { x: 0, y: 350 },
    ];
    const { next, error } = wallPreview(
      room,
      [room],
      { ...detail, width: 364.005, offset: 0 },
      beam,
    );
    expect(error).toBeNull();
    expect(next.items[0].w).toBeCloseTo(Math.hypot(350, 100), 8);
  });
  it("yeterli yükseklik varsa kirişin altındaki eşyayı korur", () => {
    const room = blankRoom();
    room.items = [createItem("wardrobe", 100, 30)];
    const { next, error } = wallPreview(room, [room], detail, beam);
    expect(error).toBeNull();
    expect(next.items[0]).toEqual(room.items[0]);
    expect(
      wallPreview(room, [room], { ...detail, drop: 60 }, beam).error,
    ).toContain("Gardırop");
    expect(
      placementError(createItem("wardrobe", 100, 30, { h: 240 }), {
        ...next,
        items: [next.items[1]],
      }),
    ).toContain("Kiriş");
  });
  it("her iki köşede ve duvar boyunca alanı gerçek ölçülerle değiştirir", () => {
    const room = blankRoom();
    const original = area(room.points);
    for (const mode of ["projection", "recess"] as const)
      for (const [offset, width] of [
        [0, 100],
        [125, 150],
        [300, 100],
        [0, 400],
      ]) {
        const { next, error } = wallPreview(
          room,
          [room],
          { ...detail, mode, offset, width },
          beam,
        );
        expect(error).toBeNull();
        expect(area(next.points)).toBe(
          original + (mode === "projection" ? -1 : 1) * width * detail.depth,
        );
        expect(next.items).toEqual([]);
      }
    expect(area(room.points)).toBe(original);
  });
  it("duvar taşındığında kapıyı yeniden hizalar, kilitli kapıyı yerinden oynatmaz", () => {
    const room = blankRoom();
    room.items = [createItem("door", 100, 5)];
    const spec = {
      ...detail,
      mode: "projection" as const,
      width: 400,
      offset: 0,
    };
    const { next, error } = wallPreview(room, [room], spec, beam);
    expect(error).toBeNull();
    expect(next.items[0]).toMatchObject({ x: 100, y: 30 });
    expect(room.items[0].y).toBe(5);
    room.items[0].locked = true;
    expect(wallPreview(room, [room], spec, beam).error).toContain("Kapı");
  });
  it("duvarı geçen ölçüleri, ters dönen odaları ve kesişimleri reddeder", () => {
    const room = blankRoom(),
      other = blankRoom("Komşu", 400, 300, 0, -300);
    for (const patch of [
      { drop: 270 },
      { depth: -1 },
      { width: 380 },
      { offset: NaN },
      { mode: "projection", width: 400, depth: 360, offset: 0 },
      { mode: "projection", depth: 355 },
    ] as const)
      expect(
        wallPreview(room, [room], { ...detail, ...patch }, beam).error,
      ).toBeTruthy();
    expect(
      wallPreview(room, [room, other], { ...detail, mode: "recess" }, beam)
        .error,
    ).toContain("Komşu");
  });
  it("örnek salondaki mevcut kirişe dokunmadan uzun duvarı düzenler", () => {
    const { rooms } = sample(),
      room = rooms[0];
    const index = room.points.findIndex(
      (p, i) => room.points[(i + 1) % room.points.length].x - p.x === -540,
    );
    for (const mode of ["beam", "projection", "recess"] as const) {
      const { next, error } = wallPreview(
        room,
        rooms,
        { ...detail, mode, index, width: 160, depth: 28, offset: 0 },
        beam,
      );
      expect(error).toBeNull();
      expect(roomError(next, rooms)).toBeNull();
    }
  });
});

describe("kiriş ve oda ölçüleri", () => {
  it("aynı doğru üzerindeki başlangıç noktasını tek duvarda birleştirir", () => {
    const room = blankRoom();
    room.points = continuousWalls([
      { x: 0, y: 0 },
      { x: 480, y: 0 },
      { x: 480, y: 390 },
      { x: -20, y: 390 },
      { x: -20, y: 0 },
    ]);
    expect(room.points).toHaveLength(4);
    expect(room.points[0]).toEqual({ x: -20, y: 0 });
    const { next, error } = wallPreview(
      room,
      [room],
      { ...detail, offset: 0, width: 500 },
      beam,
    );
    expect(error).toBeNull();
    expect(next.items[0].w).toEqual(500);
  });
  it("tavan yüksekliğini değiştirince sarkmayı ve elle verilen alt kotu korur", () => {
    const room = blankRoom();
    const changed = { ...room, height: 305 };
    const anchored = { ...beam, base: 230, h: 40 };
    expect(refitItem(anchored, room, changed).base).toBe(265);
    expect(refitItem({ ...anchored, locked: true }, room, changed).base).toBe(
      230,
    );
    expect(refitItem({ ...anchored, base: 215 }, room, changed).base).toBe(215);
  });
  it("duvara bitişik kirişin derinliği ve uzunluğu düzenlenirken duvara yaslar", () => {
    const room = blankRoom();
    for (let index = 0; index < 4; index++) {
      const { next } = wallPreview(room, [room], { ...detail, index }, beam);
      const resized = changeItem(next.items[0], { d: 55, w: 230, h: 48 }, room);
      expect(resized.base).toBe(222);
      expect(flush(resized, room)).toBe(true);
      expect(placementError(resized, room)).toBeNull();
    }
  });
  it("temasta net yüksekliği ve eşyanın üst noktasını karşılaştırır", () => {
    const room = blankRoom();
    const { next } = wallPreview(room, [room], detail, beam);
    const cabinet = createItem("wardrobe", 105, 30, { h: 230 });
    expect(placementError(cabinet, next)).toContain("230 cm");
    expect(placementError({ ...cabinet, h: 229.9 }, next)).toBeNull();
  });
});
