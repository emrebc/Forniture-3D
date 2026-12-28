import { LatheGeometry, PlaneGeometry, Vector2 } from "three";
import type { Item } from "../types";
import { modelColors, type ModelColors } from "../modelParts";
import { Builder, tint } from "./builder";
import { pillow } from "./lounge";

const sides = [-1, 1];

function feet(
  b: Builder,
  x: number,
  z: number,
  h: number,
  color: string,
  metal = false,
) {
  for (const i of sides)
    for (const j of sides) {
      b.tube(
        [x * i, 0, z * j],
        [(x - 3) * i, h, (z - 3) * j],
        metal ? 1.5 : 2.4,
        color,
        metal ? "metal" : "oak",
        metal ? 1.5 : 3.65,
        16,
      );
    }
}

// Diamond seams dip toward a button at each crossing. The upper panel
// follows the bulge of the horizontal roll behind it.
function quilting(b: Builder, p: ModelColors) {
  const panel = new PlaneGeometry(189, 32, 140, 32);
  const points = panel.getAttribute("position");
  const surface = (x: number, y: number) => {
    const u = Math.PI * (x / 13.5 + 6.5),
      v = (Math.PI * (y - 52)) / 18;
    const crease = Math.abs(Math.sin(u + v) * Math.sin(u - v));
    const crest = -37 + Math.sqrt(Math.max(0, 121 - (y - 72) ** 2));
    const edge = Math.min(
      1,
      (94.5 - Math.abs(x)) / 3,
      (76 - y) / 3,
      (y - 44) / 3,
    );
    return Math.max(-30, crest) - 0.1 + (2.65 * crease ** 0.55 + 0.25) * edge;
  };
  for (let v = 0; v < points.count; v++) {
    const x = points.getX(v),
      y = points.getY(v) + 60;
    points.setXYZ(v, x, y, surface(x, y));
  }
  panel.computeVertexNormals();
  b.add(panel, [0, 0, 0], p.back, "weave");
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 14 - (row % 2); k++) {
      const x = (k - 6.5 + (row % 2) * 0.5) * 13.5,
        y = 52 + row * 9;
      b.oval(
        [x, y, surface(x, y) + 0.55],
        [1.42, 1.42, 1],
        tint(p.buttons, 0.62),
        "weave",
      );
    }
}

function couch(b: Builder, i: Item, p: ModelColors) {
  const modular = i.kind === "moduleSofa",
    chester = i.kind === "chester";
  const w = modular ? 305 : chester ? 235 : 208,
    d = modular ? 102 : chester ? 96 : 91;
  const n = modular ? 4 : 3,
    arm = modular ? 19 : chester ? 25 : 10;
  const step = (w - 2 * arm) / n;
  const h = modular ? 4 : chester ? 11 : 16;
  feet(b, w / 2 - 10, d / 2 - 9, h + 2, p.legs, i.kind === "tuxSofa");
  if (!modular) b.box([0, h + 7.5, 0], [w - 9, 15, d - 1], i.color, 4, "weave");
  for (let k = 0; k < n; k++) {
    const x = step * (k - (n - 1) / 2);
    if (modular) {
      b.box([x, 14, 0], [step - 1, 20, d], i.color, 6, "weave");
      if (k > 0)
        for (const side of sides)
          b.tube(
            [x - step / 2, 0, side * 40],
            [x - step / 2, 7, side * 40],
            3,
            p.legs,
            "oak",
          );
    }
    const seatH = 45 - h - 15;
    b.box(
      [x, 45 - seatH / 2, 10],
      [step - 1.25, seatH, d - 21],
      p.seat,
      modular ? 10 : 5,
      "weave",
      undefined,
      1.35,
    );
    if (!chester) {
      b.box(
        [x, 42, 10 - d / 2],
        [step, 58, 19],
        tint(i.color, 0.79),
        4,
        "weave",
      );
      b.box(
        [x, 60, 24 - d / 2],
        [step - 1, 38, modular ? 21 : 16],
        p.back,
        modular ? 9 : 5,
        "weave",
        [-0.19, 0, 0],
        1.4,
      );
    }
  }
  if (chester) {
    b.box([0, 52, 9 - d / 2], [w - 33, 54, 18], p.back, 8, "weave");
    b.tube(
      [15 - w / 2, 72, 11 - d / 2],
      [w / 2 - 15, 72, 11 - d / 2],
      11,
      p.back,
      "weave",
      11,
      28,
    );
    quilting(b, p);
  }
  for (const side of sides) {
    const x = (side * (w - arm)) / 2;
    if (chester) {
      b.box([x, 40, 0], [arm - 2, 56, d], p.arms, 8, "weave");
      b.tube([x, 66, -d / 2], [x, 66, d / 2], 15, p.arms, "weave", 15, 32);
      b.oval([x, 66, d / 2], [14.8, 14.8, 1.5], p.arms, "weave");
      for (let k = 0; k < 18; k++) {
        const angle = (k * Math.PI) / 9;
        b.oval(
          [
            x + 11.5 * Math.sin(angle),
            66 + 11.5 * Math.cos(angle),
            d / 2 + 1.22,
          ],
          [0.76, 0.76, 0.59],
          p.studs,
          "metal",
        );
      }
    } else {
      const top = modular ? 57 : 73;
      b.box(
        [x, (h + top) / 2, 0],
        [arm, top - h, d],
        p.arms,
        modular ? 8 : 3.8,
        "weave",
      );
    }
    pillow(
      b,
      [side * (w / 2 - arm - 21), 58, chester ? -5 : 0],
      [36, 32, 12],
      [-0.35, -side * 0.25, -side * 0.13],
      side < 0 ? p.pillow1 : p.pillow2,
    );
  }
}

function tubChair(b: Builder, i: Item, p: ModelColors) {
  const swivel = i.kind === "swivelChair";
  if (swivel) {
    b.tube([0, 0, 0], [0, 4, 0], 33, p.legs, "metal", 31, 52);
    b.tube([0, 4, 0], [0, 21, 0], 9, p.legs, "metal", 6, 24);
  } else b.tube([0, 0, 0], [0, 6, 0], 35, p.legs, "oak", 35, 56);
  const low = swivel ? 18 : 5;
  b.lathe(
    [0, 0, 0],
    [
      [0, low],
      [34, low],
      [39, low + 1],
      [42, low + 5],
      [42, 28],
      [39, 32],
      [0, 32],
    ],
    i.color,
    "weave",
    64,
  );
  b.lathe(
    [0, 0, 6],
    [
      [0, 30],
      [31, 30],
      [35, 32],
      [36, 36],
      [36, 39],
      [34, 43],
      [28, 44],
      [0, 45],
    ],
    p.seat,
    "weave",
    64,
  );
  // Sweep a rounded section around the seat, lowering the rim at the armrests.
  const split = 0.89,
    end = swivel ? 1.74 : 2.04;
  const profile = [
    [32, 30],
    [32, 71],
    [33, 75],
    [36, 77],
    [40, 77],
    [43, 75],
    [44, 71],
    [44, 31],
    [43, 28],
    [39, 27],
    [32, 30],
  ];
  for (const [from, to] of [
    [-end, -split],
    [-split, split],
    [split, end],
  ]) {
    const mesh = new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)).reverse(),
      32,
      Math.PI + from,
      to - from,
    );
    const pos = mesh.getAttribute("position");
    const height = (angle: number) =>
      1 - (swivel ? 0.5 : 0.38) * Math.pow(Math.abs(angle / end), 1.5);
    for (let v = 0; v < pos.count; v++) {
      const a = Math.atan2(pos.getX(v), -pos.getZ(v));
      pos.setY(v, 28 + (pos.getY(v) - 28) * height(a));
    }
    mesh.computeVertexNormals();
    b.add(mesh, [0, 0, 0], from === -split ? p.back : p.arms, "weave");
  }
  for (const side of sides) {
    const y = swivel ? 40.2 : 43.3;
    b.box(
      [side * 38 * Math.sin(end), y, -38 * Math.cos(end)],
      [13, 2 * (y - 27), 10],
      p.arms,
      4.9,
      "weave",
      [0, side * (Math.PI / 2 - end), 0],
    );
  }
  pillow(b, [0, 53, -17], [39, 19, 12], [-0.24, 0, 0], p.pillow1);
}

function wingChair(b: Builder, i: Item, p: ModelColors) {
  feet(b, 36, 33, 21, p.legs);
  b.box([0, 24, 0], [79, 15, 79], i.color, 5, "weave");
  b.box([0, 66, -32], [79, 80, 16], i.color, 7, "weave", [-0.15, 0, 0]);
  b.box([0, 72, -22], [63, 66, 15], p.back, 7, "weave", [-0.15, 0, 0], 2);
  b.box([0, 37, 10], [62, 17, 61], p.seat, 6, "weave", undefined, 1.35);
  for (const s of sides) {
    b.box([s * 36, 42, 3], [13, 42, 74], p.arms, 6, "weave");
    b.box(
      [s * 35, 81, -22],
      [12, 49, 36],
      p.wings,
      5.8,
      "weave",
      [-0.28, -s * 0.12, -s * 0.09],
      1,
    );
  }
  pillow(b, [0, 54, -3], [46, 21, 12], [-0.26, 0, 0], p.pillow1);
}

function recliner(b: Builder, i: Item, p: ModelColors) {
  b.tube([0, 0, 0], [0, 8, 0], 36, p.legs, "oak", 36, 48);
  b.box([0, 19, 0], [81, 24, 78], i.color, 8, "weave");
  b.box([0, 38, 8], [62, 21, 61], p.seat, 9, "weave", [-0.1, 0, 0], 2);
  b.box([0, 65, -33], [73, 78, 21], p.back, 10, "weave", [-0.48, 0, 0], 2.4);
  b.box([0, 92, -36], [69, 28, 21], p.head, 10, "weave", [-0.48, 0, 0], 2);
  for (const s of sides) {
    b.box([s * 38, 34, 4], [16, 45, 76], i.color, 7, "weave");
    b.box([s * 38, 56, 5], [19, 14, 78], p.arms, 6.7, "weave", undefined, 1.35);
    b.tube([s * 21, 21, 24], [s * 21, 33, 78], 2, p.lever, "metal");
  }
  b.tube([46, 33, 0], [51, 33, 0], 4, p.lever, "metal");
  b.box([51, 33, -7], [3, 5, 20], p.lever, 1.4);
  b.box([0, 38, 63], [65, 16, 47], p.foot, 7, "weave", [0.11, 0, 0], 1.5);
  b.box([0, 34, 92], [65, 16, 15], p.foot, 7, "weave", [0.16, 0, 0]);
}

export function seating(b: Builder, i: Item) {
  const p = modelColors(i);
  switch (i.kind) {
    case "chester":
    case "moduleSofa":
    case "tuxSofa":
      return couch(b, i, p);
    case "barrelChair":
    case "swivelChair":
      return tubChair(b, i, p);
    case "wingChair":
      return wingChair(b, i, p);
    case "recliner":
      return recliner(b, i, p);
  }
}
