import { area, bounds, footprint } from "./geometry";

import type { Room, Point, Item } from "./types";

type Canvas = CanvasRenderingContext2D;

export function planFloor(g: Canvas, r: Room, pts: Point[], s: number) {
  g.save();
  g.beginPath();
  pts.forEach(({ x, y }, j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  // Opaque base keeps the editor dot grid off the floors.
  g.fillStyle = "#fffefa";
  g.fill();
  g.fillStyle = r.floor + "65";
  g.fill();
  g.clip();
  // A thin recessed lip adds separation from the cut wall.
  g.strokeStyle = "#5b45340e";
  g.lineWidth = Math.min(28, 22 * s);
  g.stroke();
  const frame = bounds(pts);
  const tile = r.finish === "tile";
  const pitch = (tile ? 60 : 20) * s;
  if (pitch > 6 && frame.w + frame.d < 240 * pitch) {
    g.beginPath();
    for (let row = 0; row * pitch < frame.d; row++) {
      const y = frame.minY + row * pitch;
      g.moveTo(frame.minX, y);
      g.lineTo(frame.maxX, y);
      for (
        let x = frame.minX + (tile ? 0 : (row * 2.7) % 6) * pitch;
        x < frame.maxX;
        x += (tile ? 1 : 6) * pitch
      ) {
        g.moveTo(x, y);
        g.lineTo(x, y + pitch);
      }
    }
    g.strokeStyle = tile ? "#65544223" : "#65544211";
    g.lineWidth = 0.65;
    g.stroke();
  }
  g.restore();
}

// Lay out labels on the unoccupied floor, including inside a narrow corridor
// or a wing of a concave plan. The grid is bounded independently of zoom.
function openFloor(r: Room, s: number) {
  const b = bounds(r.points);
  const nx = Math.min(104, Math.ceil((b.w * s) / 2)),
    ny = Math.min(104, Math.ceil((b.d * s) / 2));
  const sx = b.w / nx,
    sy = b.d / ny;
  const cells = new Uint8Array(nx * ny);
  function paint(pts: Point[], floor: boolean) {
    const box = bounds(pts);
    const lo = Math.max(0, Math.floor((box.minY - b.minY) / sy));
    const hi = Math.min(ny, Math.ceil((box.maxY - b.minY) / sy));
    for (let row = lo; row < hi; row++) {
      const y = b.minY + (row + 0.5) * sy;
      const crossings: number[] = [];
      for (let j = 0; j < pts.length; j++) {
        const a = pts[j],
          c = pts[(j + 1) % pts.length];
        if (a.y > y !== c.y > y)
          crossings.push(
            (a.x + ((y - a.y) * (c.x - a.x)) / (c.y - a.y) - b.minX) / sx,
          );
      }
      crossings.sort((a, b) => a - b);
      for (let j = 0; j + 1 < crossings.length; j += 2) {
        const l = Math.max(
          0,
          (floor ? Math.ceil : Math.floor)(crossings[j] - 1e-6),
        );
        const h = Math.min(
          nx,
          (floor ? Math.floor : Math.ceil)(crossings[j + 1] + 1e-6),
        );
        if (h > l) cells.fill(floor ? 1 : 0, row * nx + l, row * nx + h);
      }
    }
  }
  paint(r.points, true);
  for (const i of r.items) {
    if (i.kind === "rug" || i.kind === "beam") continue;
    const points = footprint(i);
    paint(points, false);
    if (i.kind === "door") {
      const hinge = points[3];
      const pointsOnArc = Array.from({ length: 13 }, (_, k) => {
        const t = (i.angle * Math.PI) / 180 + (k * Math.PI) / 24;
        return {
          x: hinge.x + Math.cos(t) * i.w,
          y: hinge.y + Math.sin(t) * i.w,
        };
      });
      paint([hinge, ...pointsOnArc], false);
    }
  }
  // Maximal empty rectangles from each row's histogram of open cells.
  const heights = new Uint16Array(nx + 1);
  const spaces: {
    x: number;
    y: number;
    w: number;
    h: number;
    offset: number;
  }[] = [];
  for (let row = 0; row < ny; row++) {
    const stack: number[] = [];
    for (let col = 0; col <= nx; col++) {
      heights[col] = col < nx && cells[row * nx + col] ? heights[col] + 1 : 0;
      while (stack.length && heights[stack.at(-1)!] > heights[col]) {
        const rows = heights[stack.pop()!],
          left = (stack.at(-1) ?? -1) + 1;
        if (stack.length && heights[stack.at(-1)!] === rows) continue;
        const w = (col - left) * sx * s,
          h = rows * sy * s;
        if (w < 13 || h < 12) continue;
        const x = (col + left) * 0.5,
          y = row + 1 - rows * 0.5;
        spaces.push({
          x: b.minX + x * sx,
          y: b.minY + y * sy,
          w,
          h,
          offset: Math.hypot(x / nx - 0.5, y / ny - 0.5),
        });
      }
      stack.push(col);
    }
  }
  return spaces;
}

export function roomBadge(
  g: Canvas,
  r: Room,
  s: number,
  origin: Point,
  index: number,
  invalid: boolean,
) {
  const spaces = openFloor(r, s);
  if (!spaces.length) return;
  g.save();
  const areaText =
    (area(r.points) / 1e4).toLocaleString("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " m²";
  const words = r.name.split(" ");
  const initial = Math.max(10, Math.min(19, Math.round(8.5 + s * 7)));
  const font = (px: number, strong: boolean) =>
    (strong ? "650 " : "520 ") + px + 'px "Inter Variable", sans-serif';
  const layout = (
    lines: string[],
    size: number,
    withArea: boolean,
    compact = false,
  ) => {
    const sub = size - 1;
    const padding = compact ? 0.39 : s < 0.5 ? 0.64 : 0.95;
    const compression = compact ? 0.9 : 1;
    g.font = font(size, true);
    const nameWidth = Math.max(
      ...lines.map((line) => g.measureText(line).width),
    );
    g.font = font(sub, false);
    const w =
      Math.max(nameWidth, withArea ? g.measureText(areaText).width : 0) *
        compression +
      size * padding;
    const lineHeight = size * (compact ? 1.09 : 1.16),
      h =
        lineHeight * (lines.length + Number(withArea)) +
        size * (compact ? 0.23 : 0.51);
    let candidate: (typeof spaces)[number] | undefined,
      score = -Infinity;
    const inset = compact ? 0.94 : Math.max(1.5, Math.min(8, s * 4.75));
    for (const space of spaces) {
      const dx = space.w - w,
        dy = space.h - h;
      if (dx < inset * 2 || dy < inset * 2) continue;
      const weight =
        Math.min(dx, dy) +
        Math.min(Math.max(dx, dy), 80) * 0.09 -
        space.offset * 18;
      if (weight > score) {
        candidate = space;
        score = weight;
      }
    }
    if (!candidate) return false;
    g.translate(origin.x + candidate.x * s, origin.y + candidate.y * s);
    g.fillStyle = "#fffefaf0";
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, size * 0.38);
    g.fill();
    g.lineWidth = 0.65;
    g.strokeStyle = "#51494129";
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = font(size, true);
    g.fillStyle = invalid ? "#c83127" : "#302f2b";
    const first = -h / 2 + size * (compact ? 0.72 : 0.9);
    const limit = w - size * padding + 0.04;
    lines.forEach((line, j) =>
      g.fillText(line, 0, first + j * lineHeight, limit),
    );
    if (withArea) {
      g.font = font(sub, false);
      g.fillStyle = "#676660";
      g.fillText(areaText, 0, first + lines.length * lineHeight, limit);
    }
    return true;
  };
  let done = false;
  const min = Math.max(9, Math.round(initial * 0.72));
  for (let size = initial; size >= min; size--) {
    done =
      layout([r.name], size, true) ||
      (words.length > 1 &&
        !words.includes("+") &&
        layout([words.slice(0, -1).join(" "), words.at(-1)!], size, true));
    if (done) break;
  }
  const shortName = r.name
    .replace(/ odası$/i, "")
    .replace(/ \+ WC$/i, "")
    .replace(/^Küçük WC$/i, "WC");
  for (let size = initial; !done && size >= min; size--) {
    done = layout([r.name + " · " + areaText], size, false);
  }
  if (!done) {
    const variants = [...new Set([r.name, shortName])];
    done = variants.some(
      (name) =>
        layout([name], 9, true, true) ||
        layout([name + " · " + areaText], 9, false, true),
    );
    if (!done)
      done = variants.some(
        (name) => layout([name], 10, false) || layout([name], 9, false, true),
      );
    if (!done) layout([String(index + 1)], 9, false, true);
  }
  g.restore();
}

// Draw each symbol in its own unit square. The front edge is at y = 1,
// matching the +Z orientation of the parametric 3D furniture.
export function furniture(g: Canvas, i: Item, s: number) {
  const { w, d, color: c } = i;
  g.translate(-w / 2, -d / 2);
  const ink = "#473b3199",
    detail = "#48322565",
    milk = "#faf5e9";
  g.lineWidth = Math.max(0.58, Math.min(1.3, 0.47 + 0.4 * s)) / s;
  g.lineJoin = "round";
  let shadow =
    s > 0.32 && !["art", "window", "curtain", "rug", "column"].includes(i.kind);
  const paint = (fill: string, stroke: string) => {
    if (fill) {
      g.fillStyle = fill;
      if (shadow) {
        const blur = Math.min(10, 7 * s);
        g.shadowColor = "#3e2a173b";
        g.shadowBlur = blur;
        g.shadowOffsetX = blur * 0.26;
        g.shadowOffsetY = blur * 0.38;
        g.fill();
        g.shadowColor = "transparent";
        g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0;
        shadow = false;
      } else g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.stroke();
    }
  };
  const rect = (
    x: number,
    y: number,
    a: number,
    b: number,
    fill: string,
    round = 0.04,
    stroke = ink,
  ) => {
    g.beginPath();
    g.roundRect(x * w, y * d, a * w, b * d, round * Math.min(a * w, b * d));
    paint(fill, stroke);
  };
  const seg = (x: number, y: number, a: number, b: number, color = detail) => {
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x * w, y * d);
    g.lineTo(a * w, b * d);
    g.stroke();
  };
  const oval = (
    x: number,
    y: number,
    a: number,
    b: number,
    fill: string,
    stroke = ink,
  ) => {
    g.beginPath();
    g.ellipse(x * w, y * d, a * w, b * d, 0, 0, Math.PI * 2);
    paint(fill, stroke);
  };
  const arrangement = (x: number, y: number, r: number) => {
    const a = (r * Math.min(w, d)) / w,
      b = (r * Math.min(w, d)) / d;
    oval(x, y, a, b, "#e8ddc6");
    for (let j = 0; j < 7; j++) {
      const v = j * 2.4;
      oval(
        x + Math.cos(v) * a * 0.55,
        y + Math.sin(v) * b * 0.55,
        a * 0.56,
        b * 0.55,
        j % 2 ? "#778269" : "#455b40",
        "",
      );
    }
    oval(x, y, a * 0.52, b * 0.52, "#fff9e9", "");
  };
  switch (i.kind) {
    case "sofa":
    case "loveseat":
    case "sectional":
    case "armchair": {
      const chaise = i.kind === "sectional",
        arm = i.kind === "armchair";
      const depth = chaise ? 0.53 : 1;
      const n = arm ? 1 : i.kind === "loveseat" ? 2 : 3;
      const inset = arm ? 0.136 : 0.063;
      rect(0, 0, 1, depth, c, 0.085);
      if (chaise) rect(0, 0.27, 0.36, 0.73, c, 0.07);
      for (let j = 0; j < n; j++) {
        const x =
          chaise && j > 0
            ? 0.36 + ((1 - 0.36 - inset) * (j - 1)) / 2
            : inset + ((1 - 2 * inset) * j) / n;
        const width = chaise
          ? j
            ? (1 - 0.36 - inset) / 2
            : 0.36 - inset
          : (1 - 2 * inset) / n;
        const end = chaise && !j ? 1 : depth;
        rect(x, 0.22 * depth, width, end - 0.23 * depth, c, 0.088);
        rect(
          x,
          0.22 * depth,
          width,
          end - 0.23 * depth,
          "#ffffff35",
          0.088,
          "",
        );
        rect(x, 0.055 * depth, width, 0.235 * depth, c, 0.215);
        rect(x, 0.055 * depth, width, 0.235 * depth, "#fffefc25", 0.215, "");
      }
      for (const x of [0, 1 - inset])
        rect(x, 0.012 * depth, inset, depth * 0.96, c, 0.29);
      if (!arm) {
        for (const x of [0.18, 0.82]) {
          g.save();
          g.translate(w * x, d * depth * 0.4);
          g.rotate(x < 0.5 ? 0.33 : -0.33);
          rect(
            -0.072,
            -0.095 * depth,
            0.144,
            0.19 * depth,
            x < 0.5 ? "#b7b998" : "#c88860",
            0.25,
            detail,
          );
          g.restore();
        }
      }
      break;
    }
    case "bed": {
      rect(0, 0, 1, 1, c, 0.042);
      rect(0.024, 0.065, 0.952, 0.91, milk, 0.055);
      const n = w >= 125 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const x = (k + 0.5) / n;
        rect(x - 0.42 / n, 0.102, 0.84 / n, 0.198, "#fffdf8", 0.19, detail);
        rect(
          x - 0.33 / n,
          0.228,
          0.66 / n,
          0.13,
          k ? "#bab69d" : "#c5ad91",
          0.15,
          detail,
        );
      }
      rect(0.005, 0.35, 0.99, 0.647, "#eee3d1", 0.047);
      rect(0.005, 0.344, 0.99, 0.123, "#fcf6ed", 0.18, detail);
      rect(0.006, 0.745, 0.988, 0.188, c, 0.048);
      seg(0.01, 0.77, 0.99, 0.77, milk);
      seg(0.01, 0.906, 0.99, 0.906, milk);
      break;
    }
    case "rug": {
      rect(0, 0, 1, 1, c, 0.006, detail);
      rect(0.028, 0.035, 0.944, 0.93, "#fffdf638", 0, detail);
      rect(0.042, 0.056, 0.916, 0.888, "", 0, "#564c3829");
      if (s > 0.36) {
        const nx = Math.max(1, Math.min(12, Math.round(w / 43))),
          ny = Math.max(1, Math.min(12, Math.round(d / 43)));
        const dx = (0.91 * w) / nx,
          dy = (0.89 * d) / ny;
        g.beginPath();
        for (let j = 0; j < nx; j++)
          for (let k = 0; k < ny; k++) {
            const x = w * 0.045 + (j + 0.5) * dx,
              y = d * 0.055 + (k + 0.5) * dy;
            g.moveTo(x - dx * 0.45, y);
            g.lineTo(x, y + dy * 0.46);
            g.lineTo(x + dx * 0.45, y);
            g.lineTo(x, y - dy * 0.46);
            g.closePath();
          }
        g.strokeStyle = "#5e462824";
        g.stroke();
      }
      break;
    }
    case "wardrobe":
    case "cabinet":
    case "kitchen":
    case "sinkUnit":
    case "hobUnit": {
      const counter = ["kitchen", "sinkUnit", "hobUnit"].includes(i.kind);
      rect(0, 0, 1, 1, c, 0);
      const n = i.doors;
      for (let k = 0; k < n; k++) {
        rect(k / n, 0, 1 / n, 1, "#ffffff14", 0, detail);
        rect((k + 0.33) / n, 0.883, 0.34 / n, 0.056, "#574738", 0.38, "");
      }
      if (counter) rect(0, 0, 1, n ? 0.815 : 1, i.counter, 0.015, detail);
      if (i.kind === "sinkUnit") {
        rect(0.215, 0.11, 0.57, 0.64, "#c2cfcc", 0.14);
        rect(0.246, 0.161, 0.508, 0.536, "#a5b3b1", 0.09, detail);
        oval(0.5, 0.535, 0.029, 0.056, "#eeebe3", detail);
        rect(0.479, 0.052, 0.042, 0.322, "#f8f6f0", 0.39);
      }
      if (i.kind === "hobUnit") {
        rect(0.23, 0.037, 0.54, 0.75, "#333534", 0.06);
        for (const x of [0.377, 0.624])
          for (const y of [0.235, 0.576]) {
            const radius = (x - 0.5) * (y - 0.4) > 0 ? 0.075 : 0.063;
            oval(x, y, radius, Math.min(0.15, (radius * w) / d), "", "#c3c8c5");
          }
      }
      break;
    }
    case "ovalDining":
    case "dining": {
      const curved = i.kind === "ovalDining";
      for (const j of [-1, 0, 1]) {
        for (const side of [-1, 1]) {
          g.save();
          g.translate(
            (0.5 + j * 0.315) * w,
            (0.5 + side * (curved && j ? 0.28 : 0.353)) * d,
          );
          g.rotate((side > 0 ? Math.PI : 0) - (curved ? side * j * 0.29 : 0));
          shadow = s > 0.32;
          rect(-0.104, -0.14, 0.208, 0.273, "#f3eada", 0.19);
          rect(-0.104, -0.14, 0.208, 0.053, c, 0.31);
          g.restore();
        }
      }
      shadow = s > 0.32;
      if (curved) {
        oval(0.5, 0.5, 0.495, 0.301, c);
        oval(0.5, 0.5, 0.478, 0.284, "#fff7e819", "#fff7df61");
        for (const j of [-1, 0, 1]) {
          for (const side of [-1, 1]) {
            const x = 0.5 + j * 0.254,
              y = 0.5 + side * (j ? 0.133 : 0.173);
            oval(x, y, 0.061, 0.071, milk, detail);
            rect(x - 0.016, y - 0.04, 0.032, 0.08, "#888f78", 0, "");
          }
        }
      } else rect(0.03, 0.21, 0.94, 0.58, c, 0.044);
      arrangement(0.5, 0.5, 0.05);
      break;
    }
    case "roundTable":
      oval(0.5, 0.5, 0.496, 0.496, c);
      oval(0.5, 0.5, 0.464, 0.464, "#ffffff13", "#ffefce90");
      break;
    case "officeChair":
      for (let j = 0; j < 5; j++) {
        const t = (j * 2 * Math.PI) / 5,
          x = 0.5 + 0.457 * Math.cos(t),
          y = 0.5 + 0.457 * Math.sin(t);
        seg(0.5, 0.5, x, y, "#3e3934");
        oval(x, y, 0.033, 0.033, "#4a4641");
      }
      rect(0.13, 0.122, 0.74, 0.755, c, 0.246);
      rect(0.16, 0.211, 0.68, 0.63, "#ffffff1c", 0.21, "#ffffff21");
      rect(0.11, 0.029, 0.78, 0.154, c, 0.43);
      for (const x of [0.035, 0.875])
        rect(x, 0.26, 0.09, 0.433, "#43413b", 0.4);
      break;
    case "chair":
      rect(0.06, 0.08, 0.88, 0.865, milk, 0.17);
      rect(0.025, 0.02, 0.95, 0.163, c, 0.27);
      break;
    case "workstation":
    case "vanity":
    case "side":
    case "nightstand":
    case "coffee":
    case "desk":
      rect(0, 0, 1, 1, c, 0.055);
      rect(0.029, 0.05, 0.942, 0.9, "#fff6e414", 0.048, "#fff8e657");
      if (i.kind === "workstation") {
        rect(0.426, 0.108, 0.148, 0.25, "#676964", 0.09);
        rect(0.27, 0.173, 0.46, 0.104, "#202525", 0.23);
        rect(0.346, 0.605, 0.31, 0.241, "#e6e7e1", 0.135);
        if (w * s > 62) {
          for (const y of [0.668, 0.728, 0.788])
            seg(0.369, y, 0.632, y, "#64656880");
        }
        oval(0.734, 0.72, 0.029, 0.086, "#eaece7");
      } else if (i.kind === "vanity") {
        rect(0.2, 0.05, 0.6, 0.146, "#efdfbb", 0.34);
        rect(0.23, 0.089, 0.54, 0.131, "#a5c8d2", 0.32);
        oval(0.83, 0.55, 0.073, 0.178, "#f0e6d4");
        oval(0.835, 0.52, 0.035, 0.08, "#be9376");
        arrangement(0.13, 0.4, 0.139);
      } else if (i.decor) {
        if (i.kind === "coffee") {
          rect(0.18, 0.337, 0.212, 0.389, "#616951", 0.043);
          rect(0.195, 0.304, 0.187, 0.332, "#eee7d8", 0.05);
        }
        arrangement(i.kind === "coffee" ? 0.703 : 0.5, 0.5, 0.16);
      }
      break;
    case "shelf":
    case "tv":
      rect(0, 0, 1, 1, c);
      if (i.kind === "tv") {
        for (const x of [0.27, 0.73]) seg(x, 0.19, x, 0.71, "#282925");
        rect(0.109, 0.341, 0.782, 0.153, "#272927", 0.18);
      } else for (const x of [0.25, 0.5, 0.75]) seg(x, 0, x, 1);
      break;
    case "fridge":
      rect(0, 0, 1, 0.835, i.color, 0.045);
      rect(0.006, 0.833, 0.988, 0.159, "#c6c9c5", 0.24);
      break;
    case "lamp":
    case "pouf":
      oval(0.5, 0.5, 0.5, 0.5, c);
      if (i.kind === "lamp") oval(0.5, 0.5, 0.21, 0.21, "#fff8df");
      else oval(0.5, 0.5, 0.433, 0.433, "#ffffff12", "#ffffff54");
      break;
    case "plant":
      g.translate(w / 2, d / 2);
      g.scale(w, d);
      g.lineWidth = 0.62 / (s * Math.min(w, d));
      for (let j = 0; j < 12; j++) {
        g.rotate(2.4);
        g.beginPath();
        g.ellipse(0, 0.22, 0.106, j % 2 ? 0.262 : 0.214, 0, 0, Math.PI * 2);
        paint(["#799268", "#4e6743", "#65835d"][j % 3], "#395633a0");
      }
      break;
    case "window":
    case "curtain":
      rect(0, 0, 1, 1, c, 0.01);
      if (i.kind === "window") {
        rect(0.02, 0.214, 0.96, 0.414, "#cee3e7", 0, "#677d81");
        const n = Math.max(2, Math.min(12, Math.round(w / 63)));
        for (let j = 1; j < n; j++) seg(j / n, 0.18, j / n, 0.71, "#677d81");
      }
      break;
    case "column":
      rect(0, 0, 1, 1, c, 0);
      seg(0, 0, 1, 1);
      seg(1, 0, 0, 1);
      break;
    default:
      rect(0, 0, 1, 1, c, 0);
  }
}

// Dimension chains describe the runs along a filled rectangular envelope.
// Irregular footprints retain the editor's outer bounding dimensions.
export function perimeter(
  g: Canvas,
  rooms: Room[],
  corners: Point[],
  origin: Point,
  s: number,
  width: number,
  height: number,
) {
  const b = bounds(corners);
  if (
    rooms.length < 2 ||
    Math.abs(b.w * b.d - rooms.reduce((n, r) => n + area(r.points), 0)) > 0.001
  )
    return false;
  const points = rooms.flatMap((r) =>
    r.points.map((p) => ({ x: p.x + r.x, y: p.y + r.y })),
  );
  const entries = rooms.flatMap((r) =>
    r.items
      .filter(isEntry)
      .map((i) => ({ x: r.x + i.x, y: r.y + i.y, d: i.d })),
  );
  const size = Math.min(17, Math.max(12, Math.round(10 + 4 * s)));
  const horizontal = b.w * s,
    vertical = b.d * s;
  const rich =
    Math.min(horizontal, vertical) > 375 && width > 620 && height > 510;
  for (const axis of ["x", "y"] as const) {
    const cross = axis === "x" ? "y" : "x";
    const start = corners[0][axis];
    const length = axis === "x" ? b.w : b.d;
    for (const far of [false, true]) {
      const level = corners[far ? 2 : 0][cross];
      const side = far ? 1 : -1;
      const gap = far
        ? (axis === "x" ? height : width) -
          origin[cross] -
          (axis === "x" ? vertical : horizontal)
        : origin[cross];
      const cuts = [
        ...new Set(
          points
            .filter((p) => Math.abs(p[cross] - level) < 1e-4)
            .map((p) => p[axis]),
        ),
      ].sort((a, b) => a - b);
      const entrance = entries.find(
        (p) => Math.abs(p[cross] - level) < p.d + 0.1,
      );
      const inset = entrance
        ? Math.max(60, Math.min(69, gap - 14))
        : Math.max(21, Math.min(33, 18 + s * 11));
      const divided =
        rich &&
        cuts.length > 2 &&
        gap > inset + 10 &&
        cuts.every((v, j) => !j || (v - cuts[j - 1]) * s > size * 4.15);
      const total = !far;
      const band = divided ? inset + size * 2.25 : inset;
      g.save();
      g.translate(
        origin.x + (axis === "y" && far ? horizontal : 0),
        origin.y + (axis === "x" && far ? vertical : 0),
      );
      if (axis === "y") g.transform(0, 1, 1, 0, 0, 0);
      function row(positions: number[], off: number, main: boolean) {
        const at = side * off;
        const font = main ? size : size - 1;
        if (off + font > gap || length * s < 55) return;
        g.strokeStyle = main ? "#777873" : "#999b96";
        g.lineWidth = main ? 1 : 0.8;
        g.beginPath();
        g.moveTo(0, at);
        g.lineTo(length * s, at);
        for (const cut of positions) {
          const x = (cut - start) * s;
          g.moveTo(x, at - 5);
          g.lineTo(x, at + 5);
        }
        g.stroke();
        g.font =
          (main ? "650 " : "540 ") + font + 'px "Inter Variable", sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        for (let j = 1; j < positions.length; j++) {
          const span = positions[j] - positions[j - 1],
            x = (positions[j - 1] + span * 0.5 - start) * s;
          const text =
            (span / 100).toLocaleString("tr-TR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 3,
            }) + " m";
          const tw = g.measureText(text).width + font;
          if (tw + 3 > span * s) continue;
          g.save();
          g.translate(x, at);
          if (axis === "y") g.scale(-1, 1);
          g.fillStyle = "#f8f8f6";
          g.beginPath();
          g.roundRect(-tw / 2, -font * 0.77, tw, font * 1.54, 4);
          g.fill();
          g.fillStyle = main ? "#333633" : "#585d58";
          g.fillText(text, 0, font * 0.05);
          g.restore();
        }
      }
      if (divided && (!total || band + size < gap)) row(cuts, inset, false);
      if (total)
        row([start, start + length], band + size < gap ? band : inset, true);
      g.restore();
    }
  }
  return true;
}

export function isEntry(i: Item) {
  return (
    i.kind === "door" &&
    /^(daire girişi|giriş kapısı)$/.test(
      i.name.trim().toLocaleLowerCase("tr-TR"),
    )
  );
}
