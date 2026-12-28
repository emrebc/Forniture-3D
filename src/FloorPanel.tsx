import { useLayoutEffect, useRef } from "react";
import { Check, House, LayoutGrid, ChevronDown } from "lucide-react";
import { Colors } from "./common";
import { applySurfaces, surfaceSelection, type SurfacePatch } from "./surfaces";
import { ColorField } from "./PartEditor";
import { finishes, floorSpec, floorPattern } from "./floors";
import type { Room } from "./types";
import "./floorPanel.css";

type Selection = Pick<Room, "floor" | "finish">;
type Props = {
  rooms: Room[];
  room?: Room;
  choose: (room?: Room) => void;
  update: (rooms: Room[]) => void;
};

function Sample({
  finish,
  floor,
  large = false,
}: Selection & { large?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    const pattern = floorPattern(
      finish,
      (c.width * floorSpec(finish).side) / (large ? 240 : 152),
    );
    const crop = ((large ? 240 : 152) / floorSpec(finish).side) * pattern.width;
    const h = (crop * c.height) / c.width;
    g.fillStyle = floor;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "multiply";
    g.imageSmoothingQuality = "high";
    g.drawImage(
      pattern,
      (pattern.width - crop) / 2,
      (pattern.height - h) / 2,
      crop,
      h,
      0,
      0,
      c.width,
      c.height,
    );
    g.globalCompositeOperation = "source-over";
  }, [finish, floor, large]);
  return (
    <canvas
      ref={canvas}
      width={large ? 624 : 144}
      height={large ? 192 : 124}
      aria-hidden="true"
    />
  );
}

export function FloorPanel({ rooms, room, choose, update }: Props) {
  const scope = room ? [room] : rooms;
  const {
    floor,
    finish,
    wall,
    mixedFinish,
    samples,
    colorCount,
    materialCount,
  } = surfaceSelection(scope);
  const spec = floorSpec(finish);
  const uniform = rooms.every(
    (r) => r.finish === finish && r.floor.toLowerCase() === floor,
  );
  const colorName =
    spec.palette.find(([, rgb]) => rgb === floor)?.[0] ?? "Özel renk";
  const change = (patch: SurfacePatch, whole = false) => {
    const next = applySurfaces(rooms, whole ? undefined : room?.id, patch);
    if (next !== rooms) update(next);
  };
  const tint = (rgb: string) => change({ floor: rgb });
  return (
    <>
      {rooms.length > 1 ? (
        <div className="surface-scope">
          <label>
            {room ? <LayoutGrid /> : <House />}
            <select
              aria-label="Yüzeylerin uygulanacağı alan"
              value={room?.id ?? ""}
              onChange={(e) =>
                choose(rooms.find((r) => r.id === e.target.value))
              }
            >
              <option value="">Tüm ev · {rooms.length} bölüm</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          {!room && <p>Değişiklikler tüm odalara uygulanır.</p>}
        </div>
      ) : (
        <h3>{rooms[0].name}</h3>
      )}
      <Colors
        label="Duvar rengi"
        value={wall}
        change={(wall) => change({ wall })}
        colors={[
          "#f2ece1",
          "#eee9df",
          "#ded7cb",
          "#d6ddcb",
          "#d2dce2",
          "#b9b0ab",
          "#636b62",
        ]}
      />
      <section className="floor-panel" aria-label="Zemin">
        <div className="row">
          <strong>Zemin kaplaması</strong>
          {!mixedFinish && (
            <button className="link" onClick={() => tint(spec.palette[0][1])}>
              Rengi sıfırla
            </button>
          )}
        </div>
        <div
          className="floor-choices"
          role="group"
          aria-label="Zemin kaplaması"
        >
          {finishes.map((f) => (
            <button
              key={f.label}
              aria-pressed={!mixedFinish && f.finish === finish}
              title={f.description}
              onClick={() => {
                if (mixedFinish || f.finish !== finish)
                  change({ finish: f.finish, floor: f.palette[0][1] });
              }}
            >
              <Sample floor={f.palette[0][1]} finish={f.finish} />
              {f.label}
            </button>
          ))}
        </div>
        <div className="floor-preview">
          {samples.map((s) => (
            <Sample key={s.id} finish={s.finish} floor={s.floor} large />
          ))}
        </div>
        <div className="row floor-caption">
          {samples.length > 1 ? (
            <>
              <strong>
                {mixedFinish ? "Farklı kaplamalar" : "Farklı renkler"}
              </strong>
              <small>
                {materialCount} kaplama · {colorCount} renk
              </small>
            </>
          ) : (
            <>
              <strong>{colorName}</strong>
              <small>{spec.description}</small>
            </>
          )}
        </div>
        {!mixedFinish && (
          <div
            className="floor-tones"
            role="group"
            aria-label={spec.label + " rengi"}
          >
            {spec.palette.map(([name, rgb]) => (
              <button
                key={rgb}
                style={{ backgroundColor: rgb }}
                aria-label={name}
                aria-pressed={rgb === floor}
                title={name}
                onClick={() => tint(rgb)}
              >
                {rgb === floor && <Check />}
              </button>
            ))}
          </div>
        )}
        {mixedFinish && <strong>Zemin rengi</strong>}
        <ColorField key={floor} value={floor} onChange={tint} />
        {room && rooms.length > 1 && (
          <button
            className="outline wide"
            disabled={uniform}
            onClick={() =>
              change({ finish: room.finish, floor: room.floor }, true)
            }
          >
            {uniform ? (
              <>
                <Check />
                Tüm odalarda aynı zemin
              </>
            ) : (
              <>
                <House />
                Zemini tüm eve uygula
              </>
            )}
          </button>
        )}
      </section>
      <button
        className="outline wide"
        onClick={() =>
          change({ wall: "#f2ece1", floor: "#deb991", finish: undefined })
        }
      >
        {room || rooms.length === 1
          ? "Odanın yüzeylerini sıfırla"
          : "Tüm evin yüzeylerini sıfırla"}
      </button>
    </>
  );
}
