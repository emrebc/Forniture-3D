import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PointerEvent as PEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  CircleAlert,
  CornerDownLeft,
  DoorOpen,
  LayoutGrid,
  Grid2X2,
  Maximize,
  Minus,
  PencilRuler,
  Plus,
  Redo2,
  Ruler,
  Scan,
  SquareDashed,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  area,
  bounds,
  footprint,
  isWall,
  placementError,
  polygonError,
  refitItem,
  continuousWalls,
  roomError,
  isDoor,
  openPathCrosses,
  doorWarning,
  doorConflict,
  polygonsTouch,
} from "./geometry";
import { Dialog } from "./common";
import { projectLimits } from "./validation";
import type { Point, Room, Item } from "./types";
import {
  closeCorners,
  eraseSegment,
  joinPath,
  distance,
  indent,
  moveVertex,
  moveWall,
  orientation,
  precision,
  preset,
  presetType,
  setLength,
  stretch,
} from "./drawing";
import type { Frame, Notch } from "./drawing";
import { logo } from "./assets";
import PlanBackdrop from "./PlanBackdrop";
import {
  localize,
  nextRoom,
  relativePoint,
  snapToPlan,
  startPlan,
  type Sketch,
} from "./planSketch";
import {
  DoorFields,
  DoorSymbol,
  aimDoor,
  doorPreview,
  startDoor,
  type DoorState,
} from "./PlanDoors";
import "./room-editor.css";

type EditorProps = {
  room: Room;
  neighbors?: Room[];
  setup?: {
    name: string;
    rename: (name: string) => void;
  };
  onClose: () => void;
  onSave: (rooms: Room[], selected: Room) => string | null;
};

type Target = { kind: "vertex" | "wall"; i: number };
type Unit = "m" | "cm";
const number = (v: number, u: Unit = "cm") =>
  String(precision(v / (u === "m" ? 100 : 1))).replace(".", ",");
const preciseValue = (v: number, u: Unit) =>
  String(Math.round(v * 1000) / (u === "m" ? 100000 : 1000)).replace(".", ",");
const tooMany =
  "Bir odada en fazla " + projectLimits.points + " köşe olabilir.";
const outside = (p: Point) =>
  Math.max(Math.abs(p.x), Math.abs(p.y)) > projectLimits.coordinate;
const limits = (list: Point[]) =>
  list.length > projectLimits.points
    ? tooMany
    : list.some(outside)
      ? "Oda konumu çizim sınırlarının dışında."
      : null;
const dirs = [
  { label: "Sola", icon: ArrowLeft, x: -1, y: 0 },
  { label: "Yukarı", icon: ArrowUp, x: 0, y: -1 },
  { label: "Aşağı", icon: ArrowDown, x: 0, y: 1 },
  { label: "Sağa", icon: ArrowRight, x: 1, y: 0 },
];
const defaultFrame = { minX: 0, minY: 0, w: 500, d: 400 };
const fmtArea = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

type MeasureProps = {
  label: string;
  unit: Unit;
  value: number;
  min?: number;
  max?: number;
  change: (v: number) => void;
};
function Measure({
  label,
  unit,
  value,
  min = 0.1,
  max = 100000,
  change,
}: MeasureProps) {
  const [input, setInput] = useState<string | null>(null);
  const raw = input ?? preciseValue(value, unit);
  const parsed = precision(
    Number(raw.trim().replace(",", ".")) * (unit === "m" ? 100 : 1),
  );
  const invalid =
    !/^-?(?:\d+[.,]?\d*|[.,]\d+)$/.test(raw.trim()) ||
    parsed < min ||
    parsed > max;
  const warn =
    "Geçerli aralık " +
    number(min, unit) +
    " – " +
    number(max, unit) +
    " " +
    unit;
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    ref.current?.setCustomValidity(invalid ? warn : "");
  }, [invalid, warn]);
  useEffect(() => {
    setInput(null);
  }, [unit, value]);
  return (
    <label className="re-field">
      <span>{label}</span>
      <span className="re-input" data-invalid={invalid}>
        <input
          aria-label={label}
          inputMode="decimal"
          ref={ref}
          value={raw}
          aria-invalid={invalid}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setInput(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.currentTarget.reportValidity())
                e.currentTarget.form
                  ?.querySelector<SVGSVGElement>(".re-draw")
                  ?.focus();
            }
            if (e.key === "Escape" && input !== null) {
              e.preventDefault();
              setInput(null);
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const increment =
                (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1);
              setInput(
                preciseValue(
                  Math.max(
                    min,
                    Math.min(max, (invalid ? value : parsed) + increment),
                  ),
                  unit,
                ),
              );
            }
          }}
          onBlur={() => {
            if (invalid) return;
            if (input !== null && parsed !== value) change(parsed);
            setInput(null);
          }}
        />
        <span>{unit}</span>
      </span>
      {invalid && <small>{warn}</small>}
    </label>
  );
}

type Camera = { center: Point; scale: number };
type Drag = {
  target?: Target;
  line?: number;
  start: Point;
  cam: Camera;
  origin: Point[];
  pointer: number;
  moved: boolean;
};

function fit(f: Frame, size: Point, placingDoor: boolean): Camera {
  const padX = size.x < 440 ? 94 : 144;
  const padY = size.y < 320 ? (placingDoor ? 48 : 70) : 115;
  return {
    center: { x: f.minX + f.w / 2, y: f.minY + f.d / 2 },
    scale: Math.min(
      8,
      Math.max(
        0.0001,
        Math.min(
          (size.x - padX) / Math.max(1, f.w),
          (size.y - padY) / Math.max(1, f.d),
        ),
      ),
    ),
  };
}

function extendFrame(f: Frame, p: Point[]) {
  return bounds([
    ...p,
    { x: f.minX, y: f.minY },
    { x: f.minX + f.w, y: f.minY + f.d },
  ]);
}

function previewLabels(
  points: Point[],
  unit: Unit,
  scale: number,
  active: number,
  isOpen: boolean,
  size: Point,
  surrounding: Point[][],
) {
  const sign = orientation(points);
  const labels: { i: number; x: number; y: number; w: number; text: string }[] =
    [];
  const walls = points
    .map((_, i) => i)
    .filter((i) => !isOpen || i < points.length - 1)
    .sort((a, b) => Number(b === active) - Number(a === active));
  for (const i of walls) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    const pixels = distance(a, b);
    if (!pixels) continue;
    const text = number(pixels / scale, unit) + " " + unit;
    const w = 12 + text.length * 7;
    const offset =
      20 + (Math.max(0, w / 2 - 10) * Math.abs(a.y - b.y)) / pixels;
    for (const padding of [offset, offset + 22, -offset, offset + 42]) {
      const normal = (padding * sign) / pixels;
      const raw = (a.x + b.x) / 2 + (b.y - a.y) * normal,
        y = (a.y + b.y) / 2 - (b.x - a.x) * normal;
      if (raw < -1 || raw > size.x + 1 || y < 10 || y > size.y - 10) continue;
      const x = Math.min(size.x - 3 - w / 2, Math.max(3 + w / 2, raw));
      const half = w / 2 + 3;
      const badge = [
        { x: x - half, y: y - 14 },
        { x: x + half, y: y - 14 },
        { x: x + half, y: y + 14 },
        { x: x - half, y: y + 14 },
      ];
      if (surrounding.some((poly) => polygonsTouch(badge, poly))) continue;
      if (
        labels.some(
          (l) =>
            Math.abs(l.x - x) < (w + l.w) / 2 + 2 && Math.abs(l.y - y) < 24,
        )
      )
        continue;
      if (
        points.some(
          (v) => Math.abs(v.x - x) < w / 2 + 6 && Math.abs(v.y - y) < 18,
        )
      )
        continue;
      labels.push({ i, x, y, w, text });
      break;
    }
  }
  return labels;
}

export default function RoomEditor({
  room: initial,
  neighbors: originalRooms,
  onClose,
  onSave,
  setup,
}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null),
    svg = useRef<SVGSVGElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const unique = useId().replaceAll(":", "");

  const [discard, setDiscard] = useState(false);
  const [unit, setUnit] = useState<Unit>("cm");
  const [sketch, setSketch] = useState(() => startPlan(initial, originalRooms));
  const { rooms, index, tail } = sketch;
  const room = rooms[index],
    name = room.name;
  const [door, setDoor] = useState<DoorState>();
  const doorDrag = useRef<{ pointer: number; start?: Point } | null>(null);
  const neighbors = useMemo(
    () => rooms.filter((r) => r.id !== room.id),
    [rooms, room],
  );
  const outlines = useMemo(
    () => neighbors.map((r) => r.points.map((p) => relativePoint(p, r, room))),
    [neighbors, room],
  );
  const setName = (name: string) =>
    setSketch((old) => ({
      ...old,
      rooms: old.rooms.map((r, i) => (i === old.index ? { ...r, name } : r)),
    }));
  const [past, setPast] = useState<Sketch[]>([]),
    [future, setFuture] = useState<Sketch[]>([]);
  const [selection, select] = useState<Target>({ kind: "wall", i: 0 });
  const [selectedLine, selectLine] = useState<number>();
  const [notch, setNotch] = useState<Notch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [length, setWallLength] = useState(300);
  const [grid, setGrid] = useState(10);
  const [lock, setLock] = useState(true);
  const [size, setSize] = useState({ x: 590, y: 430 });
  const [manual, setManual] = useState<Camera | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [moved, setMoved] = useState<Point[] | null>(null);
  const drag = useRef<Drag | null>(null);
  const { points, open, height } = sketch,
    count = points.length;
  const active = selection.kind === "wall" ? selection.i : -1;
  const a = points[selection.i],
    b = points[(selection.i + 1) % count];
  const frame = bounds(points),
    shape = open ? null : presetType(points);
  const wallLength = a && b ? distance(a, b) : 0;
  const vertices = notch ? indent(points, active, notch) : moved || points;
  const overhang = notch && notch.width + notch.offset > wallLength + 1e-6;
  const problem = open
    ? null
    : overhang
      ? "Uzaklık ve genişliğin toplamı duvarı aşıyor."
      : limits(vertices) ||
        roomError({ ...room, points: vertices, items: [] }, neighbors);
  const { collisions, furniture } = useMemo(() => {
    const invalid = new Map<string, string>();
    if (open || problem) return { collisions: invalid, furniture: room.items };
    const changed = { ...room, height, points: vertices };
    const items = room.items.map((item) => refitItem(item, room, changed));
    const moves = (item: Room["items"][number]) =>
      isWall(item.kind) || item.kind === "beam";
    const walls = items.filter(moves);
    for (const item of items) {
      const why = placementError(
        item,
        {
          ...changed,
          items: moves(item) ? items : walls,
        },
        neighbors,
        originalRooms,
      );
      if (why) invalid.set(item.id, item.name + " — " + why);
    }
    return { collisions: invalid, furniture: items };
  }, [room, height, vertices, open, problem, neighbors, originalRooms]);
  const currentRoom = { ...room, points, height, items: furniture };
  // An adjoining doorway belongs to just one room. Edit that room's item
  // in place, keeping the current outline (including an open sketch) intact.
  const owner =
    door && neighbors.find((r) => r.items.some((i) => i.id === door.item.id));
  const localDoors = open
    ? { ...currentRoom, points: sketch.doorOutline }
    : currentRoom;
  const doorRoom = owner ?? localDoors;
  const doorNeighbors = owner
    ? [
        ...neighbors.filter((r) => r.id !== owner.id),
        ...(!open && !problem ? [currentRoom] : []),
      ]
    : neighbors;
  const doorScreen = (p: Point) => screen(relativePoint(p, doorRoom, room));
  const candidate = door ? doorPreview(doorRoom, door) : null;
  const existingDoor =
    door && doorRoom.items.find((i) => i.id === door.item.id);
  const doorProblem =
    candidate?.error ||
    (candidate && doorConflict(candidate.item, doorRoom, doorNeighbors)) ||
    (candidate &&
    !existingDoor &&
    rooms.reduce((n, r) => n + r.items.length, 0) >= projectLimits.itemsTotal
      ? "Projedeki eşya sınırına ulaşıldı."
      : null);
  const swing =
    candidate && !doorProblem ? doorWarning(candidate.item, doorRoom) : null;
  const warning =
    error ||
    doorProblem ||
    (!door && (problem || collisions.values().next().value));
  const reference = room.points.length ? bounds(room.points) : defaultFrame;
  const activeFrame = open
    ? extendFrame(reference, points)
    : bounds(notch ? vertices : points);
  const baseFrame = outlines.length
    ? extendFrame(activeFrame, outlines.flat())
    : activeFrame;
  const viewport =
    open && neighbors.length && size.x > 540
      ? extendFrame(baseFrame, [
          { x: baseFrame.minX - 100, y: baseFrame.minY - 110 },
          {
            x: baseFrame.minX + baseFrame.w,
            y: baseFrame.minY + baseFrame.d + 160,
          },
        ])
      : baseFrame;
  const camera = manual || fit(viewport, size, !!door);
  const scale = camera.scale;
  const screen = (p: Point) => ({
    x: (p.x - camera.center.x) * scale + size.x / 2,
    y: (p.y - camera.center.y) * scale + size.y / 2,
  });
  const world = (p: Point, cam: Camera = camera) => ({
    x: (p.x - size.x / 2) / cam.scale + cam.center.x,
    y: (p.y - size.y / 2) / cam.scale + cam.center.y,
  });
  const snap = (value: number) => Math.round(value / grid) * grid;
  const rendered = vertices.map(screen);
  const arcs = [
    ...furniture.filter((i) => i.id !== door?.item.id),
    ...(candidate && !owner ? [candidate.item] : []),
  ]
    .filter((i) => i.kind === "door")
    .map((i) => {
      const a = (i.angle * Math.PI) / 180;
      return footprint({
        ...i,
        x: i.x - (Math.sin(a) * i.w) / 2,
        y: i.y + (Math.cos(a) * i.w) / 2,
        d: i.d + i.w,
      }).map(screen);
    });
  const labels = previewLabels(
    rendered,
    unit,
    scale,
    notch ? -1 : active,
    open,
    size,
    [...outlines.map((outline) => outline.map(screen)), ...arcs],
  ).filter((label) => !door || (size.x >= 540 && label.i !== door.index));
  const lines = (list: Point[]) => list.map((p) => p.x + "," + p.y).join(" ");
  const stepPx = grid * scale;
  const majorPx =
    stepPx * 10 ** Math.max(0, Math.ceil(Math.log10(60 / stepPx)));
  const origin = screen({ x: 0, y: 0 });
  const resetSelection = () => {
    select({ kind: "wall", i: 0 });
    selectLine(undefined);
    setNotch(null);
    setDoor(undefined);
    setError(null);
    setCursor(null);
    setManual(null);
  };

  useLayoutEffect(() => {
    const d = dialog.current!,
      node = svg.current!;
    d.showModal();
    d.querySelector("h2")?.focus();
    const observer = new ResizeObserver(() => {
      setSize({ x: node.clientWidth, y: node.clientHeight });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      d.close();
    };
  }, []);
  useEffect(() => {
    const p = panel.current;
    if (p) p.scrollTop = 0;
  }, [room.id, open, !!notch, !!door]);

  function update(change: Partial<Sketch>, reset = false) {
    setPast((arr) => [...arr.slice(-79), sketch]);
    setFuture([]);
    setSketch({ ...sketch, ...(change.points ? { tail: [] } : {}), ...change });
    setError(null);
    setCursor(null);
    selectLine(undefined);
    if (reset) resetSelection();
  }
  function rewind(redo: boolean) {
    const list = redo ? future : past;
    const target = list.at(-1);
    if (!target || notch) return;
    if (redo) {
      setFuture(list.slice(0, -1));
      setPast([...past, sketch]);
    } else {
      setPast(list.slice(0, -1));
      setFuture([...future, sketch]);
    }
    setSketch(target);
    svg.current?.focus({ preventScroll: true });
    resetSelection();
  }
  const eraseLabel = tail.length
    ? "Devamını sil"
    : open
      ? selectedLine !== undefined
        ? "Seçili çizgiyi sil"
        : count === 1
          ? "İlk noktayı sil"
          : "Son çizgiyi sil"
      : selection.kind === "vertex"
        ? "Köşeyi sil"
        : "Duvarı sil";
  function erase() {
    if (notch || door || !count || drag.current) return;
    if (tail.length) {
      update({ tail: [] });
      return;
    }
    if (!open && selection.kind === "vertex") {
      if (count > 3)
        update({ points: points.filter((_, i) => i !== selection.i) }, true);
      return;
    }
    const edge = open ? (selectedLine ?? count - 2) : active;
    const remaining = eraseSegment(points, edge, open);
    update({
      ...remaining,
      open: true,
      doorOutline: open ? sketch.doorOutline : points,
    });
    select({ kind: "wall", i: 0 });
    setManual(remaining.points.length ? camera : null);
  }
  function complete(p = points) {
    if (tail.length) return;
    const result = closeCorners(p, lock);
    const err = limits(result) || polygonError(result);
    if (err) {
      setError(err);
      return;
    }
    update({ points: continuousWalls(result), open: false }, true);
  }
  function append(q: Point, chain = points) {
    if (chain.length >= 3 && distance(q, chain[0]) < 1e-5)
      return complete(chain);
    if (chain.length && distance(q, chain[chain.length - 1]) < 1e-5) {
      setError("Yeni köşe için farklı bir nokta seçin.");
      return;
    }
    const result = joinPath([...chain, q], tail);
    if (tail.length && openPathCrosses(result)) {
      setError("Bu yönde duvarlar üst üste geliyor. Başka bir nokta seçin.");
      return;
    }
    const err = limits(result);
    if (err) {
      setError(err);
      return;
    }
    update({ points: result });
  }
  function step(x: number, y: number) {
    if (!dialog.current?.querySelector("form")?.reportValidity()) return;
    const chain = count ? points : [{ x: reference.minX, y: reference.minY }];
    const last = chain[chain.length - 1];
    append(
      { x: precision(last.x + x * length), y: precision(last.y + y * length) },
      chain,
    );
    setManual(null);
  }
  function startNotch() {
    if (!dialog.current?.querySelector("form")?.reportValidity()) return;
    const third = Math.floor(wallLength / 3);
    const width = Math.max(1, Math.min(100, third));
    setNotch({
      offset: Math.max(0, Math.floor((wallLength - width) / 2)),
      width,
      depth: Math.min(30, Math.max(1, third)),
      inward: true,
    });
    setManual(null);
    setError(null);
  }
  const existingRoom = originalRooms?.some((r) => r.id === room.id);
  const editorTitle = setup
    ? "Yeni proje"
    : existingRoom
      ? "Odayı düzenle"
      : "Yeni oda";
  const newRoom = neighbors.length > 0 && !room.points.length;
  const emptyNext = open && count === 0 && newRoom;
  const standaloneAddition =
    !setup && !existingRoom && room.id === initial.id && !sketch.fromId;
  const unchangedAddition =
    emptyNext &&
    standaloneAddition &&
    JSON.stringify(neighbors) === JSON.stringify(originalRooms);
  function abandonRoom() {
    // A new sketch opened from the workspace has no previous drawing to resume.
    if (standaloneAddition) {
      requestClose();
      return;
    }
    update(
      startPlan(
        neighbors.find((r) => r.id === sketch.fromId) ?? neighbors.at(-1)!,
        neighbors,
      ),
      true,
    );
  }
  function confirmed() {
    if (problem || collisions.size || notch || door || tail.length) return null;
    if (!name.trim() || /[\u0000-\u001F\u007F]/.test(name)) {
      setError("Odaya geçerli bir ad verin.");
      return null;
    }
    if (!dialog.current?.querySelector("form")?.reportValidity()) return null;
    const corners = open ? continuousWalls(closeCorners(points, lock)) : points;
    const next = { ...currentRoom, name: name.trim(), points: corners };
    const issue =
      limits(corners) ||
      roomError(next, neighbors, { previous: originalRooms });
    if (issue) {
      setError(issue);
      return null;
    }
    return next;
  }
  function settled(active: Room) {
    const r = room.points.length
      ? active
      : localize(active, neighbors.length === 0 && !!setup);
    return rooms.map((old, k) => (k === index ? r : old));
  }
  function switchDrawing(id?: string) {
    if (door || notch) return;
    const draft = emptyNext ? neighbors : null;
    const current = draft ? null : confirmed();
    if (!draft && !current) return;
    const list = draft || settled(current!);
    if (!id && list.length >= projectLimits.rooms) return;
    const to = id ? list.find((r) => r.id === id) : nextRoom(list);
    if (to) update(startPlan(to, list, id ? undefined : room.id), true);
  }
  function beginDoor(existing?: Item, source = currentRoom, event?: PEvent) {
    if (existing?.locked) {
      setError("Bu kapı kilitli. Önce Eşya listesi bölümünde kilidi açın.");
      return;
    }
    const next = existing ? source : confirmed();
    if (!next) return;
    if (open && !existing) update({ points: next.points, open: false }, true);
    if (existing) {
      setManual(camera);
      if (event) {
        doorDrag.current = { pointer: event.pointerId, start: local(event) };
        svg.current!.setPointerCapture(event.pointerId);
      }
    }
    svg.current?.focus({ preventScroll: true });
    setCursor(null);
    const edge = selection.i % next.points.length;
    setError(null);
    setDoor(startDoor(next, edge, existing));
  }
  function doorChange(next: DoorState) {
    setError(null);
    setDoor(next);
  }
  function aimAt(e: PEvent) {
    if (door)
      doorChange(
        aimDoor(doorRoom, door, relativePoint(world(local(e)), room, doorRoom)),
      );
  }
  function storeDoor(item?: Item) {
    if (!door || existingDoor?.locked) return;
    const furniture = doorRoom.items;
    const items = existingDoor
      ? furniture.flatMap((i) =>
          i.id !== door.item.id ? [i] : item ? [item] : [],
        )
      : item
        ? [...furniture, item]
        : furniture;
    // Keep unrelated validation errors editable. The full room is still
    // checked before changing rooms or saving the plan.
    update({
      rooms: rooms.map((old) =>
        old.id === doorRoom.id ? { ...old, items } : old,
      ),
    });
    setDoor(undefined);
    doorDrag.current = null;
  }
  function save() {
    if (candidate) {
      if (!doorProblem) storeDoor(candidate.item);
      return;
    }
    if (problem || collisions.size) return;
    if (notch) return update({ points: vertices }, true);
    if (emptyNext) {
      if (unchangedAddition) return;
      setError(
        onSave(
          neighbors,
          neighbors.find((r) => r.id === sketch.fromId) ?? neighbors.at(-1)!,
        ),
      );
      return;
    }
    const value = confirmed();
    if (!value) return;
    const list = settled(value);
    setError(onSave(list, list[index]));
  }
  function choose(target: Target) {
    select(target);
    setError(null);
    requestAnimationFrame(() => {
      const p = panel.current;
      if (p && p.scrollHeight > p.clientHeight) p.scrollTop = p.scrollHeight;
    });
  }
  function startDrag(e: PEvent, target?: Target) {
    if (notch || !e.isPrimary || e.button > 1) return;
    if (door && e.button === 0) {
      e.stopPropagation();
      doorDrag.current = { pointer: e.pointerId };
      svg.current!.setPointerCapture(e.pointerId);
      aimAt(e);
      return;
    }
    const line =
      open && !tail.length && target?.kind === "wall" ? target.i : undefined;
    if (open || e.button === 1) target = undefined;
    e.stopPropagation();
    svg.current?.focus({ preventScroll: true });
    if (target) choose(target);
    const start = local(e);
    drag.current = {
      target,
      line,
      start,
      cam: camera,
      origin: points,
      pointer: e.pointerId,
      moved: false,
    };
    svg.current!.setPointerCapture(e.pointerId);
  }
  function local(e: { clientX: number; clientY: number }) {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function drawPoint(event: PEvent) {
    const p = local(event),
      q = world(p);
    if (
      count >= 3 &&
      distance(screen(points[0]), p) < (event.pointerType === "touch" ? 24 : 16)
    )
      return points[0];
    const next = { x: snap(q.x), y: snap(q.y) };
    const last = points.at(-1);
    if (last && lock && !event.shiftKey) {
      if (Math.abs(last.x - q.x) > Math.abs(last.y - q.y)) next.y = last.y;
      else next.x = last.x;
    }
    const constraint =
      last && lock && !event.shiftKey
        ? Math.abs(last.x - q.x) > Math.abs(last.y - q.y)
          ? "y"
          : "x"
        : undefined;
    return event.altKey
      ? next
      : snapToPlan(
          q,
          next,
          outlines,
          (event.pointerType === "touch" ? 14 : 9) / scale,
          constraint,
        );
  }
  function move(e: PEvent) {
    if (door && doorDrag.current?.pointer === e.pointerId) {
      if (
        doorDrag.current.start &&
        distance(doorDrag.current.start, local(e)) < 4
      )
        return;
      doorDrag.current.start = undefined;
      aimAt(e);
      return;
    }
    const d = drag.current;
    if (!d) {
      if (open && !door) setCursor(drawPoint(e));
      return;
    }
    if (d.pointer !== e.pointerId) return;
    const p = local(e);
    if (!d.moved && distance(d.start, p) < 4) return;
    d.moved = true;
    const dx = (p.x - d.start.x) / d.cam.scale,
      dy = (p.y - d.start.y) / d.cam.scale;
    if (!d.target) {
      setCursor(null);
      setManual({
        ...d.cam,
        center: { x: d.cam.center.x - dx, y: d.cam.center.y - dy },
      });
      return;
    }
    const { kind, i } = d.target;
    if (kind === "vertex") {
      const q = d.origin[i];
      setMoved(
        moveVertex(
          d.origin,
          i,
          { x: precision(q.x + snap(dx)), y: precision(q.y + snap(dy)) },
          lock && !e.shiftKey,
        ),
      );
    } else setMoved(moveWall(d.origin, i, snap(dx), snap(dy)));
  }
  function end(e: PEvent) {
    if (doorDrag.current?.pointer === e.pointerId) {
      if (!doorDrag.current.start) aimAt(e);
      doorDrag.current = null;
      return;
    }
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (d.target && moved) {
      const err = limits(moved) || polygonError(moved);
      if (err) setError(err);
      else if (moved.some((v, i) => distance(v, points[i]) > 1e-6))
        update({ points: moved });
      setMoved(null);
    } else if (!d.moved && open && !door && d.line !== undefined) {
      selectLine(d.line === selectedLine ? undefined : d.line);
      setCursor(null);
      setError(null);
    } else if (!d.moved && open && !door && e.button === 0) {
      // Keep already drawn corners under the pointer while adding segments.
      setManual(camera);
      append(drawPoint(e));
    }
  }
  function zoom(by: number) {
    setManual({
      ...camera,
      scale: Math.max(0.001, Math.min(12, camera.scale * by)),
    });
  }
  function selectPreset(value: "rectangle" | "L" | "free") {
    if (value === "free")
      return update(
        {
          points: [],
          open: true,
          doorOutline: open ? sketch.doorOutline : points,
        },
        true,
      );
    const f = open || !frame.w || !frame.d ? reference : frame;
    update(
      {
        points: preset(
          f,
          value === "L"
            ? {
                right: true,
                bottom: true,
                width: precision(f.w * 0.4),
                depth: precision(f.d * 0.4),
              }
            : undefined,
        ),
        open: false,
      },
      true,
    );
  }

  const dirty = useMemo(() => {
    if (door || notch) return true;
    if (setup)
      return (
        count > 0 ||
        neighbors.length > 0 ||
        name !== initial.name ||
        height !== initial.height ||
        !!setup.name.trim()
      );
    if (emptyNext)
      return (
        name !== initial.name ||
        height !== initial.height ||
        JSON.stringify(neighbors) !== JSON.stringify(originalRooms)
      );
    if (open || points !== room.points || height !== room.height) return true;
    return JSON.stringify(rooms) !== JSON.stringify(originalRooms);
  }, [
    door,
    notch,
    setup,
    count,
    neighbors,
    name,
    initial,
    height,
    emptyNext,
    originalRooms,
    open,
    points,
    room,
    rooms,
  ]);
  function requestClose() {
    if (dirty) setDiscard(true);
    else onClose();
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const closing = closeCorners(points, lock);
  const canClose = count >= 3 && !tail.length;
  const doorList = [localDoors, ...neighbors].flatMap((r) =>
    r.items.filter((i) => isDoor(i.kind)).map((item) => ({ r, item })),
  );
  const hint = door
    ? swing || "Duvarda istediğiniz noktaya dokunun veya kapıyı sürükleyin."
    : notch
      ? "Uzaklığı A noktasından B yönüne doğru ölçün."
      : open
        ? tail.length
          ? "Yeni bir çizgi ekleyin. Kesikli duvarlar yeni uca bağlanacak."
          : selectedLine !== undefined
            ? selectedLine +
              1 +
              ". çizgi seçili. Silmek için çöp kutusuna veya Delete tuşuna basın."
            : count === 0
              ? neighbors.length
                ? "Yeni odanın ilk köşesine dokunun. Mevcut duvarlara ve köşelere hizalanır."
                : "İlk köşeyi seçin veya yön tuşlarıyla duvar ekleyin."
              : canClose
                ? "Yeni bir köşe ekleyin veya ilk noktaya dokunarak odayı kapatın."
                : "Bir sonraki köşeyi seçin veya uzunluk ve yön girin."
        : setup && selection.kind === "wall"
          ? "Kapı ekleyin veya yeni bir oda çizin. Kirişler proje oluşturulduktan sonra Yapı bölümünde."
          : selection.kind === "vertex"
            ? "Köşeyi sürükleyin. Açılı duvarlar için dik açı kilidini kapatın."
            : "Duvarları veya köşeleri sürükleyin. Ölçüyü değiştirmek için duvarı seçin.";

  const editor = createPortal(
    <dialog
      className="re-dialog re-blank"
      ref={dialog}
      aria-labelledby={unique + "title"}
      onCancel={(e) => {
        e.preventDefault();
        if (door) setDoor(undefined);
        else if (notch) setNotch(null);
        else requestClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        )
          return;
        const dir =
          dirs[
            ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"].indexOf(e.key)
          ];
        const deleting = e.key === "Delete" || e.key === "Backspace";
        if (door) {
          if (deleting) {
            e.preventDefault();
            if (!e.repeat && existingDoor) storeDoor();
          }
          return;
        }
        if (deleting && (open || e.target === svg.current)) {
          e.preventDefault();
          if (!e.repeat) erase();
          return;
        }
        if (dir && open) {
          e.preventDefault();
          if (!e.repeat) step(dir.x, dir.y);
        } else if (dir && !notch && e.target === svg.current) {
          e.preventDefault();
          const x = dir.x * (e.shiftKey ? 10 : 1),
            y = dir.y * (e.shiftKey ? 10 : 1);
          const result =
            selection.kind === "wall"
              ? moveWall(points, active, x, y)
              : moveVertex(
                  points,
                  selection.i,
                  { x: precision(a.x + x), y: precision(a.y + y) },
                  lock,
                );
          const err = limits(result) || polygonError(result);
          if (err) setError(err);
          else if (result.some((p, i) => distance(p, points[i]) > 1e-6))
            update({ points: result });
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          rewind(e.shiftKey);
        }
      }}
    >
      <form
        className="re-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (open && !emptyNext && !door) {
            complete();
            return;
          }
          save();
        }}
      >
        <header className="re-header">
          {setup ? (
            <button
              className="re-brand"
              type="button"
              aria-label="Geri dön"
              onClick={requestClose}
            >
              <img src={logo} alt="" />
              <span>Forniture 3D</span>
            </button>
          ) : (
            <span className="re-icon">
              <PencilRuler size={20} />
            </span>
          )}
          <h2 id={unique + "title"} tabIndex={-1}>
            {editorTitle}
          </h2>
          <div className="re-plan-actions">
            <button
              type="button"
              className="re-add-door"
              disabled={
                !!door ||
                !!notch ||
                !!problem ||
                !!collisions.size ||
                (open && !canClose)
              }
              title="Kapıyı yerleştirmek için duvar seçin"
              onClick={() => beginDoor()}
            >
              <DoorOpen size={17} />
              Kapı ekle
            </button>
            <button
              type="button"
              className="re-add-room"
              disabled={
                !!door ||
                !!notch ||
                !!problem ||
                !!collisions.size ||
                (open && !canClose) ||
                rooms.length >= projectLimits.rooms
              }
              onClick={() => switchDrawing()}
            >
              <Plus size={17} />
              Oda ekle
            </button>
          </div>
          <div className="re-units">
            {(["cm", "m"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                aria-pressed={u === unit}
              >
                {u}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="re-tool"
            title="Kapat"
            aria-label="Kapat"
            onClick={requestClose}
          >
            <X size={19} />
          </button>
        </header>
        <div className="re-body">
          <div ref={panel} className="re-panel">
            {door && (
              <DoorFields
                room={doorRoom}
                state={door}
                change={doorChange}
                remove={() => storeDoor()}
              />
            )}
            {!notch && !door && (
              <>
                {rooms.length > 1 && (
                  <label className="re-field re-room-select">
                    <span>
                      <span className="re-room-count">
                        Aktif oda · {rooms.length} oda
                      </span>
                      <span className="re-room-mode">
                        {setup
                          ? "Aktif oda · " + rooms.length + " oda"
                          : editorTitle}
                      </span>
                    </span>
                    <span className="re-input">
                      <LayoutGrid size={16} />
                      <select
                        aria-label="Çizilen oda"
                        value={room.id}
                        disabled={
                          (open && !emptyNext) || !!problem || !!collisions.size
                        }
                        onChange={(e) => switchDrawing(e.target.value)}
                      >
                        {rooms.map((r, i) => (
                          <option key={r.id} value={r.id}>
                            {i + 1}. {r.name}
                            {i === index && open ? " · Çiziliyor" : ""}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={16} />
                    </span>
                  </label>
                )}
                {setup && (
                  <label className="re-field re-project-name">
                    <span>Proje adı</span>
                    <span className="re-input">
                      <input
                        maxLength={80}
                        aria-label="Proje adı"
                        placeholder="Yeni evim"
                        value={setup.name}
                        onChange={(e) => setup.rename(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                      />
                    </span>
                  </label>
                )}
                <div className="re-pair re-name">
                  <label className="re-field">
                    <span>Oda adı</span>
                    <span className="re-input">
                      <input
                        aria-label="Oda adı"
                        required
                        maxLength={60}
                        value={name}
                        onChange={(e) => {
                          setName(e.currentTarget.value);
                          setError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                      />
                    </span>
                  </label>
                  <Measure
                    label="Tavan yüksekliği"
                    unit={unit}
                    value={height}
                    change={(h) => update({ height: h })}
                  />
                </div>
                {doorList.length > 0 && (
                  <label className="re-field re-door-list">
                    <span className="re-input">
                      <DoorOpen size={16} />
                      <select
                        value=""
                        aria-label="Kapıyı düzenle"
                        onChange={(e) => {
                          const entry = doorList.find(
                            ({ item }) => item.id === e.target.value,
                          );
                          if (entry) beginDoor(entry.item, entry.r);
                        }}
                      >
                        <option disabled value="">
                          Kapıyı düzenle · {doorList.length} kapı
                        </option>
                        {doorList.map(({ r, item }, k) => (
                          <option key={item.id} value={item.id}>
                            {k + 1}. {r.name} · {item.name} ·{" "}
                            {number(item.w, unit)} {unit}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={15} />
                    </span>
                  </label>
                )}
                <div className="re-group">
                  <h3>Oda şekli</h3>
                  <div className="re-presets">
                    <button
                      type="button"
                      aria-pressed={shape === "rectangle"}
                      onClick={() => selectPreset("rectangle")}
                    >
                      <svg viewBox="0 0 28 24" aria-hidden>
                        <rect x="2" y="3" width="24" height="18" rx="1.5" />
                      </svg>
                      Dikdörtgen
                    </button>
                    <button
                      type="button"
                      aria-pressed={!!shape && shape !== "rectangle"}
                      onClick={() => selectPreset("L")}
                    >
                      <svg viewBox="0 0 28 24" aria-hidden>
                        <path d="M2 3H26V12H16V21H2Z" />
                      </svg>
                      L oda
                    </button>
                    <button
                      type="button"
                      aria-pressed={!shape}
                      onClick={() => selectPreset("free")}
                    >
                      <SquareDashed size={22} />
                      {!shape && points.length ? "Baştan çiz" : "Elle çiz"}
                    </button>
                  </div>
                </div>
                {open ? (
                  <div className="re-group re-stack">
                    <h3>Duvar ekle</h3>
                    <Measure
                      label="Duvar uzunluğu"
                      value={length}
                      change={setWallLength}
                      unit={unit}
                    />
                    <div className="re-directions">
                      {dirs.map((d) => (
                        <button
                          type="button"
                          className="re-action"
                          key={d.label}
                          aria-label={d.label + " duvar ekle"}
                          title={d.label + " duvar ekle"}
                          onClick={() => step(d.x, d.y)}
                        >
                          <d.icon size={19} />
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <p className="re-help">
                      Yön seçtiğinizde yazdığınız uzunlukta bir duvar eklenir.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="re-pair">
                      <Measure
                        label="Genişlik"
                        unit={unit}
                        value={frame.w}
                        change={(v) =>
                          update({ points: stretch(points, v, frame.d) })
                        }
                      />
                      <Measure
                        label="Derinlik"
                        unit={unit}
                        value={frame.d}
                        change={(v) =>
                          update({ points: stretch(points, frame.w, v) })
                        }
                      />
                    </div>
                    {shape && shape !== "rectangle" && (
                      <div className="re-stack">
                        <label className="re-field">
                          <span>L kesimi</span>
                          <span className="re-input">
                            <select
                              value={
                                Number(shape.right) + Number(shape.bottom) * 2
                              }
                              onChange={(e) => {
                                const pos = Number(e.target.value);
                                update(
                                  {
                                    points: preset(frame, {
                                      ...shape,
                                      right: pos % 2 === 1,
                                      bottom: pos >= 2,
                                    }),
                                  },
                                  true,
                                );
                              }}
                            >
                              {["Sol üst", "Sağ üst", "Sol alt", "Sağ alt"].map(
                                (c, i) => (
                                  <option key={c} value={i}>
                                    {c}
                                  </option>
                                ),
                              )}
                            </select>
                            <ChevronDown size={15} />
                          </span>
                        </label>
                        <div className="re-pair">
                          <Measure
                            label="Kesim genişliği"
                            unit={unit}
                            value={shape.width}
                            max={frame.w - 0.1}
                            change={(v) =>
                              update({
                                points: preset(frame, { ...shape, width: v }),
                              })
                            }
                          />
                          <Measure
                            label="Kesim derinliği"
                            unit={unit}
                            value={shape.depth}
                            max={frame.d - 0.1}
                            change={(v) =>
                              update({
                                points: preset(frame, { ...shape, depth: v }),
                              })
                            }
                          />
                        </div>
                      </div>
                    )}
                    {selection.kind === "wall" ? (
                      <div className="re-group re-stack">
                        <h3>Duvar düzenle</h3>
                        <div className="re-pair">
                          <label className="re-field">
                            <span>Seçili duvar</span>
                            <span className="re-input">
                              <select
                                value={active}
                                aria-label="Seçili duvar"
                                onChange={(e) => {
                                  const n = Number(e.target.value);
                                  choose(
                                    n < 0
                                      ? { kind: "vertex", i: -n - 1 }
                                      : { kind: "wall", i: n },
                                  );
                                }}
                              >
                                <optgroup label="Duvarlar">
                                  {points.map((_, i) => (
                                    <option key={i} value={i}>
                                      {i + 1}. duvar
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label="Köşeler">
                                  {points.map((_, i) => (
                                    <option key={i} value={-i - 1}>
                                      {i + 1}. köşe
                                    </option>
                                  ))}
                                </optgroup>
                              </select>
                              <ChevronDown size={15} />
                            </span>
                          </label>
                          <Measure
                            key={active}
                            label="Uzunluk"
                            unit={unit}
                            value={wallLength}
                            change={(v) =>
                              update({ points: setLength(points, active, v) })
                            }
                          />
                        </div>
                        <button
                          className="re-action"
                          type="button"
                          onClick={startNotch}
                          disabled={!!problem}
                        >
                          <Plus size={16} />
                          Girinti veya çıkıntı ekle
                        </button>
                      </div>
                    ) : (
                      <div
                        className="re-group re-stack"
                        key={"vertex" + selection.i}
                      >
                        <h3>{selection.i + 1}. köşe</h3>
                        <div className="re-pair">
                          <Measure
                            label="Yatay (X)"
                            value={a.x}
                            min={-100000}
                            unit={unit}
                            change={(x) =>
                              update({
                                points: moveVertex(
                                  points,
                                  selection.i,
                                  { ...a, x },
                                  lock,
                                ),
                              })
                            }
                          />
                          <Measure
                            label="Dikey (Y)"
                            value={a.y}
                            min={-100000}
                            unit={unit}
                            change={(y) =>
                              update({
                                points: moveVertex(
                                  points,
                                  selection.i,
                                  { ...a, y },
                                  lock,
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="re-pair">
                          <button
                            className="re-action"
                            type="button"
                            onClick={() =>
                              choose({ kind: "wall", i: selection.i })
                            }
                          >
                            <ArrowLeft size={16} />
                            Duvarlar
                          </button>
                          <button
                            className="re-action"
                            type="button"
                            disabled={count <= 3}
                            onClick={erase}
                          >
                            <Trash2 size={15} />
                            Köşeyi sil
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {notch && (
              <>
                <h3>
                  {active + 1}. duvar · {number(wallLength, unit)} {unit}
                </h3>
                <div className="re-presets re-two">
                  {["Çıkıntı", "Girinti"].map((v, i) => (
                    <button
                      type="button"
                      key={v}
                      aria-pressed={notch.inward === (i === 0)}
                      onClick={() => setNotch({ ...notch, inward: i === 0 })}
                    >
                      <svg viewBox="0 0 28 24" aria-hidden>
                        <path
                          d={
                            i === 0
                              ? "M2 5H9V13H19V5H26V21H2Z"
                              : "M2 11H9V3H19V11H26V21H2Z"
                          }
                        />
                      </svg>
                      {v}
                    </button>
                  ))}
                </div>
                <Measure
                  label="A noktasından uzaklık"
                  min={0}
                  value={notch.offset}
                  unit={unit}
                  change={(offset) => setNotch({ ...notch, offset })}
                />
                <div className="re-pair">
                  <Measure
                    label="Genişlik"
                    unit={unit}
                    value={notch.width}
                    change={(width) => setNotch({ ...notch, width })}
                  />
                  <Measure
                    label="Derinlik"
                    unit={unit}
                    value={notch.depth}
                    change={(depth) => setNotch({ ...notch, depth })}
                  />
                </div>
                <p className="re-help">
                  {notch.inward
                    ? "Çıkıntı odanın içine taşar ve zemin alanını azaltır."
                    : "Girinti duvarı geriye alır ve zemin alanını büyütür."}{" "}
                  Köşeden başlatmak için uzaklığı 0 yapın. Uyguladıktan sonra
                  diğer duvarları da düzenleyebilirsiniz.
                </p>
              </>
            )}
          </div>
          <div className="re-workspace">
            <div className="re-strip">
              <div className="re-tools">
                <button
                  type="button"
                  className="re-tool"
                  title="Geri al"
                  aria-label="Geri al"
                  disabled={!past.length || !!notch || !!door}
                  onClick={() => rewind(false)}
                >
                  <Undo2 size={17} />
                </button>
                <button
                  type="button"
                  className="re-tool"
                  title="Yinele"
                  aria-label="Yinele"
                  disabled={!future.length || !!notch || !!door}
                  onClick={() => rewind(true)}
                >
                  <Redo2 size={17} />
                </button>
              </div>
              {!notch && !door && (open || selection.kind === "wall") && (
                <button
                  type="button"
                  className="re-erase"
                  aria-label={eraseLabel}
                  title={eraseLabel + " (Delete)"}
                  disabled={count === 0}
                  onClick={erase}
                >
                  <Trash2 size={16} />
                  <span>{eraseLabel}</span>
                </button>
              )}
              <button
                type="button"
                className="re-toggle"
                title="Dik açı kilidi"
                disabled={!!notch || !!door}
                aria-label="Dik açı"
                aria-pressed={lock}
                onClick={() => setLock(!lock)}
              >
                <CornerDownLeft size={15} />
                Dik açı{lock && <Check size={13} />}
              </button>
              <label className="re-grid" title="Izgaraya tutturma aralığı">
                <Grid2X2 size={15} />
                <select
                  value={grid}
                  disabled={!!notch || !!door}
                  aria-label="Izgara aralığı"
                  onChange={(e) => setGrid(Number(e.target.value))}
                >
                  {[1, 5, 10, 20, 50].map((n) => (
                    <option key={n} value={n}>
                      {n} cm
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </label>
            </div>
            <svg
              aria-label="Oda çizim alanı"
              ref={svg}
              className="re-draw"
              tabIndex={0}
              data-open={open}
              onWheel={(e) => {
                const pt = local(e),
                  anchor = world(pt);
                const factor = Math.max(
                  0.001,
                  Math.min(12, scale * Math.exp(-e.deltaY * 0.0018)),
                );
                setManual({
                  scale: factor,
                  center: {
                    x: anchor.x - (pt.x - size.x / 2) / factor,
                    y: anchor.y - (pt.y - size.y / 2) / factor,
                  },
                });
              }}
              data-invalid={!!problem}
              data-door={!!door}
              data-preview={!!notch || !!door}
              onPointerDown={(e) => startDrag(e)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerLeave={() => setCursor(null)}
              onPointerCancel={() => {
                drag.current = null;
                doorDrag.current = null;
                setCursor(null);
                setMoved(null);
              }}
            >
              <defs>
                <pattern
                  id={unique + "fine"}
                  x={origin.x}
                  y={origin.y}
                  width={majorPx / 10}
                  height={majorPx / 10}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={"M " + majorPx / 10 + " 0 H0 V" + majorPx / 10}
                    fill="none"
                    stroke="#e7e7e3"
                    strokeWidth="1.15"
                  />
                </pattern>
                <pattern
                  id={unique + "coarse"}
                  x={origin.x}
                  y={origin.y}
                  width={majorPx}
                  height={majorPx}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={"M " + majorPx + " 0 H0 V" + majorPx}
                    fill="none"
                    stroke="#d8d8d3"
                    strokeWidth="1.5"
                  />
                </pattern>
              </defs>
              <rect
                width="100%"
                height="100%"
                fill={"url(#" + unique + "fine)"}
              />
              <rect
                width="100%"
                height="100%"
                fill={"url(#" + unique + "coarse)"}
              />
              <PlanBackdrop
                room={room}
                neighbors={neighbors}
                outlines={outlines}
                screen={screen}
                active={open}
                choose={
                  !open && !door && !notch && !problem && !collisions.size
                    ? switchDrawing
                    : undefined
                }
              />
              {open && count === 0 && !cursor && !neighbors.length && (
                <g pointerEvents="none">
                  <text
                    className="re-start-hint"
                    x="50%"
                    y="50%"
                    dy="4"
                    fill="#74756e"
                  >
                    İlk köşeyi çizmek için dokun
                  </text>
                </g>
              )}
              {notch && (
                <polygon
                  points={lines(points.map(screen))}
                  fill="none"
                  stroke="var(--re-accent)"
                  strokeWidth={2}
                  strokeDasharray="4 5"
                />
              )}
              {!open && (
                <polygon
                  points={lines(rendered)}
                  fill={problem ? "#fbe8e6" : "#ffffff"}
                  opacity={0.72}
                />
              )}
              {furniture
                .filter((item) => !isDoor(item.kind))
                .map((item) => (
                  <polygon
                    key={item.id}
                    points={lines(footprint(item).map(screen))}
                    className={collisions.has(item.id) ? "re-collision" : ""}
                    fill="#c9c5ba"
                    fillOpacity={0.3}
                    stroke="#aaa597"
                    strokeLinejoin="round"
                  >
                    <title>{collisions.get(item.id) || item.name}</title>
                  </polygon>
                ))}
              {open && door && !owner && (
                <polygon
                  points={lines(doorRoom.points.map(doorScreen))}
                  fill="none"
                  stroke="#898b88"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  pointerEvents="none"
                />
              )}
              {!!tail.length && !door && (
                <g
                  className="re-continuation"
                  stroke="var(--re-accent)"
                  pointerEvents="none"
                >
                  <polyline
                    points={lines(tail.map(screen))}
                    fill="none"
                    strokeWidth={3}
                    strokeDasharray="6 5"
                  />
                  {tail.map(screen).map((p, j) => (
                    <circle
                      key={j}
                      cx={p.x}
                      cy={p.y}
                      r={4}
                      strokeWidth={2}
                      fill="white"
                    />
                  ))}
                </g>
              )}
              {open && canClose && !door && (
                <polyline
                  points={lines(
                    [...closing.slice(count - 1), points[0]].map(screen),
                  )}
                  fill="none"
                  stroke="#93938f"
                  strokeWidth={1.5}
                  strokeDasharray="4 5"
                />
              )}
              {rendered.map((p, i) => {
                if (open && i === rendered.length - 1) return null;
                const q = rendered[(i + 1) % rendered.length];
                return (
                  <g
                    key={i}
                    className="re-edge"
                    data-active={
                      open
                        ? selectedLine === i
                        : !notch && !owner && (door ? door.index : active) === i
                    }
                    onPointerDown={(e) => startDrag(e, { kind: "wall", i })}
                  >
                    <line
                      className="re-stroke"
                      x1={p.x}
                      y1={p.y}
                      x2={q.x}
                      y2={q.y}
                      strokeWidth={5}
                      strokeLinecap="round"
                    />
                    <line
                      x1={p.x}
                      y1={p.y}
                      x2={q.x}
                      y2={q.y}
                      stroke="transparent"
                      strokeWidth={22}
                    />
                  </g>
                );
              })}
              {neighbors.map((r) =>
                r.items
                  .filter((i) => isDoor(i.kind) && i.id !== door?.item.id)
                  .map((item) => (
                    <DoorSymbol
                      key={item.id}
                      item={item}
                      status="neighbor"
                      select={
                        !door && !notch
                          ? (e) => beginDoor(item, r, e)
                          : undefined
                      }
                      screen={(p) => screen(relativePoint(p, r, room))}
                      scale={scale}
                    />
                  )),
              )}
              {furniture
                .filter((i) => isDoor(i.kind) && i.id !== door?.item.id)
                .map((i) => (
                  <DoorSymbol
                    key={i.id}
                    item={i}
                    select={
                      !door && !notch && localDoors.points.length >= 3
                        ? (e) => beginDoor(i, localDoors, e)
                        : undefined
                    }
                    screen={screen}
                    scale={scale}
                    status={collisions.has(i.id) ? "invalid" : "stored"}
                  />
                ))}
              {candidate && door && (
                <>
                  <DoorSymbol
                    item={candidate.item}
                    screen={doorScreen}
                    scale={scale}
                    status={doorProblem ? "invalid" : "valid"}
                  />
                  {[
                    doorRoom.points[door.index],
                    doorRoom.points[(door.index + 1) % doorRoom.points.length],
                  ].map((q, k) => (
                    <g
                      key={k}
                      pointerEvents="none"
                      transform={`translate(${doorScreen(q).x} ${doorScreen(q).y})`}
                    >
                      <circle
                        r="11"
                        fill={k ? "white" : "var(--re-accent)"}
                        stroke="var(--re-accent)"
                        strokeWidth={1.5}
                      />
                      <text y={4} fill={k ? "var(--re-coral)" : "white"}>
                        {k ? "B" : "A"}
                      </text>
                    </g>
                  ))}
                </>
              )}
              {labels.map(({ x, y, w, text, i }) => (
                <g
                  className="re-label"
                  key={i}
                  transform={"translate(" + x + " " + y + ")"}
                  data-active={
                    open
                      ? selectedLine === i
                      : !notch && !owner && (door ? door.index : active) === i
                  }
                  onPointerDown={(e) => startDrag(e, { kind: "wall", i })}
                >
                  <rect width={w} height={22} y={-11} x={-w / 2} rx={5} />
                  <text y={4}>{text}</text>
                </g>
              ))}
              {!door &&
                rendered.map((v, i) => (
                  <g
                    key={i}
                    className="re-point"
                    onPointerDown={(e) => startDrag(e, { kind: "vertex", i })}
                    data-active={
                      open
                        ? i === 0
                        : !notch &&
                          selection.kind === "vertex" &&
                          selection.i === i
                    }
                  >
                    <circle
                      className="re-node"
                      cx={v.x}
                      cy={v.y}
                      r={open && i === 0 ? 7 : 5}
                    />
                    <circle fill="transparent" cx={v.x} cy={v.y} r={13} />
                  </g>
                ))}
              {notch && (
                <g
                  transform={
                    "translate(" + screen(a).x + " " + screen(a).y + ")"
                  }
                >
                  <circle r={12} fill="var(--re-accent)" />
                  <text y={4} fill="white">
                    A
                  </text>
                </g>
              )}
              {notch && wallLength * scale > 28 && (
                <g
                  transform={
                    "translate(" + screen(b).x + " " + screen(b).y + ")"
                  }
                >
                  <circle r={11} stroke="var(--re-accent)" fill="white" />
                  <text y={4} fill="var(--re-coral)">
                    B
                  </text>
                </g>
              )}
              {open && !door && cursor && (
                <g pointerEvents="none" stroke="var(--re-accent)">
                  {count > 0 && (
                    <>
                      <line
                        x1={rendered[count - 1].x}
                        y1={rendered[count - 1].y}
                        x2={screen(cursor).x}
                        y2={screen(cursor).y}
                        strokeWidth={2}
                        strokeDasharray="5 3"
                      />
                      <g
                        transform={
                          "translate(" +
                          Math.min(
                            size.x - 48,
                            Math.max(48, screen(cursor).x),
                          ) +
                          " " +
                          Math.max(16, screen(cursor).y - 24) +
                          ")"
                        }
                      >
                        <rect
                          x={-44}
                          y={-11}
                          width={88}
                          height={22}
                          rx={5}
                          fill="#25272a"
                          stroke="none"
                        />
                        <text y={4} fill="white" stroke="none">
                          {canClose && cursor === points[0]
                            ? "Kapat"
                            : number(
                                distance(cursor, points[count - 1]),
                                unit,
                              ) +
                              " " +
                              unit}
                        </text>
                      </g>
                    </>
                  )}
                  <circle
                    cx={screen(cursor).x}
                    cy={screen(cursor).y}
                    r={5}
                    strokeWidth={2}
                    fill="white"
                  />
                </g>
              )}
            </svg>
            <div className="re-strip re-bottom">
              <span className="re-area">
                <Scan size={16} />
                {open
                  ? count + " köşe"
                  : problem
                    ? "Geçersiz plan"
                    : fmtArea.format(area(vertices) / 10000) + " m²"}
              </span>
              {!notch && !door && (open || selection.kind === "wall") && (
                <button
                  className="re-jump"
                  type="button"
                  onClick={() => {
                    if (open && panel.current)
                      panel.current.scrollTop = panel.current.scrollHeight;
                    else choose({ kind: "wall", i: selection.i });
                  }}
                >
                  Duvarlar
                  <ChevronDown size={14} />
                </button>
              )}
              {!!neighbors.length && (
                <span className="re-total">
                  {neighbors.length + (open ? 0 : 1)} oda ·{" "}
                  {fmtArea.format(
                    (neighbors.reduce((sum, r) => sum + area(r.points), 0) +
                      (open ? 0 : area(vertices))) /
                      10000,
                  )}{" "}
                  m²
                </span>
              )}
              <div className="re-tools">
                <button
                  type="button"
                  className="re-tool"
                  title="Uzaklaştır"
                  aria-label="Uzaklaştır"
                  onClick={() => zoom(0.8)}
                >
                  <Minus size={16} />
                </button>
                <button
                  type="button"
                  className="re-tool"
                  title="Ekrana sığdır"
                  aria-label="Ekrana sığdır"
                  onClick={() => setManual(null)}
                >
                  <Maximize size={15} />
                </button>
                <button
                  type="button"
                  className="re-tool"
                  title="Yakınlaştır"
                  aria-label="Yakınlaştır"
                  onClick={() => zoom(1.25)}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
        <footer className="re-footer">
          <div className="re-hint" role="status" data-error={!!warning}>
            {warning ? <CircleAlert size={17} /> : <Ruler size={17} />}
            {warning || hint}
          </div>
          <button
            className="re-action"
            type="button"
            onClick={() => {
              if (door) {
                setDoor(undefined);
                setError(null);
              } else if (notch) setNotch(null);
              else if (newRoom) abandonRoom();
              else requestClose();
            }}
          >
            {door
              ? "İptal"
              : notch || emptyNext
                ? "Geri dön"
                : newRoom
                  ? "Odayı iptal et"
                  : "Vazgeç"}
          </button>
          <button
            className="re-action re-primary"
            type="submit"
            disabled={
              door
                ? !!doorProblem
                : !!problem ||
                  collisions.size > 0 ||
                  unchangedAddition ||
                  (open && !emptyNext && !canClose)
            }
          >
            <Check size={17} />
            {door
              ? existingDoor
                ? "Kapıyı güncelle"
                : "Kapıyı yerleştir"
              : open && !emptyNext
                ? "Odayı kapat"
                : notch
                  ? "Uygula"
                  : setup
                    ? "Projeyi oluştur"
                    : rooms.length > 1
                      ? "Planı kaydet"
                      : "Odayı kaydet"}
          </button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
  return (
    <>
      {editor}
      {discard && (
        <Dialog
          title={
            setup
              ? "Çizimden vazgeçilsin mi?"
              : "Değişikliklerden vazgeçilsin mi?"
          }
          close={() => setDiscard(false)}
        >
          <p>
            {setup && rooms.length > 1
              ? "Bu projedeki " + rooms.length + " odanın çizimi silinecek."
              : "Çıkarsan bu planda henüz kaydetmediğin değişiklikler silinecek."}
          </p>
          <div className="dialog-actions row">
            <button className="outline" onClick={() => setDiscard(false)}>
              Çizime dön
            </button>
            <button className="outline danger" onClick={onClose}>
              {setup ? "Çizimi sil" : "Değişiklikleri at"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
