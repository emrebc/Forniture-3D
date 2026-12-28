import type { ModelColors } from "../modelParts";
import { TorusGeometry } from "three";
import { Builder } from "./builder";

// Dimensions match cabinetry(). The slab leaves a real opening for the basin.
export function sinkTop(b: Builder, w: number, c: string, p: ModelColors) {
  const chrome = p.rim,
    steel = p.sink;
  const half = Math.min(28, w * 0.39);
  const strip = w / 2 - half;
  for (const sign of [-1, 1]) {
    b.box([sign * (half + strip / 2), 88, 0], [strip, 4, 63], c, 0.4);
    b.box([sign * (half - 0.7), 88, 4], [1.5, 4, 39], steel);
    b.box([sign * half, 90.32, 4], [2.2, 0.64, 41], chrome, 0.3, "metal");
    b.box(
      [0, 90.32, 4 + sign * 19],
      [half * 2, 0.64, 2.2],
      chrome,
      0.3,
      "metal",
    );
  }
  b.box([0, 88, -23.25], [half * 2, 4, 16.5], c, 0.35);
  b.box([0, 88, 27.25], [half * 2, 4, 8.5], c, 0.35);
  b.box([0, 86.2, 4], [half * 2, 0.4, 38], steel, 0.17, "metal");
  b.tube([0, 86.45, 4], [0, 86.8, 4], 4, chrome, "metal", 4, 24);
  b.tube([0, 86.8, 4], [0, 87, 4], 2.8, p.drain, "metal");
  b.tube([0, 90, -22], [0, 92, -22], 3.5, p.tap, "metal");
  b.tube([0, 91, -22], [0, 103, -22], 2.8, p.tap, "metal");
  b.tube([0, 94, -22], [0, 115.6, -22], 1.45, p.tap, "metal");
  b.add(
    new TorusGeometry(9, 1.45, 12, 24, Math.PI),
    [0, 115.55, -13],
    p.tap,
    "metal",
    [0, Math.PI / 2, 0],
  );
  b.tube([0, 115.6, -4], [0, 110, -4], 1.45, p.tap, "metal");
  b.tube([0, 110, -4], [0, 106, -4], 2.0, p.tap, "metal");
  b.tube([0, 99, -22], [4.6, 99, -22], 2.5, p.tap, "metal");
  b.tube([4.6, 99, -22], [6.5, 106, -22], 0.78, p.tap, "metal");
}

export function hob(b: Builder, w: number, p: ModelColors) {
  const width = Math.min(64, w * 0.85);
  b.box([0, 90.6, 0], [width, 1.2, 50], p.hob, 0.55, "glass");
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const radius = Math.min(width * 0.195, i === j ? 8 : 10);
      b.add(
        new TorusGeometry(radius, 0.26, 8, 44),
        [i * width * 0.245, 91.24, j * 11.5 - 1.5],
        p.rings,
        "metal",
        [Math.PI / 2, 0, 0],
      );
    }
  }
  for (let j = 0; j < 6; j++)
    b.box(
      [(j - 2.5) * 2.5, 91.3, 22],
      [1.3, 0.32, 0.56],
      j === 0 ? p.indicator : p.keys,
    );
}
