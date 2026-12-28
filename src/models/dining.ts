import { Shape, ExtrudeGeometry } from "three";
import type { DiningModel } from "../dining";
import { diningColors, diningLayout } from "../dining";
import { Builder, tint } from "./builder";

type Colors = ReturnType<typeof diningColors>;

// Keep clear knee space where the chairs tuck under the long edges.
function base(b: Builder, i: DiningModel, c: Colors) {
  const legs = i.legMaterial ?? "oak";
  const color = c.legs;
  const sides = [-1, 1];
  if (i.kind === "roundDining") {
    b.lathe(
      [0, 0, 0],
      [
        [0, 0],
        [31, 0],
        [31, 1.5],
        [30, 2.4],
        [20, 4],
        [11, 7],
        [8, 11],
        [6, 20],
        [5.5, 52],
        [7, 61],
        [11, 67],
        [21, 70],
        [29, 71],
        [29, 72],
        [0, 72],
      ],
      color,
      legs,
      48,
    );
  } else if (i.kind === "ovalDining") {
    for (const dir of sides) {
      const x = dir * 44;
      b.tube([x, 0, 0], [x, 72, 0], 15.5, color, legs, 15.5, 36);
      for (let n = 0; n < 28; n++) {
        const a = (n * Math.PI) / 14;
        const dx = x + 15.3 * Math.cos(a),
          z = 15.3 * Math.sin(a);
        b.tube([dx, 2, z], [dx, 71, z], 1.68, color, legs, 1.68, 8);
      }
    }
  } else if (i.kind === "eggDining") {
    for (const [x, r] of [
      [-45, 18],
      [44, 12],
    ]) {
      b.lathe(
        [x, 0, 0],
        [
          [0, 0],
          [r, 0],
          [r, 3],
          [r * 0.68, 68],
          [r * 0.68, 72],
          [0, 72],
        ],
        color,
        legs,
      );
    }
  } else if (i.kind === "softDining") {
    for (const dir of sides) {
      const x = dir * 44;
      for (const z of sides) {
        b.tube(
          [x * 1.22, 1, z * 28],
          [x * 0.82, 72, -z * 21],
          4.2,
          color,
          legs,
          4.2,
          8,
        );
      }
      b.box([x * 1.22, 1.4, 0], [9, 2.8, 62], color, 1, legs);
      b.box([x * 0.82, 70, 0], [9, 4, 62], color, 1, legs);
    }
    b.box([0, 35, 0], [89, 5, 6], color, 0.9, legs);
  } else {
    const square = i.kind === "squareDining";
    for (const side of sides) {
      for (const end of sides) {
        const x = side * (square ? 40 : 99),
          z = end * 40;
        b.tube(
          [x + side * 5, 0.3, z + end * 5],
          [x, 72, z],
          2.4,
          color,
          legs,
          4,
          16,
        );
      }
      b.box([0, 68, side * 40], [square ? 80 : 198, 7, 3], color, 0.65, legs);
      b.box([side * (square ? 40 : 99), 68, 0], [3, 7, 80], color, 0.65, legs);
    }
  }
}

function chair(b: Builder, i: DiningModel, c: Colors) {
  const rail = i.kind === "dining" || i.kind === "squareDining";
  const tall = i.kind === "softDining" || i.kind === "ovalDining";
  for (const x of [-18, 18]) {
    for (const z of [-18, 18]) {
      b.tube(
        [x * 1.1, 0.15, z * 1.11],
        [x, 41, z],
        1.25,
        c.chairFrame,
        "oak",
        2.1,
      );
    }
    b.tube([x, 39, -18], [x, 81, -23], 1.93, c.chairFrame, "oak", 1.65);
  }
  b.box([0, 40, 0], [41, 4, 41], c.chairFrame, 1.7, "oak");
  b.box([0, 44, 1], [44, 6, 43], c.seat, 2.8, "weave", undefined, 0.6);
  if (rail) {
    for (const x of [-10, 0, 10])
      b.tube([x, 42, -18], [x, 76, -22], 1.12, c.chairFrame, "oak");
    b.box(
      [0, 79, -22.7],
      [44, 17, 5.8],
      c.back,
      2.6,
      "weave",
      [-0.103, 0, 0],
      0.3,
    );
  } else {
    const h = tall ? 36 : 25;
    b.box(
      [0, 88 - h / 2, -22],
      [42, h, 6.8],
      c.back,
      3.35,
      "weave",
      [-0.073, 0, 0],
      0.56,
    );
    for (const dir of [-1, 1]) {
      b.box(
        [dir * 20, 87 - h / 2, -18.5],
        [5.2, h - 2, 11],
        c.back,
        2.5,
        "weave",
        [-0.073, -0.3 * dir, 0],
      );
    }
  }
}

function setting(b: Builder, c: Colors) {
  b.tube([0, 0, 0], [0, 0.44, 0], 15, c.placemat, "weave", 15, 36);
  b.lathe(
    [0, 0.42, 0],
    [
      [0, 0],
      [8, 0],
      [11, 1],
      [11, 1.65],
      [10.4, 1.7],
      [8, 0.77],
      [0, 0.77],
    ],
    c.plate,
    "glass",
  );
  b.box([0, 2, 0], [7, 1.06, 16], c.napkin, 0.5, "weave", [0, 0.22, 0]);
  b.box([0, 2.59, 0], [7.3, 0.33, 2.7], c.cutlery, 0.14, "metal", [0, 0.22, 0]);
  for (const side of [-1, 1]) {
    b.box(
      [side * 12.4, 0.8, -3.4],
      [1.15, 0.72, 9.7],
      c.cutlery,
      0.28,
      "metal",
    );
  }
  b.box([12.05, 0.83, 4.6], [1.85, 0.5, 7.9], c.cutlery, 0.24, "metal");
  b.box([-12.4, 0.83, 2.8], [2.5, 0.5, 3], c.cutlery, 0.24, "metal");
  for (const t of [-1, 0, 1])
    b.tube(
      [-12.4 + t, 0.83, 4],
      [-12.4 + t, 1.15, 8],
      0.24,
      c.cutlery,
      "metal",
      0.12,
      6,
    );
}

export function diningSet(b: Builder, i: DiningModel): void {
  const { rim, seats } = diningLayout(i.kind);
  const colors = diningColors(i);
  base(b, i, colors);
  const shape = new Shape();
  shape.moveTo(rim[0].x, -rim[0].y);
  for (const p of rim.slice(1)) shape.lineTo(p.x, -p.y);
  shape.closePath();
  const slab = new ExtrudeGeometry(shape, {
    depth: 2.8,
    bevelEnabled: true,
    bevelSize: 0.65,
    bevelThickness: 0.7,
    bevelSegments: 3,
    steps: 1,
  });
  slab.rotateX(-Math.PI / 2);
  b.add(slab, [0, 72.5, 0], i.color, i.topMaterial ?? "oak");
  for (const s of seats) {
    b.at([s.x, 0, s.y], [0, -s.angle, 0], () => chair(b, i, colors));
    b.at([s.plateX, 76, s.plateY], [0, -s.angle, 0], () => setting(b, colors));
  }
  b.lathe(
    [0, 76, 0],
    [
      [0, 0],
      [4, 0],
      [5, 0.5],
      [8, 2],
      [9, 5.6],
      [8.4, 5.8],
      [6.8, 3],
      [4, 1],
      [0, 1],
    ],
    colors.bowl,
  );
  b.oval([0, 77, 0], [4, 0.4, 4], tint(colors.bowl, 0.7));
}
