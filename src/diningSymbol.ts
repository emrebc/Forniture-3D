import type { Item } from "./types";
import { diningLayout, diningColors } from "./dining";

export function drawDining(
  g: CanvasRenderingContext2D,
  i: Item,
  s: number,
): void {
  const { rim, seats, outerW, outerD } = diningLayout(i.kind);
  const c = diningColors(i);
  g.save();
  g.scale(i.w / outerW, i.d / outerD);
  g.lineWidth = Math.min(2, 1 / s);
  g.strokeStyle = "rgba(56,40,28,.48)";
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
    stroke = true,
  ) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = color;
    g.fill();
    if (stroke) g.stroke();
  }
  function disc(r: number, color: string, stroke = true) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    if (stroke) g.stroke();
  }
  for (const seat of seats) {
    g.save();
    g.translate(seat.x, seat.y);
    g.rotate(seat.angle);
    rect(-22, -22, 44, 43, 5, c.chairFrame);
    rect(-21, -20, 42, 41, 5, c.seat, false);
    rect(-22, -26, 44, 8, 4, c.back);
    g.restore();
  }
  g.beginPath();
  for (const p of rim) g.lineTo(p.x, p.y);
  g.closePath();
  g.fillStyle = i.color;
  g.fill();
  g.stroke();
  if (s > 0.5) {
    g.save();
    g.clip();
    g.strokeStyle = "rgba(70,40,14,.10)";
    const stone = i.topMaterial === "porcelain";
    for (let y = -60; y < 60; y += stone ? 32 : 6) {
      g.beginPath();
      for (let x = -125; x <= 125; x += 5) {
        g.lineTo(
          x,
          y +
            Math.sin(y + x * 0.08) +
            (stone ? 0.57 * x + 1.1 * Math.cos(x * 0.26) : 0),
        );
      }
      g.stroke();
    }
    g.restore();
  }
  g.strokeStyle = "rgba(56,40,28,.24)";
  for (const seat of seats) {
    g.save();
    g.translate(seat.plateX, seat.plateY);
    g.rotate(seat.angle);
    disc(15, c.placemat, false);
    disc(11, c.plate);
    if (s > 0.43) {
      for (const side of [-1, 1])
        rect(side * 12.4 - 0.8, -8, 1.6, 16, 0.7, c.cutlery, false);
      g.rotate(-0.22);
      rect(-3.5, -8, 7, 16, 0.6, c.napkin, false);
      rect(-3.7, -1.35, 7.4, 2.7, 0.4, c.cutlery, false);
    }
    g.restore();
  }
  disc(9, c.bowl);
  disc(6, "rgba(0,0,0,.15)", false);
  g.restore();
}
