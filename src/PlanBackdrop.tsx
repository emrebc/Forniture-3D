import { area, bounds, footprint } from "./geometry";
import { fmt } from "./catalog";
import type { Room, Point } from "./types";
import { relativePoint, labelPoint } from "./planSketch";

export default function PlanBackdrop({
  room,
  neighbors,
  outlines,
  screen,
  choose,
  active,
}: {
  room: Room;
  neighbors: Room[];
  outlines: Point[][];
  screen: (p: Point) => Point;
  choose?: (id: string) => void;
  active: boolean;
}) {
  const lines = (pts: Point[]) => pts.map((p) => p.x + "," + p.y).join(" ");
  return (
    <g className="re-neighbors">
      {neighbors.map((r, i) => {
        const polygon = outlines[i].map(screen);
        const at = (p: Point) => screen(relativePoint(p, r, room));
        const frame = bounds(polygon);
        const { x, y, width } = labelPoint(polygon);
        const showArea = frame.d >= 85 && width >= 72;
        const n = Math.floor((width - 24) / 7.3);
        const title =
          r.name.length <= n
            ? r.name
            : r.name.slice(0, Math.max(n - 1, 1)) + "…";
        return (
          <g key={r.id} data-room={r.id}>
            <polygon
              className="re-neighbor-shape"
              points={lines(polygon)}
              fill="#eaeae5"
              stroke="#92948e"
              strokeWidth={4}
              strokeLinejoin="round"
            />
            {r.items
              .filter((item) => item.kind !== "door" && item.kind !== "balcony")
              .map((item) => (
                <polygon
                  key={item.id}
                  points={lines(footprint(item).map(at))}
                  fill={item.color}
                  fillOpacity=".20"
                  stroke="#b2b3ac"
                  strokeWidth=".75"
                />
              ))}
            {n >= 3 && frame.d >= 36 && (
              <g
                className="re-neighbor-label"
                transform={`translate(${x} ${y})`}
                onPointerDown={choose ? (e) => e.stopPropagation() : undefined}
                onClick={choose ? () => choose(r.id) : undefined}
                pointerEvents={choose ? "all" : "none"}
                style={{ cursor: choose ? "pointer" : undefined }}
              >
                <title>
                  {r.name} · {fmt(area(r.points) / 1e4)} m²
                </title>
                <rect
                  x={
                    -Math.min(
                      width - 8,
                      Math.max(92, title.length * 8.5 + 18),
                    ) / 2
                  }
                  y={showArea ? -22 : -13}
                  fill="#fdfdfa"
                  width={Math.min(
                    width - 8,
                    Math.max(92, title.length * 8.5 + 18),
                  )}
                  height={showArea ? 44 : 26}
                  rx="8"
                  opacity=".94"
                />
                <text fill="#50544e" y={showArea ? -2 : 4}>
                  {title}
                </text>
                {showArea && (
                  <text className="re-neighbor-area" y={13} fill="#70766e">
                    {fmt(area(r.points) / 1e4)} m²
                  </text>
                )}
              </g>
            )}
            {active &&
              polygon.map((p, j) => (
                <circle
                  key={j}
                  cx={p.x}
                  cy={p.y}
                  r={4.25}
                  fill="white"
                  stroke="#787d76"
                  strokeWidth={1.6}
                />
              ))}
          </g>
        );
      })}
    </g>
  );
}
