import { catalog, hasCounter } from "./catalog";
import type { Item, Kind, Part } from "./types";
import { isDining, diningParts } from "./dining";
import { hasPairedPillows, modelParts } from "./modelParts";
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
  lamp: "Şapka",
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
  const parts = partsFor(i);
  if (i.kind === "arcLamp") {
    const [shade, base] = parts;
    return [shade, main, base];
  }
  return [main, ...parts];
}

function linkedOverrides(kind: Kind, key: string): string[] {
  if (key === "main" && hasCounter(kind)) return ["doors", "base"];
  if (key === "main" && kind === "lamp") return ["trim"];
  if (key === "pillow1" && hasPairedPillows(kind)) return ["pillow3"];
  return [];
}

// Collapse old individual overrides only when their shared finish is edited.
// Reset and recolor both go through this path so undo restores the whole group.
export function finishChange(
  i: Item,
  part: Part,
  color?: string,
): Partial<Item> | undefined {
  const { key } = part;
  const overrides = { ...i.parts };
  const linked = linkedOverrides(i.kind, key);
  const merge = linked.some((k) => overrides[k] !== undefined);
  if (color === part.color && !merge) return;
  for (const k of linked) delete overrides[k];
  if (key === "main") {
    color ??= catalog.find((e) => e.kind === i.kind)!.color;
    return merge ? { color, parts: overrides } : { color };
  }
  if (key === "counter") return { counter: color ?? "#f4eee3" };
  if (color === undefined) delete overrides[key];
  else overrides[key] = color;
  return { parts: overrides };
}
