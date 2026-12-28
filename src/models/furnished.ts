import { LatheGeometry, Vector2 } from "three";
import { Builder, tint } from "./builder";
import { brass, linen } from "./lounge";
import { bookStack } from "./decor";
import { chair } from "./tables";

const steel = "#414241";
const graphite = "#282b2c";
const stone = "#e5d9c7";
const tau = 2 * Math.PI;

export function ovalDining(b: Builder, c: string) {
  const dark = tint(c, 0.71);
  // Twin reeded pedestals leave knee room for all six seats.
  for (const sign of [-1, 1]) {
    const x = sign * 53;
    b.tube([x, 0, 0], [x, 3, 0], 17, brass, "metal", 17, 32);
    b.tube([x, 2, 0], [x, 73, 0], 17, dark, "oak", 14, 36);
    for (let j = 0; j < 28; j++) {
      const a = (j * tau) / 28,
        dx = Math.cos(a),
        dz = Math.sin(a);
      b.tube(
        [x + 16.6 * dx, 3, 16.6 * dz],
        [x + 13.7 * dx, 73, 13.7 * dz],
        1.65,
        c,
        "oak",
        1.45,
        8,
      );
    }
  }
  const edge = [
    [0, 71],
    [50, 71],
    [52.6, 72],
    [53, 73],
    [53, 75.2],
    [52.3, 76],
    [0, 76],
  ];
  b.add(
    new LatheGeometry(
      edge.map(([r, y]) => new Vector2(r, y)),
      80,
    ).scale(2.04, 1, 1),
    [0, 0, 0],
    c,
    "oak",
  );
  for (const s of [-1, 1]) {
    for (const i of [-1, 0, 1]) {
      const angle = (s > 0 ? Math.PI : 0) + s * i * 0.29;
      b.at([i * 68, 0, s * (62 - Math.abs(i) * 12)], [0, angle, 0], () =>
        chair(b, dark.getStyle()),
      );
      b.at([i * 55, 76, s * (31 - Math.abs(i) * 7)], [0, angle, 0], () => {
        b.tube([0, 0, 0], [0, 0.28, 0], 15.5, "#c0a07d", "weave", 15.5, 32);
        b.lathe(
          [0, 0.27, 0],
          [
            [0, 0],
            [8, 0],
            [12.3, 1.4],
            [12.3, 1.9],
            [9, 1.1],
            [0, 1.1],
          ],
          linen,
        );
        b.box([0, 1.8, 0], [7, 0.8, 15], "#8b917d", 0.35, "weave");
        for (const side of [-1, 1])
          b.box([side * 14, 0.57, 0], [1.1, 0.6, 17], brass, 0.24, "metal");
      });
    }
  }
  b.lathe(
    [0, 76, 0],
    [
      [0, 0],
      [7, 0],
      [13, 5],
      [13, 6],
      [12, 6],
      [7, 2],
      [0, 2],
    ],
    "#6c7765",
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4;
    b.oval(
      [Math.sin(a) * 5.6, 82, Math.cos(a) * 5.6],
      [4, 4, 4],
      i % 2 ? "#b5673f" : "#ce9b56",
    );
  }
}

export function officeChair(b: Builder, c: string) {
  for (let i = 0; i < 5; i++) {
    b.at([0, 0, 0], [0, (i * tau) / 5, 0], () => {
      b.tube([0, 15, 0], [0, 10, 27], 3, steel, "metal", 2.1, 8);
      b.tube([0, 10, 27], [0, 4, 27], 1.65, steel, "metal");
      for (const side of [-1, 1]) {
        b.tube([side * 0.4, 3.5, 27], [side * 2.2, 3.5, 27], 3.5, graphite);
        b.tube(
          [side * 2.2, 3.5, 27],
          [side * 2.45, 3.5, 27],
          1.5,
          "#8f9292",
          "metal",
        );
      }
    });
  }
  b.tube([0, 10, 0], [0, 29, 0], 4.3, graphite, "metal");
  b.tube([0, 28, 0], [0, 42, 0], 2.5, "#bdbcb4", "metal");
  b.box([0, 40, 1], [38, 5, 33], steel, 2);
  b.box([0, 46, 1], [50, 9, 47], c, 4, "weave", undefined, 1.7);
  b.box([0, 53, -19], [11, 26, 4], steel, 1, "metal", [-0.22, 0, 0]);
  b.box([0, 78, -23.8], [46, 54, 5.5], graphite, 2.5, "matte", [-0.15, 0, 0]);
  b.box([0, 78, -21], [44, 53, 6.7], c, 3.1, "weave", [-0.15, 0, 0], 1.35);
  b.box(
    [0, 61, -17.7],
    [43, 16, 6],
    tint(c, 0.86),
    2.85,
    "weave",
    [-0.22, 0, 0],
    1.3,
  );
  for (const side of [-1, 1]) {
    b.tube([side * 15, 39, 1], [side * 27, 41, 1], 2.1, steel, "metal");
    b.tube([side * 27, 41, 1], [side * 27, 64, 1], 2.1, steel, "metal");
    b.box([side * 27, 65, 2], [6, 4, 28], graphite, 1.9);
  }
}

export function workstation(b: Builder, c: string) {
  for (const s of [-1, 1]) {
    const x = s * 64;
    b.box([x, 2, 0], [8, 4, 62], steel, 1.4, "metal");
    b.box([x, 25, -3], [7, 46, 8], steel, 0.95, "metal");
    b.box([x, 58, -3], [6, 31, 7], "#7a7f80", 0.85, "metal");
    b.box([x, 70, 0], [7, 5, 53], steel, 0.8, "metal");
  }
  b.box([0, 68, -8], [128, 7, 6], steel, 1, "metal");
  b.box([0, 74, 0], [150, 4, 70], c, 1.8, "oak");
  b.box([0, 76.7, -20], [30, 1.4, 17], "#898e8f", 0.65, "metal");
  b.box([0, 91, -21], [7, 28, 4], "#a2a4a6", 0.75, "metal");
  b.box([0, 105, -17], [70, 40, 4], graphite, 1.4);
  b.box([0, 105.5, -14.96], [68, 37, 0.4], "#374751", 0.18, "glass");
  b.box([0, 86, -14.88], [3, 0.45, 0.22], stone);
  b.box([5, 76.23, 13], [76, 0.46, 32], "#485753", 0.2, "weave");
  b.box([0, 77.4, 13], [41, 1.9, 14], graphite, 0.8);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 15; j++) {
      const space = i === 4 && j === 7;
      if (i === 4 && j > 4 && j < 10 && !space) continue;
      b.box(
        [(j - 7) * 2.6, 78.6, 8 + i * 2.5],
        [space ? 12.6 : 2.28, 0.74, 2.1],
        i === 0 && j === 0 ? "#b76339" : i === 4 ? "#9ea3a0" : "#edeae3",
      );
    }
  }
  b.oval([31, 77.7, 15], [3.6, 2.3, 5.5], stone);
  bookStack(b, [-53, 76, -8]);
  b.tube([55, 76, -13], [55, 88, -13], 4.6, graphite, "matte", 4.6, 24);
  for (let i = 0; i < 5; i++)
    b.tube(
      [55, 84, -13],
      [49 + i * 3, 97 - (i % 3) * 2, -12 - (i % 2) * 4],
      0.46,
      i % 2 ? brass : linen,
    );
}

export function vanity(b: Builder, c: string) {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      b.tube(
        [49 * s, 0, 18 * t],
        [46 * s, 60, 16 * t],
        1.85,
        brass,
        "metal",
        2.6,
      );
    }
    b.box([s * 47, 61, 0], [4, 4, 36], brass, 0.6, "metal");
  }
  b.box([0, 67, 0], [108, 14, 43], tint(c, 0.67), 1.8, "oak");
  b.box([0, 75, 0], [110, 3, 46], c, 1.35, "oak");
  for (const s of [-1, 1]) {
    b.box([s * 26.6, 67, 21.5], [52.1, 12.2, 2], c, 0.95, "oak");
    b.tube([s * 26.6, 67, 22.5], [s * 26.6, 67, 24.2], 1.5, brass, "metal");
    b.tube([s * 21, 76, -20], [s * 21, 99, -20], 1.2, brass, "metal");
  }
  b.tube([0, 115, -22], [0, 115, -18], 35, brass, "metal", 35, 64);
  b.tube([0, 115, -18], [0, 115, -17.6], 33.7, "#fff0dc", "light", 33.7, 64);
  b.tube([0, 115, -17.6], [0, 115, -17.2], 32, "#bccecf", "glass", 32, 64);
  b.box([32, 77.2, 2], [28, 1.4, 18], stone, 0.66);
  for (const [i, col] of ["#91775e", "#c2856f", "#d1b38e"].entries()) {
    const x = 23 + i * 9,
      z = i === 1 ? -2 : 4,
      h = [11, 16, 8][i];
    b.box([x, 77.9 + h / 2, z], [7.4, h, 6.1], col, 1.5, "glass");
    b.tube([x, 77.9 + h, z], [x, 80.9 + h, z], 2.2, brass, "metal");
  }
  b.tube([-39, 76.5, 1], [-39, 87, 1], 5, stone, "matte", 5.5, 24);
  for (let i = 0; i < 5; i++) {
    const x = -45 + i * 3,
      y = 95 + (i % 2) * 4,
      z = 1 + (i % 3) * 2;
    b.tube([-39, 80, 1], [x, y, z], 0.56, brass, "metal");
    b.oval([x, y + 0.5, z], [1.65, 2.8, 1.65], "#886449", "weave");
  }
}
