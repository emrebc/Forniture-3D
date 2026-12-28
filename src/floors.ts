import type { Room } from "./types";

type Finish = Room["finish"];
type Sample = [name: string, hex: string];
type FinishSpec = {
  finish: Finish;
  label: string;
  description: string;
  side: number; // Physical size of one complete texture repeat, in cm.
  roughness: number;
  palette: Sample[];
};

export const finishes: FinishSpec[] = [
  {
    finish: undefined,
    label: "Parke",
    description: "Ahşap · 16 × 96 cm",
    side: 384,
    roughness: 0.61,
    palette: [
      ["Doğal meşe", "#deb991"],
      ["Beyaz meşe", "#f2dfbd"],
      ["Akçaağaç", "#e5c89a"],
      ["Bal meşe", "#c8925c"],
      ["Açık ceviz", "#b9916e"],
      ["Kestane", "#a16544"],
      ["Ceviz", "#785841"],
      ["Venge", "#50413a"],
    ],
  },
  {
    finish: "laminate",
    label: "Laminat",
    description: "Geniş panel · 22 × 132 cm",
    side: 264,
    roughness: 0.46,
    palette: [
      ["Açık ceviz", "#d1af8a"],
      ["Beyaz meşe", "#ece5d8"],
      ["Gri meşe", "#bbb8b0"],
      ["Kum meşesi", "#d8c3a4"],
      ["Keten", "#c7bbae"],
      ["Bal köpüğü", "#c49b72"],
      ["Tütün", "#926b53"],
      ["Füme meşe", "#68625e"],
    ],
  },
  {
    finish: "herringbone",
    label: "Balıksırtı",
    description: "Ahşap · 12 × 60 cm",
    side: 240 * Math.SQRT2,
    roughness: 0.58,
    palette: [
      ["Klasik meşe", "#d6b58a"],
      ["Açık dişbudak", "#ece0c9"],
      ["Kayın", "#ddb992"],
      ["Gri meşe", "#b5a99e"],
      ["Konyak", "#b5784a"],
      ["Tik", "#9c633e"],
      ["Koyu ceviz", "#765039"],
      ["İsli meşe", "#55473d"],
    ],
  },
  {
    finish: "tile",
    label: "Seramik",
    description: "Kare fayans · 60 × 60 cm",
    side: 240,
    roughness: 0.33,
    palette: [
      ["Kum beji", "#d5cec0"],
      ["Kırık beyaz", "#f4f2ec"],
      ["İnci", "#e4dfd7"],
      ["Pudra", "#d1bcb3"],
      ["Adaçayı", "#c3c9c5"],
      ["Mavi gri", "#9daeb6"],
      ["Beton", "#979e97"],
      ["Antrasit", "#504f4d"],
    ],
  },
  {
    finish: "stone",
    label: "Taş",
    description: "Doğal taş · 60 × 120 cm",
    side: 240,
    roughness: 0.78,
    palette: [
      ["Traverten", "#dbcab3"],
      ["Beyaz mermer", "#f1f0ed"],
      ["Kireç taşı", "#e4dccc"],
      ["Kum taşı", "#ccb8a0"],
      ["Gül kurusu", "#bb9281"],
      ["Gri mermer", "#b6b4af"],
      ["Kayrak", "#777a77"],
      ["Bazalt", "#444445"],
    ],
  },
];
export const floorSpec = (finish: Finish) =>
  finishes.find((f) => f.finish === finish) ?? finishes[0];

const size = 1024;
const cache = new Map<string, HTMLCanvasElement>();
const gray = (v: number) => "rgb(" + v + " " + v + " " + v + ")";
function noise(initial: number) {
  let seed = initial;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
type Context = CanvasRenderingContext2D;

// The same neutral pattern drives the material samples, plan fill and WebGL
// albedo. Tinting it separately keeps the cache bounded as the picker moves.
export function floorPattern(finish: Finish, target = size): HTMLCanvasElement {
  // A short mip chain keeps grout and wood grain from flickering as the
  // orthographic camera zooms out. Patterns are only downsampled once.
  const level = Math.max(
    64,
    Math.min(size, 2 ** Math.round(Math.log2(target))),
  );
  const key = finish + "-" + level;
  const existing = cache.get(key);
  if (existing) return existing;
  const cv = document.createElement("canvas");
  cv.width = cv.height = level;
  const g = cv.getContext("2d")!;
  if (level < size) {
    g.drawImage(floorPattern(finish, 2 * level), 0, 0, level, level);
    cache.set(key, cv);
    return cv;
  }
  g.fillStyle = finish === "tile" || finish === "stone" ? "#766f65" : "#acaba9";
  g.fillRect(0, 0, size, size);
  if (finish === "stone" || finish === "tile") {
    mineral(g, finish === "stone");
  } else {
    wood(g, finish);
  }
  cache.set(key, cv);
  return cv;
}

function plank(
  g: Context,
  w: number,
  h: number,
  seed: number,
  laminate: boolean,
) {
  const rand = noise(seed);
  const border = laminate ? 0.91 : 0.67;
  g.save();
  g.beginPath();
  g.rect(border, border, w - 2 * border, h - 2 * border);
  g.clip();
  g.fillStyle = gray(Math.round(249 - rand() * (laminate ? 13 : 33)));
  g.fillRect(0, 0, w, h);
  // Thin contours curve around an occasional knot in the timber.
  const knot = rand() > 0.38 && !laminate;
  const xKnot = w * (0.15 + rand() * 0.7),
    yKnot = h * (0.25 + rand() * 0.5);
  for (let j = 0; j < h; j++) {
    const y = rand() * h;
    const wave = (rand() - 0.5) * h * (laminate ? 0.07 : 0.16);
    const dy = y - yKnot;
    const bend = knot
      ? Math.sign(dy) * h * 0.13 * Math.exp((-Math.abs(dy) * 3) / h)
      : 0;
    g.strokeStyle =
      rand() < 0.55 ? "rgba(88,60,36," + rand() * 0.094 + ")" : "#ffffff56";
    g.lineWidth = 0.25 + rand() * 1.15;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(
      xKnot * 0.6,
      y + wave,
      xKnot - w * 0.1,
      y + bend,
      xKnot,
      y + bend,
    );
    g.bezierCurveTo(xKnot + w * 0.1, y + bend, xKnot + w * 0.3, y - wave, w, y);
    g.stroke();
  }
  if (knot) {
    g.fillStyle = "#6f462229";
    g.beginPath();
    g.ellipse(xKnot, yKnot, w * 0.046, h * 0.065, 0, 0, 2 * Math.PI);
    g.fill();
  }
  g.restore();
}
function wood(g: Context, finish: Finish) {
  if (finish === "herringbone") {
    // In the unrotated lattice, five horizontal cells alternate with five
    // vertical cells on every diagonal. Whole repeats align after rotation.
    const unit = size / (20 * Math.SQRT2);
    g.translate(size / 2, size / 2);
    g.rotate(Math.PI / 4);
    const wrap = (x: number) => (40 + x) % 20;
    for (let v = -25; v <= 20; v++)
      for (let u = -25; u <= 20; u++) {
        const diag = wrap(u - v) % 10;
        if (diag !== 0 && diag !== 9) continue;
        g.save();
        g.translate((u + (diag === 9 ? 1 : 0)) * unit, v * unit);
        if (diag === 9) g.rotate(Math.PI / 2);
        plank(
          g,
          5 * unit,
          unit,
          15123 + wrap(u) * 7682 + wrap(v) * 6127,
          false,
        );
        g.restore();
      }
    return;
  }
  const laminate = finish === "laminate";
  const h = size / (laminate ? 12 : 24),
    w = h * 6;
  const rand = noise(687);
  for (let row = 0; row < size / h; row++) {
    const offset = laminate ? ((row % 3) * w) / 3 : rand() * w;
    for (let col = 0; col < size / w; col++) {
      const seed = 521 + Math.floor(rand() * 1e8);
      const x = col * w - offset;
      for (const start of x < 0 ? [x, x + size] : [x]) {
        g.save();
        g.translate(start, row * h);
        plank(g, w, h, seed, laminate);
        g.restore();
      }
    }
  }
}
function mineral(g: Context, stone: boolean) {
  const rand = noise(479);
  const h = size / 4,
    w = h * (stone ? 2 : 1);
  for (let y = 0; y < size; y += h)
    for (let x = 0; x < size; x += w) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(1, 1, w - 2, h - 2);
      g.clip();
      g.fillStyle = gray(Math.round(251 - rand() * (stone ? 23 : 13)));
      g.fillRect(0, 0, w, h);
      if (stone) {
        for (let j = 0; j < 22; j++) {
          const offset = rand() * h * 1.7;
          const phase = rand() * 7;
          g.beginPath();
          for (let k = 0; k <= w; k += 4) {
            const y =
              offset -
              k * 0.46 +
              Math.sin(k * 0.032 + phase) * 9 +
              Math.sin(k * 0.14) * 2 +
              rand() * 5;
            g.lineTo(k, y);
          }
          g.strokeStyle = j % 2 ? "#fff7ee45" : "#8b756c26";
          for (const width of [17, 5, 1]) {
            g.lineWidth = width;
            g.globalAlpha = width === 1 ? 1 : 0.34;
            g.stroke();
          }
        }
      }
      g.restore();
    }
  for (let k = 0; k < 56000; k++) {
    g.fillStyle =
      rand() > 0.55 ? "#ffffff55" : stone ? "#54402d25" : "#847a680e";
    g.fillRect(
      rand() * size,
      rand() * size,
      0.45 + rand() * 2.5,
      0.45 + rand() * 1.7,
    );
  }
}
