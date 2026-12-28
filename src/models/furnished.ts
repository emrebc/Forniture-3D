import type { Item } from "../types";
import { modelColors } from "../modelParts";
import { Builder, tint } from "./builder";
import { bookStack } from "./decor";
const tau = 2 * Math.PI;

export function officeChair(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (let i = 0; i < 5; i++) {
    b.at([0, 0, 0], [0, (i * tau) / 5, 0], () => {
      b.tube([0, 15, 0], [0, 10, 27], 3, p.frame, "metal", 2.1, 8);
      b.tube([0, 10, 27], [0, 4, 27], 1.65, p.frame, "metal");
      for (const side of [-1, 1]) {
        b.tube([side * 0.4, 3.5, 27], [side * 2.2, 3.5, 27], 3.5, p.wheels);
        b.tube(
          [side * 2.2, 3.5, 27],
          [side * 2.45, 3.5, 27],
          1.5,
          p.chrome,
          "metal",
        );
      }
    });
  }
  b.tube([0, 10, 0], [0, 29, 0], 4.3, p.frame, "metal");
  b.tube([0, 28, 0], [0, 42, 0], 2.5, p.chrome, "metal");
  b.box([0, 40, 1], [38, 5, 33], p.frame, 2);
  b.box([0, 46, 1], [50, 9, 47], c, 4, "weave", undefined, 1.7);
  b.box([0, 53, -19], [11, 26, 4], p.frame, 1, "metal", [-0.22, 0, 0]);
  b.box([0, 78, -23.8], [46, 54, 5.5], p.shell, 2.5, "matte", [-0.15, 0, 0]);
  b.box([0, 78, -21], [44, 53, 6.7], p.back, 3.1, "weave", [-0.15, 0, 0], 1.35);
  b.box(
    [0, 61, -17.7],
    [43, 16, 6],
    tint(p.lumbar, 0.86),
    2.85,
    "weave",
    [-0.22, 0, 0],
    1.3,
  );
  for (const side of [-1, 1]) {
    b.tube([side * 15, 39, 1], [side * 27, 41, 1], 2.1, p.frame, "metal");
    b.tube([side * 27, 41, 1], [side * 27, 64, 1], 2.1, p.frame, "metal");
    b.box([side * 27, 65, 2], [6, 4, 28], p.arms, 1.9);
  }
}

export function workstation(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const s of [-1, 1]) {
    const x = s * 64;
    b.box([x, 2, 0], [8, 4, 62], p.legs, 1.4, "metal");
    b.box([x, 25, -3], [7, 46, 8], p.legs, 0.95, "metal");
    b.box([x, 58, -3], [6, 31, 7], p.trim, 0.85, "metal");
    b.box([x, 70, 0], [7, 5, 53], p.legs, 0.8, "metal");
  }
  b.box([0, 68, -8], [128, 7, 6], p.legs, 1, "metal");
  b.box([0, 74, 0], [150, 4, 70], c, 1.8, "oak");
  b.box([0, 76.7, -20], [30, 1.4, 17], p.trim, 0.65, "metal");
  b.box([0, 91, -21], [7, 28, 4], p.trim, 0.75, "metal");
  b.box([0, 105, -17], [70, 40, 4], p.monitor, 1.4);
  b.box([0, 105.5, -14.96], [68, 37, 0.4], p.screen, 0.18, "glass");
  b.box([0, 86, -14.88], [3, 0.45, 0.22], p.trim);
  b.box([5, 76.23, 13], [76, 0.46, 32], p.mat, 0.2, "weave");
  b.box([0, 77.4, 13], [41, 1.9, 14], p.keyboard, 0.8);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 15; j++) {
      const space = i === 4 && j === 7;
      if (i === 4 && j > 4 && j < 10 && !space) continue;
      b.box(
        [(j - 7) * 2.6, 78.6, 8 + i * 2.5],
        [space ? 12.6 : 2.28, 0.74, 2.1],
        i === 0 && j === 0 ? p.accent : i === 4 ? tint(p.keys, 0.5) : p.keys,
      );
    }
  }
  b.oval([31, 77.7, 15], [3.6, 2.3, 5.5], p.mouse);
  bookStack(b, [-53, 76, -8], p);
  b.tube([55, 76, -13], [55, 88, -13], 4.6, p.holder, "matte", 4.6, 24);
  for (let i = 0; i < 5; i++)
    b.tube(
      [55, 84, -13],
      [49 + i * 3, 97 - (i % 3) * 2, -12 - (i % 2) * 4],
      0.46,
      i % 2 ? p.pens : tint(p.pens, 1.35),
    );
}

export function vanity(b: Builder, item: Item) {
  const c = item.color,
    p = modelColors(item);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      b.tube(
        [49 * s, 0, 18 * t],
        [46 * s, 60, 16 * t],
        1.85,
        p.legs,
        "metal",
        2.6,
      );
    }
    b.box([s * 47, 61, 0], [4, 4, 36], p.legs, 0.6, "metal");
  }
  b.box([0, 67, 0], [108, 14, 43], tint(c, 0.67), 1.8, "oak");
  b.box([0, 75, 0], [110, 3, 46], c, 1.35, "oak");
  for (const s of [-1, 1]) {
    b.box([s * 26.6, 67, 21.5], [52.1, 12.2, 2], p.drawers, 0.95, "oak");
    b.tube([s * 26.6, 67, 22.5], [s * 26.6, 67, 24.2], 1.5, p.handles, "metal");
    b.tube([s * 21, 76, -20], [s * 21, 99, -20], 1.2, p.frame, "metal");
  }
  b.tube([0, 115, -22], [0, 115, -18], 35, p.frame, "metal", 35, 64);
  b.tube([0, 115, -18], [0, 115, -17.6], 33.7, p.light, "light", 33.7, 64);
  b.tube([0, 115, -17.6], [0, 115, -17.2], 32, p.glass, "glass", 32, 64);
  b.box([32, 77.2, 2], [28, 1.4, 18], p.tray, 0.66);
  for (const [i, col] of ["#91775e", "#c2856f", "#d1b38e"].entries()) {
    const x = 23 + i * 9,
      z = i === 1 ? -2 : 4,
      h = [11, 16, 8][i];
    b.box(
      [x, 77.9 + h / 2, z],
      [7.4, h, 6.1],
      item.parts?.bottles ? tint(p.bottles, 1 + i * 0.2) : col,
      1.5,
      "glass",
    );
    b.tube([x, 77.9 + h, z], [x, 80.9 + h, z], 2.2, p.caps, "metal");
  }
  b.tube([-39, 76.5, 1], [-39, 87, 1], 5, p.holder, "matte", 5.5, 24);
  for (let i = 0; i < 5; i++) {
    const x = -45 + i * 3,
      y = 95 + (i % 2) * 4,
      z = 1 + (i % 3) * 2;
    b.tube([-39, 80, 1], [x, y, z], 0.56, p.caps, "metal");
    b.oval([x, y + 0.5, z], [1.65, 2.8, 1.65], p.brush, "weave");
  }
}
