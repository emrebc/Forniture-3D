import { describe, expect, it } from "vitest";
import { blankRoom, catalog, createItem, sample } from "../src/catalog";
import { findSpot } from "../src/geometry";
import type { Item, Project, Room } from "../src/types";
import { parseProject, projectLimits } from "../src/validation";

const parse = (value: unknown) => parseProject(JSON.stringify(value));
const makeRoom = (patch: Partial<Room> = {}) => ({
  ...blankRoom("Çalışma"),
  ...patch,
});
const project = (...rooms: Room[]): Project => ({ name: "Ölçülerim", rooms });
const single = (opts: Partial<Item> = {}) =>
  project(makeRoom({ items: [createItem("wardrobe", 150, 100, opts)] }));

describe("Forniture 3D file import and browser recovery", () => {
  it("round-trips the furnished demo, including optional boolean settings", () => {
    const original = sample();
    original.rooms[0].items[0].locked = true;
    original.rooms[0].items[1].decor = false;
    expect(parse(original)).toStrictEqual(original);
    expect(parseProject("\uFEFF" + JSON.stringify(original))).toStrictEqual(
      original,
    );
  });
  it("imports every catalog entry with its normal dimensions and colors", () => {
    const rooms = catalog.map((entry, j) => {
      const r = makeRoom({ x: j * 420 });
      const item = findSpot(createItem(entry.kind, 200, 175), r);
      r.items = [item!];
      return r;
    });
    for (let i = 0; i < rooms.length; i += projectLimits.rooms) {
      const batch = project(...rooms.slice(i, i + projectLimits.rooms));
      expect(parse(batch)).toStrictEqual(batch);
    }
  });
  it("drops fields outside the schema at every level", () => {
    const p = single();
    const raw = JSON.stringify(p).replaceAll(
      "{",
      '{"__proto__":{"invalid":true},"extra":"value",',
    );
    expect(parseProject(raw)).toStrictEqual(p);
    expect({}).not.toHaveProperty("invalid");
  });
  it("rejects malformed and oversized files including multibyte text", () => {
    expect(() => parseProject("abc")).toThrow(/JSON/);
    expect(() => parseProject(" ".repeat(projectLimits.bytes + 1))).toThrow(
      /5 MB/,
    );
    expect(() => parseProject("ö".repeat(projectLimits.bytes / 2 + 1))).toThrow(
      /5 MB/,
    );
    for (const input of [
      42,
      null,
      [],
      {},
      project(),
      { name: " ", rooms: [] },
      { name: "a", rooms: "[]" },
    ]) {
      expect(() => parse(input)).toThrow(Error);
    }
  });
  it("rejects missing/excessive names and controls", () => {
    expect(() => parse({ ...sample(), name: "a".repeat(81) })).toThrow(
      /Proje adı/,
    );
    expect(() => parse(project(makeRoom({ name: "b".repeat(61) })))).toThrow(
      /Oda adı/,
    );
    for (const name of ["  ", "a\nb", "c".repeat(61)])
      expect(() => parse(single({ name }))).toThrow(/Eşya adı/);
  });
  it("requires unique nonempty identifiers across rooms and items", () => {
    const a = makeRoom(),
      b = makeRoom({ id: a.id, x: 500 });
    expect(() => parse(project(a, b))).toThrow(/kimliği/);
    const p = single();
    p.rooms[0].items[0].id = p.rooms[0].id;
    expect(() => parse(p)).toThrow(/kimliği/);
    for (const id of ["", "__proto__", "constructor", "a/b", "a".repeat(129)])
      expect(() => parse(single({ id }))).toThrow(/kimliği/);
  });
  it("bounds collections before geometric evaluation", () => {
    expect(() =>
      parse(project(...Array.from({ length: 31 }, () => makeRoom()))),
    ).toThrow(/30/);
    expect(() =>
      parse(project(makeRoom({ points: Array(101).fill({ x: 0, y: 0 }) }))),
    ).toThrow(/100/);
    expect(() =>
      parse(project(makeRoom({ items: Array(151).fill({}) }))),
    ).toThrow(/150/);
    const r = () =>
      makeRoom({ items: Array.from({ length: 150 }, () => createItem("rug")) });
    expect(() => parse(project(r(), r(), r(), r(), r()))).toThrow(/600/);
  });
  it("accepts the maximum number of touching rooms and well-separated objects", () => {
    const rooms = Array.from({ length: 30 }, (_, j) =>
      makeRoom({ x: j * 400 }),
    );
    for (const r of rooms.slice(0, 4)) {
      r.items = Array.from({ length: 150 }, (_, k) =>
        createItem("column", 10 + (k % 15) * 20, 10 + Math.floor(k / 15) * 20, {
          w: 10,
          d: 10,
        }),
      );
    }
    expect(parse(project(...rooms)).rooms).toHaveLength(30);
  });
  it("rejects nonnumeric fields, infinities and dimensions beyond the editor limits", () => {
    const raw = JSON.stringify(single()).replace('"w":180', '"w":1e999');
    expect(() => parseProject(raw)).toThrow(/Genişlik/);
    for (const o of [
      { x: null },
      { y: "1" },
      { x: -1e8 },
      { h: 0 },
      { w: 0.01 },
      { d: 100001 },
      { base: -1 },
      { angle: false },
    ]) {
      expect(() => parse(single(o as Partial<Item>))).toThrow();
    }
    expect(() => parse(project(makeRoom({ height: 100001 })))).toThrow(/Tavan/);
    expect(() =>
      parse(
        project(
          makeRoom({
            points: [
              { x: 1e8, y: 10 },
              { x: 10, y: 10 },
              { x: 0, y: 0 },
            ],
          }),
        ),
      ),
    ).toThrow(/konumu/);
  });
  it("requires known models and typed optional fields", () => {
    for (const patch of [
      { kind: "unknown" },
      { locked: 1 },
      { decor: "true" },
      { locked: null },
    ]) {
      expect(() => parse(single(patch as Partial<Item>))).toThrow();
    }
  });
  it("restricts all colors to six-digit hexadecimal values", () => {
    for (const color of [
      "#ffffffg",
      "#fff",
      "red",
      "url(https://example.org)",
    ]) {
      expect(() => parse(single({ color }))).toThrow(/renk/);
      expect(() => parse(single({ counter: color }))).toThrow(/renk/);
      expect(() => parse(project(makeRoom({ floor: color })))).toThrow(/renk/);
      expect(() => parse(project(makeRoom({ wall: color })))).toThrow(/renk/);
    }
  });
  it("allows zero doors only for blind corners and limits counts to whole numbers up to 24", () => {
    for (const kind of [
      "kitchen",
      "cabinet",
      "wardrobe",
      "hobUnit",
      "sinkUnit",
    ] as const) {
      if (kind === "kitchen" || kind === "wardrobe")
        expect(parse(single({ kind, doors: 0 })).rooms[0].items[0].doors).toBe(
          0,
        );
      else expect(() => parse(single({ kind, doors: 0 }))).toThrow(/Kapak/);
      for (const doors of [-1, 1.5, 25])
        expect(() => parse(single({ kind, doors }))).toThrow(/Kapak/);
      expect(parse(single({ kind, doors: 24 })).rooms[0].items[0].doors).toBe(
        24,
      );
    }
  });
  it("never imports intersecting walls, overlapping rooms or illegal placements", () => {
    expect(() => parse(project(makeRoom(), makeRoom()))).toThrow(/çakışıyor/);
    expect(() =>
      parse(
        project(
          makeRoom({
            points: [
              { x: 0, y: 0 },
              { x: 10, y: 10 },
              { x: 0, y: 10 },
              { x: 10, y: 0 },
            ],
          }),
        ),
      ),
    ).toThrow(/kesişiyor/);
    expect(() => parse(single({ x: 10 }))).toThrow(/sınır/);
    expect(() => parse(single({ base: 230 }))).toThrow(/tavan/);
    expect(() => parse(single({ kind: "door" }))).toThrow(/duvara/);
    expect(() =>
      parse(
        project(
          makeRoom({
            items: [createItem("side", 100, 100), createItem("side", 148, 100)],
          }),
        ),
      ),
    ).toThrow(/temas/);
  });
});
