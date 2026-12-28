import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Check, Ruler, X } from "lucide-react";
import { createItem, fmt } from "./catalog";
import { Icon } from "./common";
import { distance, precision } from "./drawing";
import { area, bounds, footprint, continuousWalls } from "./geometry";
import type { Point, Room } from "./types";
import { wallFrame, wallPreview } from "./wallMath";
import type { WallMode } from "./wallMath";
import "./wall-detail.css";

const modes = {
  beam: {
    title: "Tavan kirişi",
    save: "Kirişi ekle",
    icon: "M3 20V4H25V20M3 10H25M8 4V10M20 4V10",
  },
  projection: {
    title: "Duvar çıkıntısı",
    save: "Çıkıntıyı ekle",
    icon: "M2 6H9V15H19V6H26M2 6V20M26 6V20",
  },
  recess: {
    title: "Duvar girintisi",
    save: "Girintiyi ekle",
    icon: "M2 12H9V3H19V12H26M2 12V20M26 12V20",
  },
};
const decimal = (raw: string) =>
  /^(?:\d+([.,]\d*)?|[.,]\d+)$/.test(raw.trim())
    ? Number(raw.trim().replace(",", "."))
    : NaN;
const cm = (n: number) => String(precision(n)).replace(".", ",");
const surface = (n: number) => fmt(n / 10000, 3) + " m²";

type PreviewProps = {
  room: Room;
  preview: ReturnType<typeof wallPreview>;
  index: number;
  choose: (index: number) => void;
  mode: WallMode;
};

function Plan({
  room,
  preview: { next, patch, error },
  index,
  choose,
  mode,
}: PreviewProps) {
  const ref = useRef<SVGSVGElement>(null);
  const hatch = useId();
  const [size, resize] = useState({ width: 430, height: 300 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const { width, height } = size;
  const box = bounds([...room.points, ...patch]);
  const scale = Math.max(
    0.001,
    Math.min((width - 84) / box.w, (height - 84) / box.d),
  );
  const screen = (p: Point) => ({
    x: width / 2 + (p.x - box.minX - box.w / 2) * scale,
    y: height / 2 + (p.y - box.minY - box.d / 2) * scale,
  });
  const polygon = (points: Point[]) =>
    points
      .map(screen)
      .map((p) => p.x + "," + p.y)
      .join(" ");
  const edges = room.points.map((_, i) => wallFrame(room.points, i));
  const selected = edges[index];
  const a = screen(selected.a),
    b = screen(selected.b);
  const ends = distance(a, b) > 27 ? [a, b] : [a];
  // Step badges away from adjoining short walls. The list remains available
  // when a very dense room cannot fit every number on the screen.
  const used = [...ends];
  const clearOfWalls = (p: Point) =>
    edges.every((edge) => {
      const start = screen(edge.a);
      const end = screen(edge.b);
      const dx = end.x - start.x,
        dy = end.y - start.y;
      const along =
        ((p.x - start.x) * dx + (p.y - start.y) * dy) / (dx * dx + dy * dy);
      const t = Math.max(0, Math.min(along, 1));
      return distance(p, { x: start.x + t * dx, y: start.y + t * dy }) > 15;
    });
  const labels = new Map<number, Point>();
  for (const i of [index, ...edges.keys()]) {
    if (labels.has(i)) continue;
    const edge = edges[i];
    const middle = screen(edge.at(edge.length / 2));
    const choices = [23, -24, 49, -50, 76, -77].flatMap((out) =>
      [0, 28, -28, 56, -56].map((side) => ({
        x: middle.x - edge.nx * out - edge.ny * side,
        y: middle.y - edge.ny * out + edge.nx * side,
      })),
    );
    const available = choices.filter(
      (p) =>
        p.x >= 15 &&
        p.x <= width - 15 &&
        p.y >= 15 &&
        p.y <= height - 15 &&
        used.every((v) => distance(p, v) >= 26),
    );
    const label = available.find(clearOfWalls) ?? available[0];
    if (label) {
      used.push(label);
      labels.set(i, label);
    }
  }
  const delta = area(next.points) - area(room.points);
  const beam = mode === "beam" && patch.length ? next.items.at(-1) : undefined;
  return (
    <div className="wd-preview">
      <svg
        ref={ref}
        className="wd-plan"
        aria-label="Numaralı duvarlar"
        role="group"
      >
        <defs>
          <pattern
            id={hatch}
            color={error ? "#b82920" : "var(--accent)"}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <rect width="6" height="6" fill="currentColor" opacity=".14" />
            <path
              d="M0 0V6"
              stroke="currentColor"
              strokeWidth="2.5"
              opacity=".55"
            />
          </pattern>
        </defs>
        <polygon
          points={polygon(next.points)}
          fill="white"
          stroke="#44474a"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {next.items
          .filter((item) => item !== beam)
          .map((item) => (
            <polygon
              key={item.id}
              points={polygon(footprint(item))}
              fill={item.color}
              fillOpacity={item.kind === "beam" ? 1 : 0.42}
              stroke="#9b9992"
              strokeDasharray={item.kind === "beam" ? "4 2" : undefined}
            >
              <title>{item.name}</title>
            </polygon>
          ))}
        {!!patch.length && (
          <polygon
            points={polygon(patch)}
            color={error ? "#b82920" : "var(--accent)"}
            stroke="currentColor"
            strokeWidth="2"
            fill={"url(#" + hatch + ")"}
          />
        )}
        {edges.map((edge, i) => {
          const start = screen(edge.a),
            end = screen(edge.b);
          const mid = screen(edge.at(edge.length / 2)),
            tag = labels.get(i);
          return (
            <g
              className="wd-line"
              key={i}
              onClick={() => choose(i)}
              aria-hidden="true"
            >
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke="transparent"
                strokeWidth="22"
              />
              <line
                className="wd-boundary"
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                strokeDasharray={
                  index === i && mode !== "beam" ? "4 4" : undefined
                }
                data-active={index === i}
              />
              {tag && (
                <line
                  x1={mid.x}
                  y1={mid.y}
                  x2={tag.x}
                  y2={tag.y}
                  stroke={index === i ? "var(--ring)" : "#85878d"}
                  pointerEvents="none"
                />
              )}
            </g>
          );
        })}
        {edges.map((edge, i) => {
          const tag = labels.get(i);
          if (!tag) return null;
          const caption = i + 1 + ". duvar · " + fmt(edge.length, 3) + " cm";
          return (
            <g
              key={i}
              className="wd-edge"
              role="button"
              aria-label={caption}
              aria-pressed={index === i}
              tabIndex={0}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  choose(i);
                }
              }}
            >
              <title>{caption}</title>
              <circle cx={tag.x} cy={tag.y} r="17" fill="transparent" />
              <circle className="wd-number" cx={tag.x} cy={tag.y} r="12" />
              <text x={tag.x} y={tag.y + 4}>
                {i + 1}
              </text>
            </g>
          );
        })}
        {ends.map((p, i) => (
          <g key={i} pointerEvents="none">
            <circle
              cx={p.x}
              cy={p.y}
              r="10"
              fill="white"
              stroke="var(--ring)"
              strokeWidth="1.5"
            />
            <text x={p.x} y={p.y + 4} fill="var(--ring)">
              {i ? "B" : "A"}
            </text>
          </g>
        ))}
      </svg>
      <div className="wd-summary" aria-live="polite">
        {mode === "beam" && (
          <Section
            height={room.height}
            drop={beam?.h ?? 0}
            depth={beam?.d ?? 0}
          />
        )}
        <span>
          {mode === "beam" ? "Kiriş altı" : "Alan farkı"}
          <strong>
            {mode === "beam"
              ? beam
                ? fmt(beam.base, 3) + " cm"
                : "—"
              : !patch.length || error
                ? "—"
                : (delta > 0 ? "+" : "") + surface(delta)}
          </strong>
        </span>
        <span>
          Zemin alanı
          <strong>
            {mode !== "beam" && error ? "—" : surface(area(next.points))}
          </strong>
        </span>
      </div>
    </div>
  );
}

function Section({
  height,
  drop,
  depth,
}: {
  height: number;
  drop: number;
  depth: number;
}) {
  const h = (62 * drop) / height,
    w = Math.min(42, (62 * depth) / height);
  return (
    <svg
      className="wd-section"
      viewBox="0 0 80 76"
      role="img"
      aria-label="Kiriş kesiti"
    >
      <path d="M77 7H7V69H77" fill="none" stroke="#595c60" strokeWidth="3" />
      <rect
        x="7"
        y="7"
        width={w}
        height={h}
        fill="var(--warm)"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      <path
        d={`M${7 + w} ${h + 7}H66M56 69H66`}
        stroke="#8c8e92"
        strokeDasharray="3 2"
      />
      <path
        d={`M61 ${h + 7}V69M57 ${h + 11}l8 -8M57 73l8 -8`}
        stroke="var(--ring)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

type Props = {
  room: Room;
  rooms: Room[];
  onSave: (room: Room, az: number) => string | null;
  onClose: () => void;
};

export default function WallDetail({
  room: source,
  rooms,
  onSave,
  onClose,
}: Props) {
  const room = { ...source, points: continuousWalls(source.points) };
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const [beam] = useState(() => createItem("beam", 0, 0, { color: room.wall }));
  const lengths = room.points.map((p, i) =>
    precision(distance(p, room.points[(i + 1) % room.points.length])),
  );
  const [index, setIndex] = useState(() =>
    lengths.indexOf(Math.max(...lengths)),
  );
  const length = lengths[index];
  const [mode, setMode] = useState<WallMode>("beam");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [values, setValues] = useState({
    offset: "0",
    width: cm(Math.min(160, length)),
    depth: cm(beam.d),
    drop: cm(Math.min(beam.h, room.height / 2)),
  });
  const offset = decimal(values.offset),
    width = decimal(values.width);
  const depth = decimal(values.depth),
    drop = decimal(values.drop);
  const preview = wallPreview(
    room,
    rooms,
    { mode, index, offset, width, depth, drop },
    beam,
  );
  const error = saveError || preview.error;
  const moved = preview.next.items.filter(
    (item, i) => room.items[i] && distance(item, room.items[i]) > 1e-6,
  );
  function change(fields: Partial<typeof values>) {
    setValues({ ...values, ...fields });
    setSaveError(null);
  }
  function choose(i: number) {
    if (i === index) return;
    const full = offset === 0 && width === length;
    const span =
      full || !Number.isFinite(width)
        ? lengths[i]
        : Math.min(width, lengths[i]);
    change({
      width: cm(span),
      offset: cm(Math.min(offset || 0, lengths[i] - span)),
    });
    setIndex(i);
  }
  function field(key: keyof typeof values, label: string) {
    const n = decimal(values[key]);
    const invalid =
      !Number.isFinite(n) ||
      n < (key === "offset" ? 0 : 0.1) ||
      (key === "drop" && n >= room.height) ||
      ((key === "offset" || key === "width") &&
        precision(offset + width) > length);
    return (
      <label className="field">
        {label}
        <span className={"inputrow" + (invalid ? " invalid" : "")}>
          <input
            inputMode="decimal"
            aria-label={label}
            aria-invalid={invalid}
            value={values[key]}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => change({ [key]: e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              const step =
                (e.shiftKey ? 10 : 1) * (e.key === "ArrowUp" ? 1 : -1);
              change({
                [key]: cm(
                  Math.max(key === "offset" ? 0 : 0.1, (n || 0) + step),
                ),
              });
            }}
          />
          cm
        </span>
      </label>
    );
  }
  const free = precision(length - width);
  return (
    <dialog
      className="modal wd-dialog"
      ref={dialog}
      onCancel={onClose}
      aria-label="Kiriş ve duvar detayı"
      onMouseDown={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (preview.error) return;
          const { nx, ny } = wallFrame(room.points, index);
          const problem = onSave(
            preview.next,
            (Math.atan2(nx, ny) * 180) / Math.PI + 25,
          );
          if (problem) setSaveError(problem);
          else onClose();
        }}
      >
        <div className="wd-header">
          <Ruler />
          <h2 autoFocus tabIndex={-1}>
            Kiriş ve duvar detayı
          </h2>
          <span>{room.name}</span>
          <Icon label="Kapat" icon={X} action={onClose} />
        </div>
        <div className="wd-body">
          <div className="wd-controls">
            <div className="wd-modes" role="group" aria-label="Detay türü">
              {(Object.keys(modes) as WallMode[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={mode === k}
                  onClick={() => {
                    setMode(k);
                    setSaveError(null);
                  }}
                >
                  <svg viewBox="0 0 28 24" aria-hidden>
                    <path d={modes[k].icon} />
                  </svg>
                  <span>{modes[k].title}</span>
                </button>
              ))}
            </div>
            <label className="field">
              Seçili duvar
              <select
                className="plain"
                aria-label="Seçili duvar"
                value={index}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {lengths.map((n, i) => (
                  <option key={i} value={i}>
                    {i + 1}. duvar · {fmt(n, 3)} cm
                  </option>
                ))}
              </select>
            </label>
            <div className="fields">
              {field("offset", "A’dan uzaklık")}
              {field("width", "Uzunluk")}
              {field("depth", "Derinlik")}
              {mode === "beam" ? (
                field("drop", "Tavandan sarkma")
              ) : (
                <div className="field">
                  Yükseklik
                  <span className="inputrow wd-fixed">
                    {fmt(room.height)} cm
                  </span>
                </div>
              )}
            </div>
            <div className="wd-align" role="group" aria-label="Hizalama">
              {["A köşesi", "Ortala", "B köşesi", "Tüm duvar"].map(
                (label, i) => (
                  <button
                    type="button"
                    key={label}
                    disabled={i < 3 && !(free >= 0)}
                    onClick={() =>
                      change(
                        i === 3
                          ? { width: cm(length), offset: "0" }
                          : { offset: cm((free * i) / 2) },
                      )
                    }
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
            <p>
              {mode === "beam"
                ? "Kiriş tavandan aşağı sarkar. Altına sığan eşyalar yerinde kalır."
                : mode === "projection"
                  ? "Duvar zeminden tavana kadar odanın içine doğru uzanır."
                  : "Duvar zeminden tavana kadar dışarı taşar ve odaya alan kazandırır."}
            </p>
          </div>
          <Plan
            room={room}
            preview={preview}
            index={index}
            choose={choose}
            mode={mode}
          />
        </div>
        <div className="wd-footer">
          <p role="status" className={error ? "danger" : ""}>
            {error ? (
              <>
                <AlertCircle />
                {error}
              </>
            ) : moved.length ? (
              moved.length + " duvar öğesi yeniden hizalanacak."
            ) : (
              "Tavan yüksekliği · " + fmt(room.height, 3) + " cm"
            )}
          </p>
          <button className="outline" type="button" onClick={onClose}>
            Vazgeç
          </button>
          <button className="primary" type="submit" disabled={!!preview.error}>
            <Check />
            {modes[mode].save}
          </button>
        </div>
      </form>
    </dialog>
  );
}
