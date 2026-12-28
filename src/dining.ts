import type { Item, Kind, Part } from "./types";

export type DiningModel = Pick<
  Item,
  "kind" | "color" | "topMaterial" | "legMaterial" | "parts"
>;
export const diningKinds = [
  "dining",
  "ovalDining",
  "roundDining",
  "squareDining",
  "eggDining",
  "softDining",
] as const;
export type DiningKind = (typeof diningKinds)[number];
export function isDining(k: Kind): k is DiningKind {
  return diningKinds.some((t) => t === k);
}

export function diningParts(i: DiningModel): Part[] {
  const colors = i.parts ?? {};
  const legs =
    i.legMaterial === "metal"
      ? "#434443"
      : i.legMaterial === "walnut"
        ? "#764728"
        : "#a2744e";
  const oval = i.kind === "ovalDining";
  const part = (key: string, label: string, fallback: string) => ({
    key,
    label,
    color: colors[key] ?? fallback,
  });
  return [
    part("legs", "Masa ayağı", legs),
    part(
      "chairFrame",
      "Sandalye iskeleti",
      i.kind === "softDining" ? "#51473c" : "#8d6444",
    ),
    part(
      "seat",
      "Oturma minderi",
      i.kind === "eggDining" ? "#bac2b2" : "#ebe0ca",
    ),
    part(
      "back",
      "Sandalye sırtı",
      i.kind === "eggDining" ? "#8a9684" : oval ? "#e0ceb5" : "#decdb2",
    ),
    part("placemat", "Supla", "#bb966b"),
    part("plate", "Tabak", "#fff9ea"),
    part("napkin", "Peçete", i.kind === "roundDining" ? "#b4714e" : "#82917b"),
    part("cutlery", "Çatal bıçak", "#b49969"),
    part("bowl", "Kâse", "#62715c"),
  ];
}
export const diningColors = (i: DiningModel) =>
  Object.fromEntries(diningParts(i).map(({ key, color }) => [key, color]));

// Both canvases use the same tabletop contour, seat transforms and place
// settings. Nominal units are centimetres, before the complete set is scaled
// to the edited outside dimensions. +Y points down the plan and +Z in 3D.
export type DiningSeat = {
  x: number;
  y: number;
  angle: number;
  plateX: number;
  plateY: number;
};
type DiningShape = { w: number; d: number; radius?: number };
const profiles: Record<DiningKind, DiningShape> = {
  dining: { w: 220, d: 106, radius: 2 },
  squareDining: { w: 122, d: 122, radius: 3 },
  roundDining: { w: 122, d: 122 },
  softDining: { w: 230, d: 110, radius: 31 },
  ovalDining: { w: 245, d: 116 },
  eggDining: { w: 215, d: 108 },
};
const TAU = Math.PI * 2;
function rim(kind: DiningKind) {
  const { w, d, radius } = profiles[kind];
  if (radius) {
    return Array.from({ length: 4 }, (_, k) =>
      Array.from({ length: 13 }, (_, n) => {
        const t = ((k + n / 12) * TAU) / 4;
        const x = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - radius);
        const y = (k <= 1 ? 1 : -1) * (d / 2 - radius);
        return { x: x + radius * Math.cos(t), y: y + radius * Math.sin(t) };
      }),
    ).flat();
  }
  // The asymmetric cross-sections of the egg are broad at the left end
  // and narrow towards the right end.
  const points = Array.from({ length: 96 }, (_, n) => {
    const t = (n * TAU) / 96;
    return {
      x: (w / 2) * Math.cos(t),
      y: Math.sin(t) * (kind === "eggDining" ? 1 - 0.37 * Math.cos(t) : 1),
    };
  });
  const half = Math.max(...points.map((p) => p.y));
  return points.map((p) => ({ ...p, y: (p.y * d) / (2 * half) }));
}
export function diningLayout(k: Kind) {
  const kind = isDining(k) ? k : "dining";
  const { w, d } = profiles[kind];
  const seats: DiningSeat[] = [];
  const four = kind === "roundDining" || kind === "squareDining";
  if (four) {
    for (let i = 0; i < 4; i++) {
      const angle = (i * TAU) / 4;
      const a = Math.sin(angle),
        b = -Math.cos(angle);
      seats.push({
        x: 57 * a,
        y: 57 * b,
        plateX: 39 * a,
        plateY: 39 * b,
        angle,
      });
    }
  } else {
    for (const side of [-1, 1]) {
      for (const col of [-1, 0, 1]) {
        const center = d / 2 + (kind === "ovalDining" ? 6 : 4);
        let x = col * w * 0.29,
          y = center,
          tilt = 0,
          plateX = col * w * 0.255,
          plateY = 31;
        if (kind === "ovalDining" && col) {
          y -= 12;
          tilt = 0.325 * col;
          plateY = 24;
        } else if (kind === "eggDining") {
          x = [-66, -6, 58][col + 1];
          y = [55, 57, 41][col + 1];
          tilt = [-0.18, 0.08, 0.47][col + 1];
          plateX = [-57, -7, 45][col + 1];
          plateY = [28, 29, 18][col + 1];
        } else if (kind === "softDining") {
          tilt = 0.07 * col;
        }
        seats.push({
          x,
          y: side * y,
          angle: (side > 0 ? Math.PI : 0) - side * tilt,
          plateX,
          plateY: side * plateY,
        });
      }
    }
  }
  return {
    rim: rim(kind),
    seats,
    w,
    d,
    outerW: four ? 166 : w,
    outerD:
      2 *
      Math.max(
        ...seats.map(
          (s) =>
            Math.abs(s.y) +
            Math.abs(Math.sin(s.angle)) * 22 +
            Math.abs(Math.cos(s.angle)) * 26,
        ),
      ),
  };
}
