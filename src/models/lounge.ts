import { BufferGeometry, Float32BufferAttribute } from "three";
import type { Item } from "../types";
import { Builder, tint } from "./builder";
import type { V } from "./builder";

import { modelColors } from "../modelParts";
export { walnut, oak, ink, brass, linen } from "../modelParts";

export function pillow(b: Builder, at: V, size: V, angle: V, color: string) {
  const [w, h, d] = size;
  b.at(at, angle, () => {
    b.box([0, 0, 0], [w, h, d], color, d * 0.46, "weave", undefined, d * 0.21);
    // The corners of a stuffed pillow stand proud of its center.
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        b.tube(
          [i * w * 0.32, j * h * 0.32, 0],
          [i * w * 0.49, j * h * 0.49, 0],
          d * 0.39,
          color,
          "weave",
          0.4,
          8,
        );
      }
  });
}

function throwBlanket(
  b: Builder,
  x: number,
  z: number,
  color: string,
  trim: string,
) {
  const columns = 40;
  const verts: number[] = [],
    faces: number[] = [];
  // Cross-section follows the rounded seat edge, then hangs over the rail.
  const section = [
    [-40, 44],
    [-39, 45],
    [-37, 45.5],
    [-29, 45.2],
    [-23, 45.8],
    [-15, 45.5],
    [-10, 45.4],
    [-7, 45],
    [-4, 44],
    [-2, 42],
    [-0.8, 39],
    [-0.6, 36],
    [0.37, 28],
    [0.6, 19],
    [0.56, 15],
  ];
  const cloth = (i: number, j: number): V => {
    const t = i / columns;
    const s = j / (section.length - 1);
    const [depth, y] = section[j];
    const phase = t * 26 + Math.sin(t * 11) + s * 0.66;
    const fold = Math.sin(phase) * 1.1 + Math.sin(phase * 2.25) * 0.36 + 0.3;
    const sag = Math.sin(7 * t) * 2 + t * 2;
    const u = t * 45 + (1 - s) * 3 + Math.cos(t * 6) * 1.4;
    const front = Math.max(0, Math.min(1, (j - 7) / 4));
    return [
      x + u,
      y + fold * (1 - front) + sag * front,
      z + depth + fold * front * 0.48 + Math.sin(9 * t) * (1 - s),
    ];
  };
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j < section.length; j++) {
      const a = verts.length / 3;
      const next = a + section.length;
      verts.push(...cloth(i, j));
      if (i < columns && j < section.length - 1)
        faces.push(a, a + 1, next + 1, a, next + 1, next);
    }
    if (i % 2 === 0) {
      const [u, y, v] = cloth(i, section.length - 1);
      b.tube(
        [u, y + 0.4, v],
        [u - 0.6 + b.random(), y - 3 - b.random() * 3, v],
        0.37,
        color,
        "weave",
        0.28,
        5,
      );
    }
    if (i < columns)
      for (const row of [12.8, 13.23, 13.5]) {
        const stripePoint = (k: number): V => {
          const [u, y, v] = cloth(k, Math.floor(row));
          const yt = cloth(k, Math.ceil(row))[1];
          return [u, y + (yt - y) * (row % 1), v + 0.21];
        };
        b.tube(
          stripePoint(i),
          stripePoint(i + 1),
          row === 12.8 ? 0.56 : 0.27,
          trim,
          "weave",
          undefined,
          5,
        );
      }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(verts, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  b.add(geo, [0, 0, 0], color, "weave");
}

export function sofa(b: Builder, item: Item) {
  const p = modelColors(item);
  const chaise = item.kind === "sectional" || item.kind === "cornerRight";
  const short = item.kind === "loveseat";
  const w = chaise ? 270 : short ? 162 : 226;
  const d = chaise ? 170 : 92;
  const depth = chaise ? d * 0.53 : d;
  const c = item.color;
  const rear = -d / 2;
  const front = rear + depth;
  const arm = 15;
  const n = short ? 2 : 3;
  const x0 = -w / 2;
  const width = chaise ? (w * 0.64 - arm) / 2 : (w - 2 * arm) / n;
  const middle = rear + depth / 2;
  const split = x0 + w * 0.36;
  for (const i of [-1, 1]) {
    const x = i * (w / 2 - 10);
    for (const z of [rear + 9, front - 10]) {
      b.tube([x, 0, z], [x, 11, z], 2.8, p.legs, "oak", 3.8);
    }
    b.box(
      [i * (w / 2 - arm / 2), 34, middle - 0.4],
      [arm, 51, depth - 1],
      p.arms,
      5,
      "weave",
    );
  }
  b.box(
    [0, 15.5, middle],
    [w - 2 * arm + 2, 15, depth],
    tint(c, 0.82),
    4,
    "weave",
  );
  b.box(
    [0, 43, rear + 8],
    [w - 2 * arm + 2, 62, 16],
    tint(c, 0.85),
    4,
    "weave",
  );
  if (chaise) {
    for (const x of [x0 + 12, split - 10])
      b.tube([x, 0, d / 2 - 11], [x, 11, d / 2 - 11], 3, p.legs, "oak", 4);
    b.box(
      [x0 + w * 0.18, 15.5, (d / 2 + front) / 2 - 3],
      [w * 0.36, 15, d - depth + 6],
      tint(c, 0.82),
      4,
      "weave",
    );
  }
  for (let i = 0; i < n; i++) {
    const left = chaise
      ? i
        ? split + (i - 1) * width
        : x0 + arm
      : x0 + arm + i * width;
    const right = chaise && !i ? split : left + width;
    const center = (left + right) / 2;
    const seatDepth = (chaise && !i ? d : depth) - 19;
    const seatFront = rear + 19 + seatDepth;
    b.box(
      [center, 32.6, seatFront - seatDepth / 2 - 1.4],
      [right - left - 2.2, 19, seatDepth - 1.8],
      tint(p.seat, 1.02),
      6.2,
      "weave",
      undefined,
      1.1,
    );
    b.box(
      [center, 62.2, rear + 22],
      [right - left - 2.7, 42, 19],
      p.back,
      7.8,
      "weave",
      [-0.16, 0, 0],
      1.5,
    );
  }
  pillow(
    b,
    [x0 + 38, 58, rear + 43],
    [37, 36, 13],
    [-0.24, 0.29, 0.17],
    p.pillow1,
  );
  if (!short)
    pillow(
      b,
      [x0 + 64, 53, rear + 51],
      [36, 21, 12],
      [-0.28, 0.15, -0.06],
      p.pillow2,
    );
  pillow(
    b,
    [-x0 - 39, 57, rear + 41],
    [38, 34, 13],
    [-0.19, -0.19, -0.21],
    short ? p.pillow2 : p.pillow3,
  );
  if (!short) {
    // Folded knitting draped over the seat. Width varies slightly at the fringe.
    const start = chaise ? x0 + 30 : -x0 - 87;
    const z = chaise ? d / 2 : front;
    throwBlanket(b, start, z + 0.1, p.throw, p.trim);
  }
}

export function armchair(b: Builder, item: Item) {
  const p = modelColors(item),
    color = item.color;
  // Exposed angular oak frame with a reclined upholstered sling and deep seat.
  for (const i of [-1, 1]) {
    const x = i * 34;
    b.box([x, 28, 25], [4.5, 58, 5.2], p.frame, 1, "oak", [-0.18, 0, 0]);
    b.box([x, 37, -26], [4.5, 80, 5.2], p.frame, 1, "oak", [-0.39, 0, 0]);
    b.box([x, 54, -2], [7, 4.8, 71], p.arms, 2.1, "oak", [-0.055, 0, 0]);
    b.box([x, 25, -2], [4.5, 7.5, 63], p.frame, 1, "oak", [-0.14, 0, 0]);
    b.tube([x + i * 2.1, 25, 26], [x + i * 2.6, 25, 26], 0.95, p.pins, "metal");
  }
  b.box([0, 25, -3], [65, 4, 62], p.frame, 1.9, "oak", [-0.09, 0, 0]);
  b.box([0, 50, -31], [65, 56, 5], p.frame, 2, "oak", [-0.32, 0, 0]);
  b.box([0, 34, 6], [62, 17, 61], color, 6.8, "weave", [-0.085, 0, 0], 1.4);
  b.box([0, 57, -23], [62, 51, 18], p.back, 7.5, "weave", [-0.31, 0, 0], 1.8);
  pillow(b, [2, 50, -7], [44, 19, 12], [-0.14, -0.06, -0.05], p.pillow1);
}

export function pouf(b: Builder, item: Item) {
  const p = modelColors(item),
    color = item.color;
  b.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [23, 0],
      [23, 4],
      [0, 4],
    ],
    p.base,
    "oak",
  );
  b.lathe(
    [0, 0, 0],
    [
      [0, 3],
      [23, 3],
      [26, 4],
      [27, 6],
      [27, 27],
      [26, 29],
      [24, 30],
      [0, 30],
    ],
    tint(color, 0.84),
    "weave",
  );
  b.lathe(
    [0, 0, 0],
    [
      [0, 29],
      [24, 29],
      [26, 30],
      [27, 31],
      [27, 35],
      [26, 38],
      [24, 39],
      [13, 40],
      [0, 40],
    ],
    p.seat,
    "weave",
  );
}

export function bed(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  const single = item.w < 125;
  const w = single ? 94 : 164;
  b.box([0, 9, 0], [w - 13, 18, 192], p.base, 1, "oak");
  b.box([0, 22, 0], [w + 7, 24, 207], c, 5, "weave");
  b.box([0, 51, -102], [w + 10, 101, 14], p.head, 5, "weave");
  for (let j = 0; j < (single ? 5 : 9); j++) {
    const n = single ? 5 : 9;
    b.box(
      [-w / 2 + ((j + 0.5) * w) / n, 72, -95],
      [w / n - 0.6, 58, 6],
      p.head,
      2.9,
      "weave",
    );
  }
  b.box([0, 42, 4], [w, 21, 197], p.mattress, 5, "weave");
  for (const i of single ? [0] : [-1, 1]) {
    pillow(
      b,
      [i * 39, 64, -66],
      [70, 45, 15],
      [-1.08, 0, 0],
      i === 1 ? p.pillow2 : p.pillow1,
    );
    pillow(
      b,
      [i * 36, 60, -43],
      [52, 31, 13],
      [-1.13, i * 0.07, 0.05],
      i === 1 ? p.cushion2 : p.cushion1,
    );
  }
  b.box([0, 52, 41], [w + 8, 17, 136], p.duvet, 7.9, "weave", undefined, 1.9);
  b.box([0, 61, -18], [w + 8, 7, 27], p.sheet, 3.4, "weave");
  b.box([0, 62, 72], [w + 10, 5, 45], tint(p.throw, 0.72), 2.4, "weave");
  for (const z of [52, 55, 88, 91])
    b.box([0, 64.6, z], [w + 6, 0.2, 0.7], p.trim);
}
