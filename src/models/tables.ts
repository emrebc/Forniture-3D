import { Builder, tint } from "./builder";
import { modelColors } from "../modelParts";
import { bookStack, bouquet } from "./decor";
import { sinkTop, hob } from "./counters";
import { allowsBlindCorner, hasCounter } from "../catalog";
import type { Item } from "../types";

export function coffee(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  b.box([0, 36.6, 0], [115, 4.8, 64], c, 2.3, "oak");
  b.box([0, 33.8, 0], [106, 1.6, 55], tint(c, 0.71), 0.6, "oak");
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      b.tube(
        [i * 49, 0, j * 24],
        [i * 44, 34, j * 20],
        2.8,
        tint(p.legs, 0.85),
        "oak",
        4.3,
      );
    }
  b.box([0, 12, 0], [92, 3.1, 46], tint(p.shelf, 0.82), 1.4, "oak");
  bookStack(b, [-14, 13.7, 10], p);
}

export function side(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  b.box([0, 51, 0], [47, 4, 47], c, 1.7, "oak");
  b.box([0, 12, 0], [41, 2.5, 41], p.shelf, 1, "oak");
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      b.tube(
        [i * 20, 0, j * 20],
        [i * 18, 50, j * 18],
        2.3,
        tint(p.legs, 0.89),
        "oak",
        2.6,
      );
}

function rectangular(
  b: Builder,
  c: string,
  w: number,
  d: number,
  legs: string,
) {
  b.box([0, 74, 0], [w, 4, d], c, 1.8, "oak");
  for (const i of [-1, 1]) {
    b.box([i * (w / 2 - 11), 69, 0], [3, 7, d - 18], tint(c, 0.83), 0.7, "oak");
    b.box([0, 69, i * (d / 2 - 9)], [w - 20, 7, 3], tint(c, 0.83), 0.7, "oak");
    for (const j of [-1, 1])
      b.tube(
        [i * (w / 2 - 7), 0, j * (d / 2 - 6)],
        [i * (w / 2 - 12), 73, j * (d / 2 - 10)],
        2.2,
        tint(legs, 0.93),
        "oak",
        3.7,
      );
  }
}

export function desk(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  rectangular(b, c, 125, 60, p.legs);
  b.box([27, 64, 21], [43, 13, 13], tint(c, 0.68), 0.6, "oak");
  b.box([27, 64, 28], [42, 12, 2], p.drawers, 0.55, "oak");
  b.box([27, 64, 29.5], [14, 1.2, 1.7], p.handles, 0.48, "metal");
}

export function roundTable(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  b.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [26, 0],
      [28, 2],
      [28, 3],
      [21, 5],
      [12, 8],
      [11, 12],
      [11, 65],
      [21, 72],
      [0, 72],
    ],
    tint(p.legs, 0.91),
    "oak",
    44,
  );
  b.lathe(
    [0, 0, 0],
    [
      [0, 71],
      [53, 71],
      [55, 72],
      [55, 75],
      [54, 76],
      [0, 76],
    ],
    c,
    "oak",
    60,
  );
}

export function chair(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const i of [-1, 1]) {
    b.tube([20 * i, 0, 17], [17 * i, 43, 15], 1.7, p.legs, "oak", 2.3);
    b.tube([19 * i, 0, -20], [18 * i, 43, -16], 1.65, p.legs, "oak", 2.35);
    b.tube([18 * i, 42, -16], [19 * i, 81, -24], 2.35, c, "oak", 2.17);
    b.box([i * 18, 41, 0], [3, 5, 34], c, 0.7, "oak");
  }
  b.box([0, 43, 0], [46, 3.8, 41], c, 1.7, "oak");
  b.box([0, 46, 0], [45, 5, 39], p.seat, 2.4, "weave", undefined, 0.75);
  b.box([0, 76, -23], [45, 19, 5], c, 2.2, "oak", [-0.21, 0, 0]);
  b.box([0, 76, -20], [40, 15, 5], p.back, 2.2, "weave", [-0.21, 0, 0], 0.44);
}

export function tv(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const x of [-75, 75])
    for (const z of [-15, 15])
      b.tube([x, 0, z], [x, 11, z], 2.2, p.legs, "metal", 2.7);
  b.box([0, 24, -5], [178, 29, 31], tint(c, 0.43), 0.8, "oak");
  for (const y of [10, 38]) b.box([0, y, 0], [180, 3, 43], c, 1.1, "oak");
  for (const x of [-88, -32, 32, 88])
    b.box([x, 24, 0], [2.5, 26, 43], c, 0.55, "oak");
  for (const i of [-1, 1]) {
    b.box([i * 60, 24, 19], [53, 24, 3], tint(p.doors, 0.66), 0.55, "oak");
    for (let j = 0; j < 18; j++)
      b.box(
        [i * 60 + 1.49 * (2 * j - 17), 24, 21],
        [2.26, 24, 2.6],
        p.slats,
        0.55,
        "oak",
      );
    b.tube([41 * i, 40, 8], [39 * i, 48, -3], 1.2, p.stand, "metal");
    b.tube([41 * i, 40, -14], [39 * i, 48, -3], 1.2, p.stand, "metal");
  }
  b.box([0, 24, 12], [61, 2, 20], p.shelf, 0.4, "oak");
  b.box([0, 18, 10], [36, 7, 21], p.player, 0.42);
  bookStack(b, [-6, 25.2, 9], p);
  b.box([0, 88, -4], [142, 82, 5], p.frame, 1.5, "glass");
  b.box([0, 88, -1.5], [139, 79, 0.75], p.screen, 0.25, "glass");
  b.box([0, 47.9, -1], [5.2, 0.55, 0.22], p.badge);
}

export function cabinetry(b: Builder, item: Item) {
  const kitchen = hasCounter(item.kind);
  const wardrobe = item.kind === "wardrobe";
  const c = item.color,
    p = modelColors(item);
  const blind = allowsBlindCorner(item.kind) && item.doors === 0;
  const count = Math.min(24, Math.max(1, Math.round(item.doors)));
  const h = wardrobe ? 220 : kitchen ? 90 : 110;
  const d = wardrobe ? 60 : kitchen ? 62 : 44;
  const w = Math.max(44, Math.min(760, item.w));
  const top = kitchen ? h - 4 : h - 2;
  const bot = 8;
  const y = (top + bot) / 2;
  const height = top - bot;
  const gap = Math.min(1.05, (w / count) * 0.06);
  const wood = kitchen ? "matte" : "oak";
  b.box([0, 4, -1], [w - 7, 8, d - 9], tint(p.base, 0.62), 0.6, wood);
  b.box([0, y, -2], [w - 1, height, d - 5], tint(c, 0.43), 0.6, wood);
  for (const i of [-1, 1])
    b.box([i * (w / 2 - 1.2), y, -1], [2.2, height, d - 3], c, 0.45, wood);
  b.box([0, bot, 0], [w, 2, d - 1], c, 0.52, wood);
  const pw = (w - 5) / count;
  for (let i = 0; i < count; i++) {
    const x = pw * (i + 0.5 - count / 2);
    b.box(
      [x, y + 0.35, d / 2 - 1.33],
      [pw - gap, height - 1.52, 2.4],
      p.doors,
      0.64,
      wood,
    );
    if (blind) continue;
    if (kitchen)
      b.box(
        [x, top - 5, d / 2 + 0.9],
        [pw * 0.39, 1.4, 2],
        p.handles,
        0.5,
        "metal",
      );
    else {
      const sign = i % 2 === 0 ? 1 : -1;
      b.box(
        [x + sign * pw * 0.33, y, d / 2 + 1.45],
        [1.28, wardrobe ? 39 : 17, 2.8],
        p.handles,
        0.5,
        "metal",
      );
    }
  }
  if (item.kind === "sinkUnit") return sinkTop(b, w + 1.6, item.counter, p);
  if (item.kind === "hobUnit") hob(b, w + 1.6, p);
  b.box(
    [0, (h + top) / 2, 0],
    [w + 1.6, h - top, d + 1],
    kitchen ? item.counter : p.top,
    0.84,
    kitchen ? "matte" : "oak",
  );
}

export function nightstand(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      b.tube(
        [i * 18, 0, j * 15],
        [i * 15, 12, j * 13],
        1.9,
        p.legs,
        "oak",
        2.5,
      );
  b.box([0, 30, 0], [47, 35, 38], tint(c, 0.57), 1, "oak");
  for (const y of [12, 48]) b.box([0, y, 0], [49, 3, 42], c, 1.2, "oak");
  for (const y of [21.5, 38.5]) {
    b.box([0, y, 19], [46, 16, 3], p.drawers, 0.64, "oak");
    b.tube([0, y, 20], [0, y, 23], 1.5, p.handles, "metal");
  }
}

export function shelf(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const i of [-1, 1]) b.box([i * 48, 95, 0], [4, 190, 32], c, 0.6, "oak");
  for (let i = 0; i < 6; i++) {
    const y = 10 + i * 35.6;
    b.box([0, y, 0], [95, 3.4, 32], p.shelf, 0.6, "oak");
    if (i === 5) break;
    const palette = [
      "#56624a",
      "#d9ccb4",
      "#b46840",
      "#d1ac6d",
      "#6b7672",
      "#c9b8a2",
    ];
    const sign = i % 2 === 0 ? 1 : -1;
    let x = -45;
    for (let j = 0; j < 8; j++) {
      const width = 3 + b.random() * 4;
      const h = 19 + 9 * b.random();
      const index = Math.floor(b.random() * palette.length);
      const col = item.parts?.spines
        ? tint(p.spines, 0.7 + index * 0.095)
        : palette[index];
      b.box(
        [(x + width / 2) * sign, y + 1.7 + h / 2, 1],
        [width, h, 22],
        col,
        0.52,
      );
      b.box(
        [(x + width / 2) * sign, y + 6, 12.02],
        [width * 0.82, 0.9, 0.3],
        p.labels,
      );
      x += width + 0.4;
    }
    if (i === 2) bouquet(b, [24, y + 1.72, 1], p);
    else bookStack(b, [27 * sign, y + 1.72, 3], p);
  }
}

export function fridge(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  b.box([0, 92, -4], [73, 184, 62], tint(c, 0.71), 2.1, "metal");
  for (const [y, h] of [
    [33, 62],
    [124, 117],
  ]) {
    b.box([0, y, 30], [73, h, 10], y < 50 ? p.freezer : p.doors, 2.9, "metal");
    b.box([-29, y < 50 ? 44 : 100, 36], [2, 34, 5], p.handles, 0.95, "metal");
  }
  b.box([22, 171, 35], [14, 3, 0.5], p.badge, 0.21, "metal");
}
