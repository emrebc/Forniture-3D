import type { Item, Part } from "./types";
import { isDining, diningParts } from "./dining";
import { modelParts } from "./modelParts";
import { extraParts } from "./models/extras";
export function partsFor(i: Item): Part[] {
  return isDining(i.kind) ? diningParts(i) : (extraParts(i) ?? modelParts(i));
}
