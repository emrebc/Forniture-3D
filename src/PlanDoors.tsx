import { ChevronDown, Trash2 } from "lucide-react";
import { fmt } from "./catalog";
import { distance } from "./drawing";
import { cm, doorMeasurements, changeDoorKind } from "./planDoorsMath";
import type { PointerEvent } from "react";
import type { DoorState } from "./planDoorsMath";
import type { Item, Point, Room } from "./types";
import "./plan-doors.css";

export type { DoorState } from "./planDoorsMath";
export { startDoor, aimDoor, doorPreview } from "./planDoorsMath";

export function DoorFields({
  room,
  state,
  change,
  remove,
}: {
  room: Room;
  state: DoorState;
  change: (s: DoorState) => void;
  remove?: () => void;
}) {
  const values = doorMeasurements(room, state);
  const editing = room.items.some((i) => i.id === state.item.id);
  const lengths = room.points.map((a, i, points) =>
    distance(a, points[(i + 1) % points.length]),
  );
  function field(key: "offset" | "width" | "height", label: string) {
    const invalid = values.invalid[key];
    return (
      <label className="re-field">
        <span>{label}</span>
        <span className="re-input" data-invalid={invalid}>
          <input
            aria-label={label}
            aria-invalid={invalid}
            inputMode="decimal"
            value={state[key]}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => change({ ...state, [key]: e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              const n = Number.isFinite(values[key]) ? values[key] : 0;
              const step =
                (e.shiftKey ? 10 : 1) * (e.key === "ArrowUp" ? 1 : -1);
              change({
                ...state,
                [key]: cm(Math.max(key === "offset" ? 0 : 0.1, n + step)),
              });
            }}
          />
          <span>cm</span>
        </span>
      </label>
    );
  }
  return (
    <div className="re-stack re-door-fields">
      <div className="re-door-title">
        <h3>
          {editing ? "Kapıyı düzenle" : "Kapı ekle"}{" "}
          <span title={room.name}>· {room.name}</span>
        </h3>
        {editing && remove && (
          <button type="button" className="re-remove-door" onClick={remove}>
            <Trash2 size={15} /> Kapıyı sil
          </button>
        )}
      </div>
      <label className="re-field">
        <span>Kapı tipi</span>
        <span className="re-input">
          <select
            aria-label="Kapı tipi"
            value={state.item.kind}
            onChange={(e) =>
              change(
                changeDoorKind(
                  room,
                  state,
                  e.target.value === "balcony" ? "balcony" : "door",
                ),
              )
            }
          >
            <option value="door">İç kapı</option>
            <option value="balcony">Balkon kapısı · sürgülü</option>
          </select>
          <ChevronDown size={15} />
        </span>
      </label>
      <label className="re-field">
        <span>Seçili duvar</span>
        <span className="re-input">
          <select
            value={state.index}
            aria-label="Seçili duvar"
            onChange={(e) => {
              const index = Number(e.target.value);
              const width = values.width > 0 ? values.width : state.item.w;
              change({
                ...state,
                index,
                offset: cm(Math.max(0, (lengths[index] - width) / 2)),
              });
            }}
          >
            {lengths.map((n, i) => (
              <option key={i} value={i}>
                {i + 1}. duvar · {fmt(n, 3)} cm
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </span>
      </label>
      {field("offset", "A noktasından uzaklık")}
      <div className="re-pair">
        {field("width", "Genişlik")}
        {field("height", "Yükseklik")}
      </div>
      <div className="re-door-align" role="group" aria-label="Kapıyı hizala">
        {["A köşesi", "Ortala", "B köşesi"].map((text, i) => (
          <button
            key={text}
            className="re-action"
            type="button"
            disabled={!(values.free >= 0)}
            onClick={() =>
              change({ ...state, offset: cm((values.free * i) / 2) })
            }
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DoorSymbol({
  item,
  screen,
  scale,
  status,
  select,
}: {
  item: Item;
  screen: (p: Point) => Point;
  scale: number;
  status: "stored" | "valid" | "invalid" | "neighbor";
  select?: (e?: PointerEvent<SVGGElement>) => void;
}) {
  const p = screen(item);
  const w = item.w * scale,
    d = item.d * scale;
  const active = status === "valid" || status === "invalid";
  const interaction = select
    ? {
        role: "button",
        tabIndex: 0,
        "aria-label": item.name + " düzenle",
        onPointerDown: (e: PointerEvent<SVGGElement>) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.preventDefault();
          select(e);
        },
        onKeyDown: (e: import("react").KeyboardEvent<SVGGElement>) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            select();
          }
        },
      }
    : {};
  const hitArea = select && (
    <rect
      className="re-door-target"
      x={-w / 2}
      y={-Math.max(d + 12, 26) / 2}
      width={w}
      height={Math.max(d + 12, 26)}
      fill="transparent"
      stroke="none"
    />
  );
  if (item.kind === "balcony")
    return (
      <g
        className="re-door"
        data-status={status}
        pointerEvents={select ? "visiblePainted" : "none"}
        {...interaction}
        transform={`translate(${p.x} ${p.y}) rotate(${item.angle})`}
        stroke="currentColor"
        fill="none"
      >
        <title>
          {item.name} · {fmt(item.w, 3)} × {fmt(item.h, 3)} cm
        </title>
        <rect x={-w / 2} y={-d / 2 - 2} width={w} height={d + 4} fill="white" />
        <rect
          x={-w / 2}
          y={-d / 2}
          width={w * 0.52}
          height={d / 2}
          fill="#c2e1e3"
        />
        <rect
          x={-w * 0.02}
          y={0}
          width={w * 0.52}
          height={d / 2}
          fill="#c2e1e3"
        />
        <path d={`M${-w * 0.36} ${d / 2 + 10}h${w * 0.28}l-5 -4m5 4l-5 4`} />
        {hitArea}
      </g>
    );
  // Draw relative to the inside hinge, matching the sweep in geometry.doorWarning.
  return (
    <g
      className="re-door"
      data-status={status}
      pointerEvents={select ? "visiblePainted" : "none"}
      {...interaction}
      transform={`translate(${p.x} ${p.y}) rotate(${item.angle}) translate(${-w / 2} ${d / 2})`}
      stroke="currentColor"
      fill="none"
      strokeLinecap="round"
    >
      <title>
        {item.name} · {fmt(item.w, 3)} × {fmt(item.h, 3)} cm
      </title>
      <rect y={-d - 3} width={w} height={d + 6} stroke="none" fill="white" />
      <rect
        y={-d}
        width={w}
        height={d}
        stroke="none"
        fill="currentColor"
        fillOpacity={active ? 0.25 : 0.12}
      />
      <path
        d={`M0 0H${w} A${w} ${w} 0 0 1 0 ${w} Z`}
        fill="currentColor"
        fillOpacity={active ? 0.11 : 0.04}
        stroke="none"
      />
      <path
        d={`M${w} 0 A${w} ${w} 0 0 1 0 ${w}`}
        strokeWidth={active ? 1.75 : 1.35}
      />
      <path
        d={`M0 ${-d - 2} V${w} M${w} ${-d - 2} V0`}
        strokeWidth={active ? 3 : 2.5}
      />
      {select && <g transform={`translate(${w / 2} ${-d / 2})`}>{hitArea}</g>}
      {active && w > 14 && (
        <circle
          cx={w / 2}
          cy={-d / 2}
          r={5}
          stroke="white"
          strokeWidth={1.75}
          fill="currentColor"
        />
      )}
    </g>
  );
}
