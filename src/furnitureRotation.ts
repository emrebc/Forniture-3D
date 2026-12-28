import type { Point } from "./types";

// Both vectors are relative to the object's centre on the plane of its
// upper face. The angle at pointer-down can be anywhere around the grip.
export function rotatedAngle(angle: number, from: Point, to: Point) {
  const cross = from.x * to.y - from.y * to.x;
  const dot = from.x * to.x + from.y * to.y;
  return angle + (Math.atan2(cross, dot) * 180) / Math.PI;
}

export function alignRotation(angle: number, magnet: boolean, shift: boolean) {
  const step = shift ? 15 : 45;
  const nearest = Math.round(angle / step) * step;
  const value =
    shift || (magnet && Math.abs(angle - nearest) <= 3) ? nearest : angle;
  // Round in tenths before wrapping to avoid 360° and negative zero.
  return (((Math.round(value * 10) % 3600) + 3600) % 3600) / 10;
}

// The same curved arrow marks the target on approach and becomes the
// pointer when the mouse crosses the outside edge of the resize square.
const path = "M6 20Q16 7 26 20M6 14V20H12M20 20H26V14";
const arrows = Array.from({ length: 16 }, (_, k) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <g transform="rotate(${k * 22.5} 16 16)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${path}" stroke="white" stroke-width="5"/>
      <path d="${path}" stroke="#202428" stroke-width="2.3"/>
    </g>
  </svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
});
export function turnArrow(direction: Point) {
  const theta = Math.atan2(direction.y, direction.x);
  return arrows[(Math.round((theta * 8) / Math.PI) + 20) % 16];
}
export function turnCursor(arrow: string) {
  return arrow + " 16 16, grab";
}
