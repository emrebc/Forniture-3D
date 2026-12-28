import {
  BufferGeometry,
  Float32BufferAttribute,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import type { Item } from "../types";
import { Builder, tint, type V } from "./builder";
import { modelColors, type ModelColors } from "../modelParts";

function leaf(
  b: Builder,
  center: V,
  angle: number,
  length: number,
  width: number,
  rise: number,
  color: string,
) {
  const positions: number[] = [],
    indices: number[] = [];
  const tilt = (b.random() - 0.5) * 0.9;
  const sag = length * (0.32 + b.random() * 0.38);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const w = Math.sin(t * Math.PI) ** 0.7 * width;
    const y = rise * t - sag * t * t;
    for (const s of [-1, -0.22, 0, 0.22, 1]) {
      positions.push(
        w * s,
        y + w * s * tilt + w * Math.abs(s) * 0.28,
        t * length,
      );
    }
    if (i < 8)
      for (let j = 0; j < 4; j++) {
        const a = i * 5 + j;
        indices.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
      }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  b.add(geo, center, color, "leaf", [0, angle, 0], 0.25);
}

export function plant(b: Builder, item: Item) {
  const pot = item.color,
    p = modelColors(item);
  b.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [14, 0],
      [15, 1],
      [19, 28],
      [19, 30],
      [17, 30],
      [16, 26],
      [0, 26],
    ],
    pot,
  );
  b.tube([0, 25, 0], [0, 27, 0], 16.8, p.soil, "matte", 16.8, 32);
  // Four radial tips set the plant canopy extent. Other branches are
  // limited to the same circle, matching the collision ellipse after scaling.
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const growth = 78 + 8 * i;
    const origin: V = [16 * Math.sin(angle), growth, 16 * Math.cos(angle)];
    b.tube([0, growth - 15, 0], origin, 0.7, p.branches, "matte", 0.32, 6);
    leaf(b, origin, angle, 23, 6, 17, p.leaves);
  }
  const colors = [
    "#456541",
    "#38552d",
    "#405c3b",
    "#657c3e",
    "#798d45",
    "#587646",
    "#436d39",
    "#294729",
  ];
  for (let i = 0; i < 7; i++) {
    const direction = i * 2.399;
    const radius = 2 + i * 2.7;
    const height = 131 - i * 9.3;
    const pos = new Vector3(
      Math.sin(direction) * radius,
      height,
      Math.cos(direction) * radius,
    );
    const start = new Vector3(pos.x * 0.3, 26, pos.z * 0.3);
    b.tube(start.toArray(), pos.toArray(), 1.35, p.branches, "matte", 0.58, 8);
    for (let q = 0; q < 10; q++) {
      const top = q / 10;
      const origin = start.clone().lerp(pos, 1 - top * 0.52);
      const a = direction + q * 2.4;
      const len = Math.min(38 - radius, 12 + b.random() * 9);
      leaf(
        b,
        origin.toArray(),
        a,
        len,
        len * (0.23 + b.random() * 0.18),
        len * (1.52 - top * 0.9 + b.random() * 0.25),
        item.parts?.leaves
          ? tint(p.leaves, 0.58 + b.random() * 0.77).getStyle()
          : colors[Math.floor(b.random() * colors.length)],
      );
    }
  }
}

export function bouquet(b: Builder, center: V, p: ModelColors) {
  b.at(center, [0, 0, 0], () => {
    b.lathe(
      [0, 0, 0],
      [
        [0, 0],
        [5, 0],
        [7, 2],
        [7.4, 6],
        [7, 9],
        [4.2, 12],
        [2.7, 13],
        [2.7, 16],
        [1.8, 16],
        [1.8, 13],
        [0, 13],
      ],
      p.vase,
    );
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.399;
      const end = new Vector3(
        Math.sin(angle) * (8 + i),
        29 + b.random() * 10,
        Math.cos(angle) * (8 + i),
      );
      const from = new Vector3(0, 14, 0);
      b.tube(from.toArray(), end.toArray(), 0.18, p.branches, "matte", 0.09, 5);
      for (let q = 0; q < 5; q++) {
        const a = angle + (q % 2 ? -1 : 1) * 1.45;
        leaf(
          b,
          from
            .clone()
            .lerp(end, 0.45 + q * 0.13)
            .toArray(),
          a,
          4.2,
          1.6,
          4.8,
          q % 2 ? p.leaves : tint(p.leaves, 0.68).getStyle(),
        );
      }
    }
  });
}

export function lamp(b: Builder, item: Item) {
  const color = item.color,
    p = modelColors(item);
  b.tube([0, 0, 0], [0, 3, 0], 18, p.base, "metal", 18, 36);
  b.tube([0, 3, 0], [0, 132, 0], 1.4, p.stem, "metal", 1.4, 16);
  b.tube([0, 3, 0], [0, 11, 0], 3, p.stem, "metal", 3, 16);
  b.tube([0, 124, 0], [0, 142, 0], 3, p.base, "metal");
  b.lathe(
    [0, 0, 0],
    [
      [0, 128],
      [24, 128],
      [18, 158],
      [0, 158],
    ],
    color,
    "weave",
    48,
  );
  for (const [y, r] of [
    [128, 24],
    [158, 18],
  ])
    b.tube(
      [0, y - 0.45, 0],
      [0, y + 0.45, 0],
      r,
      tint(item.parts?.trim ?? color, 0.72),
      "weave",
      r,
      48,
    );
  b.tube([0, 157, 0], [0, 160, 0], 1.4, p.stem, "metal");
}

export function art(b: Builder, item: Item) {
  const color = item.color,
    p = modelColors(item);
  // Layered paper cut-out landscape set into a bevelled oak frame.
  b.box([0, 45, 1.3], [150, 90, 2.6], p.frame, 0.8, "oak");
  b.box([0, 45, 2.61], [145, 85, 0.18], p.mat);
  b.box([0, 45, 2.8], [133, 73, 0.15], p.sky);
  b.oval([-25, 60, 3.06], [13.5, 13.5, 0.12], p.sun);
  const hill = (
    base: number,
    arc1: number[],
    arc2: number[],
    ink: string,
    z: number,
  ) => {
    const shape = new Shape();
    shape.moveTo(-66, 9);
    shape.lineTo(-66, base);
    shape.bezierCurveTo(arc1[0], arc1[1], arc1[2], arc1[3], arc1[4], arc1[5]);
    shape.bezierCurveTo(arc2[0], arc2[1], arc2[2], arc2[3], 66, arc2[4]);
    shape.lineTo(66, 9);
    shape.closePath();
    b.add(new ShapeGeometry(shape), [0, 0, z], ink, "matte", undefined, 0);
  };
  hill(28, [-28, 57, -11, 29, 15, 51], [31, 67, 48, 68, 61], p.mountains, 3.3);
  hill(47, [-27, 51, -11, 35, 19, 29], [32, 26, 54, 33, 31], color, 3.52);
  hill(31, [-48, 42, -26, 15, 1, 22], [23, 29, 44, 37, 48], p.hills, 3.79);
  hill(23, [-29, 13, -11, 35, 17, 19], [34, 11, 52, 28, 30], p.valley, 4.01);
  // Fine p.rays sun rays echo the metal details in the furniture.
  for (let i = 0; i <= 8; i++) {
    const a = (i * Math.PI) / 8;
    b.tube(
      [-25 + Math.cos(a) * 15, 60 + Math.sin(a) * 15, 3.5],
      [-25 + Math.cos(a) * 18, 60 + Math.sin(a) * 18, 3.5],
      0.32,
      p.rays,
      "metal",
      0.24,
      5,
    );
  }
}

export function rug(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  const w = Math.max(100, Math.min(480, (200 * item.w) / item.d)),
    d = 200;
  b.box([0, 0.65, 0], [w, 1.3, d], c, 0.58, "weave");
  for (let sign = -1; sign <= 1; sign += 2) {
    for (const offset of [4, 6, 10]) {
      const color = tint(p.border, offset === 6 ? 0.71 : 0.57);
      b.box(
        [0, 1.34, sign * (d / 2 - offset)],
        [w - 2 * offset, 0.06, offset === 4 ? 1.3 : 0.56],
        color,
      );
      b.box(
        [sign * (w / 2 - offset), 1.34, 0],
        [offset === 4 ? 1.3 : 0.56, 0.06, d - 2 * offset],
        color,
      );
    }
    for (let x = -w * 0.5 + 1; x < w * 0.5; x += 1.15) {
      const l = 2 + b.random() * 2;
      b.box(
        [x, 0.57, sign * (d / 2 + l / 2)],
        [0.7, 0.6, l],
        tint(p.fringe, 0.85 + b.random() * 0.15),
      );
    }
  }
  // Woven broken diamonds, intentionally low-contrast so the room remains calm.
  const count = Math.round((w - 28) / 42);
  const dx = (w - 28) / count,
    dy = (d - 28) / 4;
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 4; j++) {
      const x = -w / 2 + 14 + (i + 0.5) * dx,
        z = -d / 2 + 14 + (j + 0.5) * dy;
      for (const a of [-1, 1])
        for (const s of [-1, 1]) {
          b.tube(
            [x + a * dx * 0.46, 1.32, z],
            [x, 1.32, z + s * dy * 0.46],
            0.43,
            tint(p.pattern, 0.8),
            "weave",
            0.43,
            4,
          );
        }
    }
}

function folds(
  b: Builder,
  center: V,
  width: number,
  height: number,
  depth: number,
  c: string,
  n: number,
) {
  // A continuous rippled textile mesh that flares gently toward the hem.
  const vertices: number[] = [],
    idx: number[] = [];
  const steps = n * 12;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const x = (f - 0.5) * width * (1 - 0.15 * t);
      const y = t * height + (1 - t) * Math.sin(f * n * Math.PI * 2) * 0.65;
      const z =
        Math.cos(f * Math.PI * 2 * n + t * 0.4 + Math.sin(f * 23) * 0.38) *
        depth *
        0.47;
      vertices.push(x, y, z);
      const a = i * 7 + j;
      if (i < steps && j < 6) idx.push(a, a + 7, a + 8, a, a + 8, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  b.add(geo, center, c, "leaf", undefined, 0.08);
}

export function windowModel(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  const w = Math.min(480, Math.max(110, item.w));
  const h = Math.min(320, Math.max(90, item.h));
  const win = item.kind === "window";
  const dh = h * 0.93;
  b.tube([-w / 2, h - 3, 14], [w / 2, h - 3, 14], 1.4, p.rail, "metal");
  if (win) {
    const frame = p.frame;
    b.box([0, dh / 2, 2], [w - 12, dh, 4], frame, 0.6);
    b.box([0, dh / 2, 4.5], [w - 19, dh - 8, 1.5], p.glass, 0.3, "light");
    const n = Math.max(2, Math.round(w / 63));
    for (let i = 1; i < n; i++)
      b.box([(i / n - 0.5) * (w - 18), dh / 2, 7], [3, dh - 8, 4], frame, 0.25);
    b.box([0, dh * 0.69, 7.2], [w - 21, 3, 4], frame, 0.25);
    b.box([0, 2, 7], [w - 3, 4, 14], frame, 0.7);
    b.box([0, dh - 2, 6], [w - 5, 4, 12], frame, 0.7);
    for (const s of [-1, 1])
      b.box([s * (w / 2 - 8), dh / 2, 6], [5, dh - 4, 11], frame, 0.7);
  }
  const width = win ? w * 0.17 : w * 0.494;
  for (const s of [-1, 1]) {
    const x = (s * (w - width - 1)) / 2;
    const n = Math.max(4, Math.round(width / 8));
    folds(b, [x, 0, 15], width, h - 4, 10, s > 0 ? p.right : c, n);
    for (let i = 0; i < n; i++) {
      const xx = x + ((i + 0.5) / n - 0.5) * width * 0.85;
      b.tube([xx, h - 6, 14], [xx, h - 1, 14], 1.3, p.rings, "metal");
    }
  }
}

export function door(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  b.box([0, 105, 2], [91, 210, 4], tint(c, 0.52));
  b.box([0, 102, 4], [79, 203, 4], c, 0.5, "oak");
  for (const i of [-1, 1])
    b.box([i * 43, 102, 4], [6, 206, 8], tint(p.frame, 0.94), 0.8, "oak");
  b.box([0, 207, 4], [92, 6, 8], tint(p.frame, 0.94), 0.8, "oak");
  for (const [y, h] of [
    [148, 83],
    [50, 73],
  ]) {
    b.box([0, y, 6], [59, h, 1], tint(p.panel, 0.76), 0.3, "oak");
    b.box([0, y, 6.55], [55, h - 4, 1], p.panel, 0.3, "oak");
  }
  b.tube([31, 95, 6], [31, 95, 8.3], 4, p.lock, "metal");
  b.tube([31, 95, 8], [31, 95, 12], 1.6, p.handles, "metal");
  b.tube([32, 95, 12], [20, 95, 12], 1.5, p.handles, "metal");
}

export function bookStack(b: Builder, center: V, p: ModelColors) {
  b.at(center, [0, 0.11, 0], () => {
    for (let i = 0; i < 2; i++) {
      b.at([0, i * 3.3, 0], [0, -i * 0.22, 0], () => {
        const color = i ? p.bookAccent : p.books;
        b.box([0, 1.6, 0], [24 - i * 3, 3.2, 17 - i * 2], color, 0.3);
        b.box([0.25, 1.6, 0.3], [24 - i * 3, 2.4, 17 - i * 2], p.pages, 0.3);
      });
    }
  });
}
