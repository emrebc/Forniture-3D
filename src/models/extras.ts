import type { Item, Part, Kind } from "../types";
import { tint, type Builder, type V } from "./builder";

type Paint = [string, string, string];
const legs: Paint = ["legs", "Ayaklar", "#604635"],
  metal: Paint = ["metal", "Metal aksam", "#9d7d52"],
  handles: Paint = ["handles", "Kulplar", "#735843"];
const bed: Paint[] = [
  ["sheet", "Çarşaf", "#fff8e9"],
  ["quilt", "Yorgan", "#e4d2b7"],
  ["pillow", "Yastık", "#f5eee3"],
  ["throw", "Örtü", "#7c9183"],
];
const borders: Paint[] = [
  ["edge", "Bordür", "#805644"],
  ["pattern", "Desen", "#f5e6c7"],
];
const paints: Partial<Record<Kind, Paint[]>> = {
  roundCoffee: [legs, metal],
  nesting: [legs, ["second", "Alçak sehpa", "#e8d7bd"]],
  bench: [legs, ["frame", "Çerçeve", "#b78b60"]],
  stoolBar: [legs, metal, ["back", "Sırtlık", "#ccb18d"]],
  singleBed: [...bed, legs],
  upholsteredBed: [...bed, legs, ["rightPillow", "Sağ yastık", "#efe3cb"]],
  bunk: [
    ...bed,
    ["ladder", "Merdiven", "#8e633c"],
    ["upper", "Üst yorgan", "#90a6ad"],
  ],
  console: [legs, handles, ["doors", "Kapaklar", "#c4a684"]],
  shoe: [handles, ["doors", "Kapaklar", "#e9dfcb"]],
  dresser: [legs, handles, ["drawers", "Çekmeceler", "#cfaa86"]],
  island: [handles, ["base", "Baza", "#41443f"]],
  mediaWall: [
    ["screen", "TV ekranı", "#2d343b"],
    ["frame", "TV çerçevesi", "#272621"],
    ["drawers", "Alt çekmeceler", "#e7ddca"],
    ["slats", "Dikey çıtalar", "#81573c"],
  ],
  wallShelf: [metal],
  floorMirror: [["glass", "Ayna", "#b9ced1"], legs],
  roundRug: borders,
  runner: borders,
  ficus: [
    ["pot", "Saksı", "#c88b66"],
    ["stem", "Gövde", "#705336"],
    ["soil", "Toprak", "#4e3829"],
    ["tips", "Yeni yapraklar", "#79966a"],
  ],
  arcLamp: [
    ["shade", "Başlık", "#e6cfaf"],
    ["base", "Taban", "#454441"],
    ["light", "Ampul", "#fff0c0"],
  ],
  balcony: [["glass", "Cam", "#bfdee6"], handles, ["rail", "Ray", "#8d9395"]],
};
export function extraParts(i: Item): Part[] | undefined {
  return paints[i.kind]?.map(([key, label, fallback]) => ({
    key,
    label,
    color: i.parts?.[key] ?? fallback,
  }));
}
export const extraColors = (i: Item): Record<string, string> =>
  Object.fromEntries((extraParts(i) ?? []).map((p) => [p.key, p.color]));
const both = [-1, 1];
const tau = Math.PI * 2;
type Palette = Record<string, string>;
function feet(
  b: Builder,
  x: number,
  z: number,
  h: number,
  r: number,
  c: string,
  spread = 1,
) {
  for (const a of both)
    for (const f of both)
      b.tube(
        [x * a * spread, 0, z * f * spread],
        [x * a, h, z * f],
        r * 0.73,
        c,
        "oak",
        r,
      );
}
function bedModel(b: Builder, i: Item, p: Palette) {
  const bunk = i.kind === "bunk",
    large = i.kind === "upholsteredBed",
    w = large ? 178 : 98,
    c = i.color;
  if (bunk) {
    for (const a of both)
      for (const f of both)
        b.box([(a * w) / 2, 87, 99 * f], [6, 174, 6], c, 1, "oak");
    for (const y of [15, 115, 146, 164]) {
      for (const z of both) b.box([0, y, z * 99], [w, 12, 5], c, 1, "oak");
      if (y > 140) {
        b.box([-w / 2, y, 0], [5, 9, 198], c, 1, "oak");
        b.box([w / 2, y, -16], [5, 9, 168], c, 1, "oak");
      }
    }
    for (const z of [61, 95])
      b.box([54, 86, z], [5, 172, 5], p.ladder, 1, "oak");
    for (let y = 18; y < 160; y += 24)
      b.box([54, y, 78], [4, 4, 34], p.ladder, 1, "oak");
  } else {
    feet(b, w * 0.43, 88, 12, 4, p.legs);
    b.box(
      [0, large ? 59 : 44, -101],
      [w + 6, large ? 118 : 88, 11],
      c,
      4,
      "weave",
    );
    if (large)
      for (let n = -4; n <= 4; n++)
        b.box([20 * n, 76, -95], [19.6, 80, 9], c, 4, "weave", undefined, 1);
  }
  for (const y of bunk ? [11, 111] : [18]) {
    b.box([0, y, 0], [w, bunk ? 13 : 22, 198], c, 3, bunk ? "oak" : "weave");
    b.box([0, y + 17, 0], [w - 4, 16, 192], p.sheet, 6, "weave");
    const cover = y > 100 ? p.upper : p.quilt;
    b.box(
      [0, y + 24, 27],
      [w - 2, 10, 143],
      cover,
      4.9,
      "weave",
      undefined,
      1.6,
    );
    b.box([0, y + 30, -36], [w - 3, 5, 18], tint(cover, 1.08), 2.4, "weave");
    b.box([0, y + 30, 66], [w, 5, 38], p.throw, 2.4, "weave");
    for (const x of large ? [-42, 42] : [0])
      b.box(
        [x, y + 34, -69],
        [72, 16, 40],
        x > 0 ? p.rightPillow : p.pillow,
        7,
        "weave",
        [0.13, 0.03, 0],
        3,
      );
  }
}
function storage(b: Builder, i: Item, p: Palette) {
  const media = i.kind === "mediaWall",
    dresser = i.kind === "dresser",
    shoe = i.kind === "shoe",
    island = i.kind === "island";
  const w = media ? 250 : dresser ? 112 : shoe ? 98 : 180,
    h = media ? 40 : shoe ? 105 : dresser ? 82 : island ? 80 : 64,
    c = i.color;
  const d = island ? 78 : shoe ? 30 : 42;
  if (island || shoe)
    b.box([0, 4, 0], [w - 6, 8, d - 5], island ? p.base : tint(c, 0.65), 1);
  else if (!media) feet(b, w / 2 - 8, 16, 12, 3, p.legs, 1.04);
  const y = media ? 12 : shoe || island ? 8 : 12;
  b.box([0, y + h / 2, 0], [w, h, d], tint(c, 0.78), 1, "oak");
  b.box([0, y + h + 1, 0], [w + 2, 3, d + 2], c, 1, "oak");
  if (island)
    b.box([0, y + h + 4, -4], [w + 6, 5, d + 12], i.counter, 1.3, "porcelain");
  if (media) {
    b.box([0, 98, -22], [w, 196, 4], c, 1, "oak");
    for (let k = 0; k < 12; k++)
      b.box([-121 + k * 5, 99, -19], [3, 194, 3], p.slats, 0.6, "oak");
    b.box([10, 119, -14], [147, 84, 5], p.frame, 1.3, "metal");
    b.box([10, 119, -11], [144, 81, 1], p.screen, 0.3, "glass");
  }
  const nx = media ? 4 : shoe || dresser ? 1 : Math.max(1, i.doors),
    ny = dresser ? 4 : shoe ? 3 : 1;
  for (let col = 0; col < nx; col++)
    for (let row = 0; row < ny; row++) {
      const x = w * ((col + 0.5) / nx - 0.5),
        level = y + (h * (row + 0.5)) / ny;
      b.box(
        [x, level, d / 2 + 0.8],
        [w / nx - 0.9, h / ny - 1, 2.4],
        island ? c : (p.doors ?? p.drawers),
        1,
        island ? "matte" : "oak",
      );
      if (!media) {
        const hx =
          ny === 1 ? x + (((col % 2 === 0 ? 1 : -1) * w) / nx) * 0.34 : x;
        b.box(
          [hx, level + (shoe ? 10 : 0), d / 2 + 3],
          [ny === 1 ? 1.6 : 24, ny === 1 ? 15 : 1.6, 2.2],
          p.handles,
          0.7,
          "metal",
        );
      }
    }
}
function sliding(b: Builder, c: string, p: Palette) {
  for (const f of both) {
    b.box([85 * f, 111, 0], [4, 222, 14], c, 0.6, "metal");
    b.box([0, 111 + 109 * f, 0], [170, 4, 14], p.rail, 0.6, "metal");
    const x = 40 * f,
      z = 3 * f;
    b.box([x, 111, z], [78, 208, 1], p.glass, 0.2, "glass");
    for (const a of both) {
      b.box([x + a * 41, 111, z], [4, 213, 5], c, 0.45, "metal");
      b.box([x, 111 + a * 104, z], [82, 6, 5], c, 0.5, "metal");
    }
    b.box([x + f * 36, 106, z + 4], [2, 25, 3], p.handles, 0.7, "metal");
  }
}
export function extraModel(b: Builder, i: Item) {
  const p = extraColors(i),
    c = i.color;
  const disk = (
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    col: string,
    wood = true,
  ) => b.tube([x, y, z], [x, y + h, z], r, col, wood ? "oak" : "metal", r, 56);
  switch (i.kind) {
    case "singleBed":
    case "upholsteredBed":
    case "bunk":
      bedModel(b, i, p);
      break;
    case "console":
    case "dresser":
    case "island":
    case "mediaWall":
    case "shoe":
      storage(b, i, p);
      break;
    case "balcony":
      sliding(b, c, p);
      break;
    case "wallShelf":
      for (const f of both) {
        b.box([0, 20 + 18 * f, 0], [108, 3, 26], c, 0.8, "oak");
        b.box([40 * f, 20, 0], [2.2, 40, 26], p.metal, 0.5, "metal");
      }
      break;
    case "floorMirror":
      feet(b, 28, 4, 27, 2, p.legs);
      b.box([0, 99, 0], [68, 166, 5], c, 2, "oak");
      b.box([0, 99, 2.6], [61, 159, 1], p.glass, 0.3, "glass");
      break;
    case "bench":
      feet(b, 51, 15, 30, 3, p.legs, 1.08);
      b.box([0, 30, 0], [122, 5, 44], p.frame, 2, "oak");
      for (const x of [-40, 0, 40])
        b.box([x, 39, 0], [40, 14, 45], c, 6, "weave", undefined, 1);
      break;
    case "stoolBar":
      feet(b, 15, 15, 64, 2.6, p.legs, 1.34);
      for (const a of both) {
        b.tube([18 * a, 22, 18], [18 * a, 22, -18], 1, p.metal, "metal");
        b.tube([18, 22, a * 18], [-18, 22, a * 18], 1, p.metal, "metal");
        b.box([a * 15, 77, -17], [4, 33, 4], p.legs, 1, "oak");
      }
      b.box([0, 65, 0], [44, 8, 42], c, 3, "weave", undefined, 1);
      b.box([0, 88, -18], [44, 17, 6], p.back, 3, "weave");
      break;
    case "roundCoffee":
      disk(0, 34, 0, 45, 4, c);
      disk(0, 0, 0, 24, 3, p.metal, false);
      for (let n = 0; n < 32; n++) {
        const a = (n * tau) / 32;
        b.tube(
          [20 * Math.cos(a), 3, 20 * Math.sin(a)],
          [20 * Math.cos(a), 34, 20 * Math.sin(a)],
          2.1,
          p.legs,
          "oak",
        );
      }
      break;
    case "nesting":
      for (const a of both) {
        const x = a * 23,
          z = 6 * a,
          h = a === 1 ? 30 : 43,
          r = a === 1 ? 24 : 33;
        disk(x, h, z, r, 3, a === 1 ? p.second : c);
        for (let n = 0; n < 3; n++) {
          const angle = (n * tau) / 3 + Math.PI / 2;
          b.tube(
            [x + r * 0.87 * Math.cos(angle), 0, z + r * 0.87 * Math.sin(angle)],
            [x + r * 0.7 * Math.cos(angle), h, z + r * 0.7 * Math.sin(angle)],
            1.5,
            p.legs,
            "oak",
            2,
          );
        }
      }
      break;
    case "roundRug":
      for (const [j, r] of [94, 88, 84, 78, 36, 33].entries())
        b.tube(
          [0, 0, 0],
          [0, 1 + 0.05 * j, 0],
          r,
          [p.edge, p.pattern, p.edge, c, p.pattern, c][j],
          "weave",
          r,
          72,
        );
      break;
    case "runner":
      b.box([0, 0.4, 0], [80, 0.8, 251], c, 0.2, "weave");
      for (const f of both) {
        b.box([f * 35, 0.8, 0], [3, 0.12, 245], p.edge, 0, "weave");
        b.box([0, 0.8, f * 119], [68, 0.12, 5], p.edge, 0, "weave");
        for (let j = -18; j <= 18; j++)
          b.box([2 * j, 0.3, f * 126], [1.4, 0.45, 5], p.pattern, 0, "weave");
      }
      for (let j = -3; j <= 3; j++) {
        b.box([0, 0.85, 32 * j], [22, 0.12, 22], p.pattern, 0, "weave", [
          0,
          Math.PI / 4,
          0,
        ]);
        b.box([0, 0.94, 32 * j], [13, 0.12, 13], p.edge, 0, "weave", [
          0,
          Math.PI / 4,
          0,
        ]);
      }
      break;
    case "ficus":
      b.tube([0, 0, 0], [0, 36, 0], 16, p.pot, "matte", 22, 32);
      b.tube([0, 35, 0], [0, 36.2, 0], 20, p.soil, "matte", 20, 32);
      for (let j = 0; j < 3; j++) {
        const top = 160 - j * 28,
          a = j * 2.4,
          dx = 13 * Math.sin(a),
          dz = 13 * Math.cos(a);
        b.tube([0, 35, 0], [dx, top, dz], 1.5, p.stem, "oak", 0.8);
        for (let k = 0; k < 10; k++) {
          const t = a + k * 2.4,
            y = top - 6 * k,
            r = 12;
          b.oval(
            [
              (dx * y) / top + Math.sin(t) * r,
              y,
              (dz * y) / top + Math.cos(t) * r,
            ],
            [7, 2, 16],
            tint(k < 2 ? p.tips : c, 0.78 + 0.07 * (k % 5)),
            "leaf",
            [-0.37, t, 0],
          );
        }
      }
      break;
    case "arcLamp": {
      disk(-32, 0, 0, 19, 5, p.base, false);
      b.tube([-32, 5, 0], [-32, 130, 0], 1.4, c, "metal");
      let prev: V = [-32, 130, 0];
      for (let k = 1; k <= 23; k++) {
        const a = (k * Math.PI) / 23,
          next: V = [-32 * Math.cos(a), 130 + 46 * Math.sin(a), 0];
        b.tube(prev, next, 1.25, c, "metal");
        prev = next;
      }
      b.lathe(
        [32, 108, 0],
        [
          [20, 0],
          [20, 4],
          [18, 11],
          [14, 16],
          [8, 20],
          [3, 22],
          [0, 22],
        ],
        p.shade,
        "metal",
      );
      b.oval([32, 111, 0], [7, 7, 7], p.light, "light");
      break;
    }
  }
}
