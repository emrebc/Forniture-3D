import { hasCounter } from "./catalog";
import type { Item, Kind, Part } from "./types";
import { isDining, diningParts } from "./dining";
import { modelParts } from "./modelParts";
import { extraParts } from "./models/extras";

// Renderers still resolve all finishes, including incidental props customized
// in older projects. Only furniture finishes belong in the inspector.
export function renderParts(i: Item): Part[] {
  return isDining(i.kind) ? diningParts(i) : (extraParts(i) ?? modelParts(i));
}

const furnitureFinishes = new Set([
  "legs",
  "seat",
  "back",
  "arms",
  "chairFrame",
  "doors",
  "drawers",
  "handles",
  "top",
  "base",
  "shelf",
  "slats",
  "throw",
  "quilt",
  "duvet",
  "pillow",
  "rightPillow",
  "edge",
  "border",
  "pattern",
  "shade",
  "second",
  "ladder",
  "upper",
]);

// Keys such as "frame" and "stem" describe different surfaces by model.
const specificFinishes: Partial<Record<Kind, string[]>> = {
  armchair: ["frame"],
  officeChair: ["frame"],
  bench: ["frame"],
  bed: ["head"],
  recliner: ["head", "foot"],
  vanity: ["frame"],
  fridge: ["freezer"],
  door: ["frame", "panel"],
  curtain: ["right", "rail"],
  window: ["right", "frame", "rail"],
  art: ["frame"],
  plant: ["leaves"],
  ficus: ["pot"],
  lamp: ["stem"],
  wallShelf: ["metal"],
};

export function partsFor(i: Item): Part[] {
  if (hasCounter(i.kind)) return [];
  const specific = specificFinishes[i.kind];
  return renderParts(i).filter(
    ({ key }) =>
      furnitureFinishes.has(key) ||
      specific?.includes(key) ||
      /^(pillow|cushion)\d+$/.test(key),
  );
}

const primaryLabels: Partial<Record<Kind, string>> = {
  desk: "Masa tablası",
  workstation: "Masa tablası",
  coffee: "Sehpa tablası",
  roundCoffee: "Sehpa tablası",
  side: "Sehpa tablası",
  nesting: "Yüksek sehpa",
  plant: "Saksı",
  ficus: "Yapraklar",
  lamp: "Başlık",
  arcLamp: "Gövde",
  curtain: "Sol kanat",
  window: "Sol kanat",
  balcony: "Doğrama",
  floorMirror: "Çerçeve",
};

export function primaryLabel(kind: Kind): string {
  if (hasCounter(kind)) return "Dolaplar";
  return isDining(kind) ? "Masa tablası" : (primaryLabels[kind] ?? "Ana renk");
}

export function editableFinishes(i: Item): Part[] {
  const main = { key: "main", label: primaryLabel(i.kind), color: i.color };
  if (hasCounter(i.kind)) {
    return [
      { key: "counter", label: "Tezgâh üstü", color: i.counter },
      { ...main, color: i.parts?.doors ?? i.color },
    ];
  }
  return [main, ...partsFor(i)];
}

// Keep legacy customizations intact until the cabinet finish itself is edited.
// Fronts and plinths then inherit the new body color in one undoable change.
export function primaryFinishChange(i: Item, color: string): Partial<Item> {
  if (!hasCounter(i.kind) || (!i.parts?.doors && !i.parts?.base))
    return { color };
  const parts = { ...i.parts };
  delete parts.doors;
  delete parts.base;
  return { color, parts };
}
