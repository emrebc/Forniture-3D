import { useLayoutEffect, useRef } from "react";
import { Check, House } from "lucide-react";
import { ColorField } from "./PartEditor";
import { finishes, floorSpec, floorPattern } from "./floors";
import type { Room } from "./types";
import "./floorPanel.css";

type Selection = Pick<Room, "floor" | "finish">;
type Props = {
  uniform: boolean;
  room: Room;
  change: (patch: Selection, whole?: boolean) => void;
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

export function FloorPanel({ room, change, uniform }: Props) {
  const { floor, finish } = room;
  const spec = floorSpec(finish);
  const colorName =
    spec.palette.find(([, rgb]) => rgb === floor.toLowerCase())?.[0] ??
    "Özel renk";
  const tint = (rgb: string) => {
    if (floor !== rgb) change({ finish, floor: rgb });
  };
  return (
    <section className="floor-panel" aria-label="Zemin">
      <div className="row">
        <strong>Zemin kaplaması</strong>
        <button className="link" onClick={() => tint(spec.palette[0][1])}>
          Rengi sıfırla
        </button>
      </div>
      <div className="floor-choices" role="group" aria-label="Zemin kaplaması">
        {finishes.map((f) => (
          <button
            key={f.label}
            aria-pressed={f.finish === finish}
            title={f.description}
            onClick={() => {
              if (f.finish !== finish)
                change({ finish: f.finish, floor: f.palette[0][1] });
            }}
          >
            <Sample floor={f.palette[0][1]} finish={f.finish} />
            {f.label}
          </button>
        ))}
      </div>
      <div className="floor-preview">
        <Sample finish={finish} floor={floor} large />
      </div>
      <div className="row floor-caption">
        <strong>{colorName}</strong>
        <small>{spec.description}</small>
      </div>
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
            aria-pressed={rgb === floor.toLowerCase()}
            title={name}
            onClick={() => tint(rgb)}
          >
            {rgb === floor.toLowerCase() && <Check />}
          </button>
        ))}
      </div>
      <ColorField key={floor} value={floor} onChange={tint} />
      <button
        className="outline wide"
        disabled={uniform}
        onClick={() => change({ finish, floor }, true)}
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
    </section>
  );
}
