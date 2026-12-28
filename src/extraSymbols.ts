import type { Item } from "./types";
import { extraColors } from "./models/extras";
export function drawExtra(g: CanvasRenderingContext2D, i: Item, s: number) {
  const p = extraColors(i),
    c = i.color,
    w = i.w,
    d = i.d;
  g.save();
  g.strokeStyle = "#4c382c9c";
  g.lineJoin = "round";
  g.lineWidth = 0.84 / s;
  function block(
    x: number,
    y: number,
    a: number,
    b: number,
    color: string,
    r = 0.05,
  ) {
    g.beginPath();
    g.roundRect(
      w * (x - a / 2),
      d * (y - b / 2),
      w * a,
      d * b,
      r * Math.min(w * a, d * b),
    );
    g.fillStyle = color;
    g.fill();
    g.stroke();
  }
  function oval(
    x: number,
    y: number,
    a: number,
    b: number,
    color: string,
    angle = 0,
  ) {
    g.beginPath();
    g.ellipse(w * x, d * y, w * a, d * b, angle, 0, 2 * Math.PI);
    g.fillStyle = color;
    g.fill();
    g.stroke();
  }
  const both = [-1, 1];
  switch (i.kind) {
    case "roundCoffee":
      oval(0, 0, 0.5, 0.5, c);
      oval(0, 0, 0.46, 0.46, c);
      break;
    case "nesting":
      oval(0.285, 0.087, 0.215, 0.39, p.second);
      oval(-0.2, 0, 0.3, 0.5, c);
      break;
    case "roundRug":
      g.strokeStyle = "transparent";
      [p.edge, p.pattern, p.edge, c, p.pattern, c].forEach((t, j) => {
        const r = [0.5, 0.47, 0.45, 0.42, 0.2, 0.18][j];
        oval(0, 0, r, r, t);
      });
      break;
    case "runner":
      block(0, 0, 1, 1, p.edge);
      block(0, 0, 0.86, 0.92, c);
      for (let n = -3; n <= 3; n++) {
        g.save();
        g.translate(0, d * n * 0.124);
        g.rotate(Math.PI / 4);
        block(0, 0, 0.27, 0.086, p.pattern);
        block(0, 0, 0.16, 0.05, p.edge);
        g.restore();
      }
      break;
    case "arcLamp":
      oval(-0.32, 0, 0.18, 0.43, p.base);
      block(0.02, 0, 0.67, 0.07, c);
      oval(0.3, 0, 0.2, 0.5, p.shade);
      break;
    case "ficus":
      oval(0, 0, 0.32, 0.32, p.pot);
      for (let n = 0; n < 12; n++) {
        const a = n * 2.4;
        const r = n > 7 ? 0.16 : 0.28;
        oval(
          Math.cos(a) * r,
          Math.sin(a) * r,
          0.23,
          0.098,
          n > 7 ? p.tips : c,
          a,
        );
      }
      break;
    case "singleBed":
    case "upholsteredBed":
    case "bunk":
      block(0, 0, 1, 1, c);
      block(0, 0.02, 0.91, 0.91, p.sheet, 0.12);
      for (const x of i.kind === "upholsteredBed" ? [-0.22, 0.22] : [0])
        block(
          x,
          -0.32,
          x === 0 ? 0.65 : 0.39,
          0.184,
          x > 0 ? p.rightPillow : p.pillow,
          0.21,
        );
      block(0, 0.125, 0.94, 0.7, p.upper ?? p.quilt, 0.075);
      block(0, -0.18, 0.94, 0.09, p.upper ?? p.quilt, 0.15);
      block(0, 0.3, 0.95, 0.17, p.throw);
      if (i.kind === "bunk") {
        for (const a of both) block(a * 0.465, 0, 0.06, 0.95, c);
        block(0.46, 0.38, 0.08, 0.17, p.ladder);
      }
      break;
    case "bench":
      block(0, 0, 1, 1, p.frame);
      for (let j = -1; j <= 1; j++) block(j * 0.33, 0, 0.326, 0.94, c, 0.11);
      break;
    case "stoolBar":
      block(0, 0.04, 1, 0.91, c, 0.22);
      block(0, -0.41, 1, 0.18, p.back, 0.35);
      break;
    case "balcony":
      block(0, 0, 1, 1.08, c, 0);
      block(-0.236, -0.21, 0.5, 0.39, p.glass);
      block(0.236, 0.21, 0.5, 0.39, p.glass);
      block(0, 0, 1, 0.08, p.rail);
      for (const f of both) block(0.42 * f, 0.16 * f, 0.018, 0.45, p.handles);
      break;
    case "floorMirror":
      block(0, 0, 1, 0.88, c);
      block(0, 0.24, 0.89, 0.31, p.glass);
      break;
    case "wallShelf":
      block(0, 0, 1, 1, c);
      for (const a of both) block(0.39 * a, 0, 0.03, 1, p.metal);
      break;
    case "console":
    case "shoe":
    case "dresser":
    case "mediaWall":
    case "island": {
      const n = i.kind === "mediaWall" ? 4 : Math.max(1, i.doors);
      block(0, 0, 1, 1, c);
      for (let j = 0; j < n; j++)
        block(
          (j + 0.5) / n - 0.5,
          0.418,
          0.98 / n,
          0.125,
          p.doors ?? p.drawers ?? c,
        );
      if (i.kind === "mediaWall") block(0.04, -0.28, 0.59, 0.14, p.frame);
      if (i.kind === "island") block(0, -0.04, 1, 0.92, i.counter);
      break;
    }
    default:
      g.restore();
      return false;
  }
  g.restore();
  return true;
}
