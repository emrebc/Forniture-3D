import type { Item } from "./types";
export function decorScale(i: Item) {
  return Math.min(1, i.w / (i.kind === "coffee" ? 100 : 45), i.d / 45);
}
// The optional vase and books move together with the table. Reserve their
// vertical clearance across the whole tabletop, including rotated desks.
export function overallHeight(i: Item) {
  return (
    i.h +
    (i.decor && ["coffee", "side", "nightstand"].includes(i.kind)
      ? 40 * decorScale(i)
      : 0)
  );
}
