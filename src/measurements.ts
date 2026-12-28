import { fmt } from "./catalog";
import { diningFit } from "./diningFit";
import type { Item, Kind } from "./types";

type Size = Pick<Item, "kind" | "color" | "w" | "d" | "h">;
export function ellipseKind(kind: Kind) {
  return (
    kind === "roundRug" ||
    kind === "roundCoffee" ||
    kind === "roundTable" ||
    kind === "lamp" ||
    kind === "plant" ||
    kind === "pouf"
  );
}
export const circularProfile = (kind: Kind) =>
  ellipseKind(kind) || kind === "roundDining";
// Legacy files may contain elliptical edits. Never overwrite the second axis
// just by opening the inspector or changing an unrelated property.
export const isCircular = (i: Pick<Item, "kind" | "w" | "d">) =>
  circularProfile(i.kind) && Math.abs(i.w - i.d) < 1e-6;

export function dimensions(i: Size, tableOnly = false) {
  const fit = tableOnly ? diningFit(i) : undefined;
  const ratio = fit
    ? {
        w: fit.topW / fit.width,
        d: fit.topD / fit.depth,
        h: fit.topH / fit.height,
      }
    : { w: 1, d: 1, h: 1 };
  return {
    w: i.w * ratio.w,
    d: i.d * ratio.d,
    h: i.h * ratio.h,
    resize(axis: "w" | "d" | "h", cm: number) {
      const value = cm / ratio[axis];
      if (
        axis !== "h" &&
        (isCircular(i) ||
          (i.kind === "squareDining" && Math.abs(i.w - i.d) < 1e-6))
      )
        return { w: value, d: value };
      return { [axis]: value };
    },
  };
}
export function sizeLabel(i: Size, showHeight = false, radius = false) {
  if (!isCircular(i))
    return (
      fmt(i.w) + " × " + fmt(i.d) + (showHeight ? " × " + fmt(i.h) : "") + " cm"
    );
  const tab = i.kind === "roundDining";
  const size = dimensions(i, tab);
  const diam = radius ? "R " + fmt(size.w / 2) : "Ø " + fmt(size.w);
  if (tab && showHeight) return diam + " · Takım " + fmt(i.w) + " cm";
  return diam + (showHeight ? " × " + fmt(i.h) : "") + " cm";
}
