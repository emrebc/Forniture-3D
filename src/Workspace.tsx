import { Staging, type Tray } from "./Staging";
import { useRef, useLayoutEffect, useState, useMemo } from "react";
import type { PointerEvent, DragEvent, ReactNode } from "react";
import {
  MousePointer2,
  Magnet,
  Pencil,
  Hand,
  Rotate3D,
  Ruler,
  Scan,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Maximize,
  Minimize,
  Eye,
  EyeOff,
  PanelsTopLeft,
  TriangleAlert,
  Box,
  Move,
  Check,
  X,
} from "lucide-react";
import type { Room, Item, Point, Kind } from "./types";
import { snapFurniture, type SnapGuide } from "./furnitureSnap";
import { resizeFurniture, type ResizeHandle } from "./furnitureResize";
import {
  alignRotation,
  rotatedAngle,
  turnArrow,
  turnCursor,
} from "./furnitureRotation";
import { Studio, home } from "./studio";
import { inside, snapToWall, roomError, bounds } from "./geometry";
import { world } from "./interior";
import { isOutside, fullyOutside, canWait, locationError } from "./outside";
import { createItem, fmt, catalog } from "./catalog";
import { Icon } from "./common";
export type Tool = "select" | "pan" | "orbit" | "measure" | "rooms";
export interface Target {
  r: Room;
  i: Item;
}
export type Draft = Target & { dropped?: boolean };
export type MoveIntent = "edit" | "drag" | "rotate" | "external" | "confirm";
type Proposal = Target & {
  resize?: { handle: ResizeHandle; slide: Point };
  turn?: { angle: number; pointer: Point };
};
interface Props {
  outside: Room;
  tray: Tray;
  radius: boolean;
  park: (i: Item) => void;
  reopen: () => void;
  invalid: boolean;
  rooms: Room[];
  room: Room;
  wallView?: { az: number; room: Room };
  all: boolean;
  plan: boolean;
  sel?: string;
  draft?: Draft;
  tool: Tool;
  setTool: (t: Tool) => void;
  changePlan: (x: boolean) => void;
  pick: (r?: Room, i?: Item) => void;
  move: (r: Room, i: Item, intent?: MoveIntent) => void;
  moveRoom: (r: Room) => void;
  children: ReactNode;
  fail: (s: string) => void;
  exportRef: { current: (() => string) | null };
  onOpen: (r: Room) => void;
  onComplete: () => void;
  onCancel: () => void;
  onPreview: (target?: Target) => void;
}
type Gesture = {
  start: Point;
  mode: Tool | "item" | "wait";
  r?: Room;
  i?: Item;
  v: typeof home;
  origin: Point;
  moved?: boolean;
  handle?: ResizeHandle;
  turn?: { pivot: Point; from: Point; angle: number };
  pinch?: number;
};
const limit = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(v, hi));
const diff = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const length = (p: Point) => Math.hypot(p.x, p.y);
const dragThreshold = 4;
export function sized(kind: Kind, r: Room) {
  const item = createItem(kind);
  if (kind === "column") item.h = r.height;
  if (kind === "beam") {
    item.base = Math.max(0, r.height - item.h);
    item.w = Math.min(item.w, bounds(r.points).w);
  }
  return item;
}
function firstView(room: Room, all: boolean, plan: boolean) {
  if (plan) return home;
  if (all) return { ...home, elev: 57, az: 25 };
  const sink = room.items.find((i) => i.kind === "sinkUnit");
  if (sink) return { ...home, az: 32 - sink.angle, elev: 41 };
  const bed = room.items.find((i) => i.kind === "bed");
  if (bed) return { ...home, az: 46 - bed.angle, elev: 39 };
  return home;
}
export function Workspace({
  outside,
  tray,
  park,
  radius,
  reopen,
  invalid,
  rooms,
  room,
  wallView,
  all,
  plan,
  sel,
  draft,
  tool,
  setTool,
  changePlan,
  pick,
  move,
  moveRoom,
  children,
  fail,
  exportRef,
  onOpen,
  onComplete,
  onCancel,
  onPreview,
}: Props) {
  const root = useRef<HTMLDivElement>(null),
    base = useRef<HTMLCanvasElement>(null),
    turnHint = useRef<HTMLSpanElement>(null),
    over = useRef<HTMLCanvasElement>(null);
  const studio = useRef<Studio | null>(null),
    drag = useRef<Gesture | null>(null),
    lastHover = useRef<Point | undefined>(undefined),
    touches = useRef(new Map<number, Point>()),
    space = useRef(false);
  const tapped = useRef<{ id: string; time: number }>({ id: "", time: 0 });
  const fitView = firstView(room, all, plan);
  const [v, view] = useState(fitView),
    [measures, measure] = useState(true),
    [walls, toggle] = useState(true),
    [cut, setCut] = useState(true),
    [full, expand] = useState(false);
  const [ruler, setRuler] = useState<Point[]>([]),
    [support, supported] = useState(true);
  const [snapping, setSnapping] = useState(true);
  const [bypass, setBypass] = useState(false);
  const [stepped, setStepped] = useState(false);
  const [rawPreview, previewAt] = useState<Proposal>(),
    [moving, moveTo] = useState<Room>();
  const [dragKind, setKind] = useState<Item>();
  function align(
    target: Proposal,
    alt = false,
    shift = false,
  ): Target & { guide?: SnapGuide } {
    const { i, r, resize, turn } = target;
    if (turn) {
      const angle = alignRotation(turn.angle, snapping && !alt, shift);
      return { r, i: { ...i, angle } };
    }
    const scale = studio.current!.scale;
    if (resize)
      return {
        r,
        ...resizeFurniture(
          i,
          resize.handle,
          resize.slide,
          r,
          rooms,
          scale,
          snapping && !alt,
        ),
      };
    if (!snapping || alt) return target;
    const hit = snapFurniture(i, r, rooms, scale);
    return hit ? { r: target.r, ...hit } : target;
  }
  const preview = useMemo(
    () => rawPreview && align(rawPreview, bypass, stepped),
    [rawPreview, bypass, stepped, snapping, rooms],
  );
  const guide = preview?.guide;
  useLayoutEffect(() => {
    onPreview(preview);
  }, [preview, onPreview]);
  const active = preview || draft;
  const msg = moving
    ? roomError(moving, rooms)
    : active
      ? locationError(active.i, active.r, rooms)
      : null;
  const previewRoom = (r: Room) =>
    moving && moving.id === r.id
      ? moving
      : !active
        ? r
        : {
            ...r,
            items: [
              ...r.items.filter((i) => i.id !== active.i.id),
              ...(active.r.id === r.id ? [active.i] : []),
            ],
          };
  const visible = (all ? rooms : [room]).map(previewRoom);
  const focus = all ? "all" : room.id;
  function dockAt(e: PointerEvent<HTMLCanvasElement>) {
    const dock = root.current?.querySelector<HTMLElement>("[data-dock]");
    if (!dock) return false;
    const b = dock.getBoundingClientRect();
    const over =
      e.clientX >= b.left &&
      e.clientX <= b.right &&
      e.clientY >= b.top &&
      e.clientY <= b.bottom;
    dock.dataset.over = String(over);
    return over;
  }
  function endGesture() {
    const dock = root.current?.querySelector<HTMLElement>("[data-dock]");
    if (dock) delete dock.dataset.over;
    drag.current = null;
    lastHover.current = undefined;
    const el = over.current;
    if (el) el.style.cursor = "";
    if (turnHint.current) turnHint.current.hidden = true;
    for (const id of touches.current.keys())
      if (el?.hasPointerCapture(id)) el.releasePointerCapture(id);
    touches.current.clear();
    previewAt(undefined);
    moveTo(undefined);
  }
  useLayoutEffect(() => {
    const scene = new Studio(base.current!, over.current!);
    studio.current = scene;
    if (!scene.gl) {
      supported(false);
      changePlan(true);
    }

    const ro = new ResizeObserver(() => {
      scene.resize();
      if (lastHover.current) hover(lastHover.current);
    });
    ro.observe(root.current!);
    scene.resize();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (drag.current?.turn) return;
      const pt = local(e);
      view((old) => {
        const zoom = limit(old.zoom * Math.exp(-e.deltaY * 0.00165), 0.22, 6),
          k = zoom / old.zoom;
        return {
          ...old,
          zoom,
          dx: old.dx * k + (pt.x - scene.w / 2) * (1 - k),
          dy: old.dy * k + (pt.y - scene.h / 2) * (1 - k),
        };
      });
    };
    const el = over.current!;
    el.addEventListener("wheel", wheel, { passive: false });
    // A synthetic click after a touch can land on a newly opened inspector,
    // including the Delete action. The canvas handles all touches via pointer events.
    const cancelSyntheticClick = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchstart", cancelSyntheticClick, { passive: false });
    const key = (e: KeyboardEvent) => {
      if (e.type === "keydown" && drag.current?.turn) {
        // Do not let a shortcut edit or delete the original item while
        // the pointer is held, even before reaching the drag threshold.
        if (e.key !== "Shift" && e.key !== "Alt") e.preventDefault();
        if (e.key === "Escape") {
          endGesture();
          return;
        }
      }
      if (
        e.key.toLowerCase() === "f" &&
        !drag.current &&
        !e.metaKey &&
        !e.ctrlKey &&
        e.type === "keydown" &&
        !document.querySelector("dialog[open]") &&
        !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        view(
          firstView(scene.frame.rooms[0], scene.frame.all, scene.frame.plan),
        );
      if (e.key === "Alt") setBypass(e.type === "keydown");
      if (e.key === "Shift") setStepped(e.type === "keydown");
      if (e.code === "Space") {
        space.current = e.type === "keydown";
        if (lastHover.current) hover(lastHover.current);
      }
      if (e.key === "Escape" && e.type === "keydown") {
        expand(false);
        setRuler([]);
        endGesture();
      }
    };
    const blur = () => {
      space.current = false;
      setBypass(false);
      setStepped(false);
      endGesture();
    };
    window.addEventListener("blur", blur);
    document.addEventListener("keydown", key);
    document.addEventListener("keyup", key);
    return () => {
      ro.disconnect();
      scene.dispose();
      el.removeEventListener("touchstart", cancelSyntheticClick);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("blur", blur);
      document.removeEventListener("keydown", key);
      document.removeEventListener("keyup", key);
    };
  }, []);
  useLayoutEffect(() => {
    view(fitView);
  }, [focus, plan]);
  const waitingCount = useRef(outside.items.length);
  useLayoutEffect(() => {
    if (outside.items.length > waitingCount.current) {
      view((old) => ({ ...old, zoom: Math.min(old.zoom, 1), dx: 0, dy: 0 }));
    }
    waitingCount.current = outside.items.length;
  }, [outside.items.length]);
  // After adding a detail, face the edited wall on the next 3D view.
  useLayoutEffect(() => {
    if (wallView?.room === room && !all && !plan) {
      view({ ...home, az: wallView.az });
      toggle(true);
    }
  }, [wallView, plan, focus]);
  useLayoutEffect(() => {
    endGesture();
    setRuler([]);
  }, [focus, plan, tool]);
  useLayoutEffect(() => {
    const scene = studio.current!;
    scene.resize();
    exportRef.current = () => {
      const saved = scene.frame;
      scene.draw({
        ...saved,
        rooms: all ? rooms : [room],
        context: rooms,
        outside: undefined,
        fitItems: undefined,
        selected: undefined,
        handles: false,
        resizing: undefined,
        turning: undefined,
        guide: undefined,
        bad: undefined,
        fixed: undefined,
      });
      const png = scene.snapshot();
      scene.draw(saved);
      return png;
    };
    scene.draw({
      view: v,
      fixed: moving ? rooms : undefined,
      rooms: visible,
      outside: previewRoom(outside),
      fitItems: outside.items,
      context: all ? visible : rooms,
      plan: plan || !support,
      all,
      selected: active?.i.id ?? sel,
      handles: tool === "select" && !invalid && !preview,
      turning: rawPreview?.turn?.pointer,
      resizing: rawPreview?.resize && {
        start: rawPreview.i,
        handle: rawPreview.resize.handle,
      },
      positioning: !!active,
      guide,
      radius,
      bad: msg ? (moving?.id ?? active?.i.id) : undefined,
      measures,
      focus: room.id,
      showWalls: walls,
      cut: cut && all && rooms.length > 1 && walls,
      ruler,
    });
    // A keyboard command can change the selection under a stationary pointer.
    if (lastHover.current) hover(lastHover.current);
  }, [
    v,
    room,
    outside,
    all,
    rooms,
    plan,
    sel,
    measures,
    walls,
    cut,
    ruler,
    support,
    radius,
    active,
    moving,
    tool,
    invalid,
  ]);
  function local(e: { clientX: number; clientY: number }) {
    const rect = over.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function at(i: Item, pt: Point, source?: Room) {
    if (canWait(i)) {
      const worldItem = {
        ...i,
        x: source ? pt.x : Math.round(pt.x),
        y: source ? pt.y : Math.round(pt.y),
      };
      if (fullyOutside(worldItem, outside)) return { r: outside, i: worldItem };
    }
    const r =
      (all && rooms.find((r) => inside(pt, world(r)))) ||
      (source && !isOutside(source) ? source : room);
    const item = snapToWall(
      {
        ...i,
        x: source ? pt.x - r.x : Math.round(pt.x - r.x),
        y: source ? pt.y - r.y : Math.round(pt.y - r.y),
      },
      r,
    );
    return { r, i: item };
  }
  function draggedItem(
    i: Item,
    r: Room,
    slide: Point,
    handle?: ResizeHandle,
  ): Proposal {
    if (handle) return { r, i, resize: { handle, slide } };
    // Round the translation only. A fractional centre can be exactly flush
    // with a wall or separated from a neighbour by just a millimetre.
    return at(
      i,
      {
        x: r.x + i.x + Math.round(slide.x),
        y: r.y + i.y + Math.round(slide.y),
      },
      r,
    );
  }
  function turnItem(
    s: Studio,
    i: Item,
    r: Room,
    turn: NonNullable<Gesture["turn"]>,
    pt: Point,
  ): Proposal {
    const delta = diff(pt, turn.pivot);
    // Ignore the unstable bearing directly over the pivot. The pointer
    // and the projected centre are on the same plane, even in a tilted view.
    if (length(delta) > 4) {
      const world = s.floor(pt, i.base + i.h);
      turn.angle = rotatedAngle(
        i.angle,
        turn.from,
        diff(world, { x: r.x + i.x, y: r.y + i.y }),
      );
    }
    return { r, i, turn: { angle: turn.angle, pointer: pt } };
  }
  function hover(pt?: Point) {
    lastHover.current = pt;
    if (space.current) pt = undefined;
    const scene = studio.current!,
      canvas = over.current!,
      hint = turnHint.current!;
    const grip = pt && scene.handleAt(pt);
    canvas.style.cursor = grip?.cursor ?? "";
    const turning = grip && !grip.handle;
    const near = pt && !turning && scene.rotationHint(pt);
    hint.hidden = true;
    if (turning || near) {
      hint.hidden = false;
      hint.className = turning ? "turn-tip" : "turn-hint";
      hint.style.backgroundImage = near ? near.arrow : "";
      const x = near ? near.point.x : limit(pt!.x, 40, scene.w - 40);
      const y = near ? near.point.y : pt!.y + (pt!.y > scene.h - 52 ? -34 : 34);
      hint.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const s = studio.current!,
      pt = local(e),
      ground = s.floor(pt);
    if (touches.current.has(e.pointerId)) endGesture();
    lastHover.current = undefined;
    turnHint.current!.hidden = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, pt);
    if (touches.current.size >= 2) {
      e.currentTarget.style.cursor = "";
      const [a, b] = touches.current.values();
      drag.current = {
        mode: "pan",
        start: pt,
        v,
        origin: ground,
        pinch: Math.max(1, length(diff(a, b))),
      };
      previewAt(undefined);
      moveTo(undefined);
      return;
    }
    const grip =
      tool === "select" && !space.current && e.button === 0
        ? s.handleAt(pt, e.pointerType === "touch")
        : undefined;
    const hit = grip ?? s.hit(pt);
    e.currentTarget.style.cursor = grip?.cursor ?? "";
    const gi: Gesture = {
      mode: tool,
      start: pt,
      v,
      r:
        hit.room && isOutside(hit.room)
          ? outside
          : rooms.find((r) => r.id === hit.room?.id),
      i: hit.item,
      handle: grip?.handle,
      origin: ground,
    };
    if (e.button === 1 || space.current) gi.mode = "pan";
    else if (e.button === 2) gi.mode = plan ? "pan" : "orbit";
    else if (tool === "measure") {
      setRuler((old) => (old.length === 1 ? [...old, ground] : [ground]));
      return;
    } else if (tool === "rooms") {
      if (!gi.r || isOutside(gi.r)) gi.mode = "pan";
    } else if (tool === "select") {
      if (!gi.i || gi.i.locked || (draft && gi.i.id !== draft.i.id))
        gi.mode = "wait";
      else gi.mode = "item";
    }
    if (gi.mode === "item" && grip && !grip.handle) {
      const { item, room } = grip;
      const center = { x: item.x + room.x, y: item.y + room.y };
      const height = item.base + item.h;
      gi.turn = {
        pivot: s.project(center, height),
        from: diff(s.floor(pt, height), center),
        angle: item.angle,
      };
      setStepped(e.shiftKey);
      setBypass(e.altKey);
    }
    drag.current = gi;
  }
  function motion(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current,
      s = studio.current!,
      pt = local(e);
    if (!d || !touches.current.has(e.pointerId)) {
      if (!d && e.pointerType !== "touch") {
        hover(tool === "select" ? pt : undefined);
      }
      return;
    }
    if (
      e.pointerType !== "touch" &&
      (!e.buttons || (d.mode === "item" && !(e.buttons & 1)))
    ) {
      endGesture();
      return;
    }
    touches.current.set(e.pointerId, pt);
    if (d.pinch) {
      const [a, b] = touches.current.values();
      if (a && b)
        view({
          ...d.v,
          zoom: limit((d.v.zoom * length(diff(a, b))) / d.pinch, 0.22, 6),
        });
      return;
    }
    const delta = diff(pt, d.start);
    if (!d.moved && length(delta) < dragThreshold) return;
    d.moved = true;
    const slide = diff(s.floor(pt), d.origin);
    if (d.mode === "pan" || (d.mode === "wait" && plan))
      view({ ...d.v, dx: d.v.dx + delta.x, dy: d.v.dy + delta.y });
    else if (d.mode === "wait" || d.mode === "orbit")
      view({
        ...d.v,
        az: d.v.az - delta.x * 0.42,
        elev: limit(d.v.elev + delta.y * 0.35, 9, 90),
      });
    else if (d.mode === "item" && d.i && d.r) {
      if (d.turn)
        e.currentTarget.style.cursor = turnCursor(
          turnArrow(diff(pt, d.turn.pivot)),
        );
      previewAt(
        d.turn
          ? turnItem(s, d.i, d.r, d.turn, pt)
          : !d.handle && dockAt(e)
            ? undefined
            : draggedItem(d.i, d.r, slide, d.handle),
      );
    } else if (d.mode === "rooms" && d.r) {
      const original = d.r,
        shape = bounds(original.points);
      let x = Math.round(original.x + slide.x),
        y = Math.round(original.y + slide.y);
      const sn = 10 / s.scale;
      if (!e.altKey)
        for (const other of rooms.filter((r) => r.id !== original.id)) {
          const box = bounds(world(other));
          for (const a of [box.minX, box.maxX])
            for (const b of [shape.minX, shape.maxX])
              if (Math.abs(a - x - b) < sn) x = a - b;
          for (const a of [box.minY, box.maxY])
            for (const b of [shape.minY, shape.maxY])
              if (Math.abs(a - y - b) < sn) y = a - b;
        }
      moveTo({ ...original, x, y });
    }
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (!touches.current.has(e.pointerId)) return;
    const d = drag.current,
      s = studio.current!;
    const overDock = d?.mode === "item" && !d.handle && !d.turn && dockAt(e);
    endGesture();
    if (!d || d.pinch || e.type !== "pointerup" || e.button !== 0) return;
    const pt = local(e);
    if (d.moved || length(diff(pt, d.start)) >= dragThreshold) {
      if (d.mode === "item" && d.i && d.r) {
        if (overDock) {
          park(d.i);
          return;
        }
        // Release can precede React rendering the final pointermove.
        const target = align(
          d.turn
            ? turnItem(s, d.i, d.r, d.turn, pt)
            : draggedItem(d.i, d.r, diff(s.floor(pt), d.origin), d.handle),
          e.altKey,
          e.shiftKey,
        );
        if (d.turn && target.i.angle === d.i.angle) return;
        move(target.r, target.i, d.turn ? "rotate" : "drag");
      } else if (d.mode === "rooms" && moving) {
        if (msg) fail(msg);
        else moveRoom(moving);
      }
    } else if (d.mode === "item" || d.mode === "wait") {
      if (d.handle || d.turn) return;
      if (draft && d.i?.id === draft.i.id) reopen();
      else if (
        all &&
        e.pointerType === "touch" &&
        !draft &&
        d.r &&
        !isOutside(d.r) &&
        tapped.current.id === d.r.id &&
        performance.now() - tapped.current.time < 440
      ) {
        onOpen(d.r);
        tapped.current = { id: "", time: 0 };
      } else if (draft && !draft.dropped) {
        const a = align(at(draft.i, s.floor(pt), draft.r), e.altKey);
        move(a.r, a.i, "drag");
      } else if (!draft) {
        if (all && d.r && e.pointerType === "touch")
          tapped.current = { id: d.r.id, time: performance.now() };
        pick(
          d.r,
          all && plan && e.pointerType === "touch" && d.r && !isOutside(d.r)
            ? undefined
            : d.i,
        );
      }
    } else if (d.mode === "rooms" && d.r) pick(d.r);
  }
  function native(e: DragEvent, drop = false) {
    if (!e.dataTransfer.types.includes("application/forma")) return;
    e.preventDefault();
    const ground = studio.current!.floor(local(e));
    const kind = Array.from(e.dataTransfer.types)
      .find((m) => m.startsWith("application/forma-"))
      ?.slice(18);
    const type = catalog.find((c) => c.kind.toLowerCase() === kind)?.kind;
    const entry = e.dataTransfer.types.find((t) =>
      t.startsWith("application/forma-index-"),
    );
    const stored = entry
      ? tray.items[Number(entry.split("-").at(-1))]
      : undefined;
    if (
      stored &&
      drop &&
      e.dataTransfer.getData("application/forma-staged") !== stored.id
    )
      return;
    if (!stored && !type) return;
    const item = stored || dragKind || sized(type!, room);
    if (!dragKind) setKind(item);
    const raw = at(item, ground);
    if (drop) {
      const target = align(raw, e.altKey);
      move(target.r, target.i, "external");
      previewAt(undefined);
      setKind(undefined);
    } else previewAt(raw);
  }
  const title = guide
    ? guide.wall
      ? "Duvara hizalı"
      : (guide.kind === "ends"
          ? "Uçlar hizalı"
          : guide.kind === "edge"
            ? "Kenarlar hizalı"
            : "Tutturuldu") + " · 1 mm"
    : preview && isOutside(preview.r)
      ? "Plan dışında beklet"
      : tool === "measure"
        ? ruler.length === 0
          ? "İlk noktayı seçin"
          : ruler.length === 1
            ? "İkinci noktayı seçin"
            : "Yeni ölçüm için bir nokta seçin"
        : tool === "rooms"
          ? "Odaları sürükleyerek yerleştirin"
          : tool === "orbit"
            ? "Görüş açısını değiştirmek için sürükleyin"
            : tool === "pan"
              ? "Görünümü kaydırmak için sürükleyin"
              : draft
                ? draft.dropped
                  ? "Eşyayı sürükleyin veya konumu onaylayın"
                  : "Taşıyın veya zeminde bir yer seçin"
                : "";
  const rot = (deg: number) =>
    view({
      ...v,
      az: (v.az + deg) % 360,
      elev: v.elev > 83 ? home.elev : v.elev,
    });
  return (
    <div className={"workspace " + (full ? "full " : "") + tool} ref={root}>
      <canvas ref={base} aria-hidden="true" />
      <canvas
        ref={over}
        data-testid="scene"
        aria-label={plan ? "2B kat planı" : "3B oda görünümü"}
        onPointerDown={down}
        onPointerMove={motion}
        onPointerLeave={() => {
          if (!drag.current) hover();
        }}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onContextMenu={(e) => e.preventDefault()}
        onDragOver={(e) => native(e)}
        onDrop={(e) => native(e, true)}
        onDragLeave={() => {
          previewAt(undefined);
          setKind(undefined);
        }}
        onDoubleClick={(e) => {
          if (all && tool === "select" && !draft) {
            const r = studio.current!.hit(local(e)).room;
            if (r && !isOutside(r)) onOpen(r);
          }
        }}
      />
      <span ref={turnHint} hidden aria-hidden="true">
        Döndür
      </span>
      {children}
      <Staging
        {...tray}
        slide={(item, point, finish) => {
          if (!point) {
            previewAt(undefined);
            return;
          }
          const scene = studio.current!;
          const pos = local(point);
          const outside =
            pos.x < 0 || pos.x > scene.w || pos.y < 0 || pos.y > scene.h;
          const raw = at(item, scene.floor(pos));
          if (!finish) {
            previewAt(outside ? undefined : raw);
            return;
          }
          previewAt(undefined);
          if (outside) return;
          const target = align(raw, bypass);
          move(target.r, target.i, "external");
        }}
      />
      <div className="float top-right">
        <button
          className={"text-tool " + (measures ? "checked" : "")}
          onClick={() => measure(!measures)}
          aria-pressed={measures}
          title="Oda ölçülerini göster veya gizle"
        >
          <Ruler />
          <span>Ölçüler</span>
        </button>
        {!plan && (
          <>
            <i />
            {all && rooms.length > 1 && walls && (
              <Icon
                icon={PanelsTopLeft}
                active={cut}
                label={cut ? "İç duvarları yükselt" : "İç duvarları alçalt"}
                action={() => setCut(!cut)}
              />
            )}
            <Icon
              label={walls ? "Duvarları gizle" : "Duvarları göster"}
              action={() => toggle(!walls)}
              icon={walls ? Eye : EyeOff}
            />
          </>
        )}
        <i />
        <Icon
          label={full ? "Tam ekrandan çık" : "Tam ekran"}
          icon={full ? Minimize : Maximize}
          action={() => expand(!full)}
        />
      </div>
      {!plan && (
        <div className="orbit-ui">
          <Icon label="Sola döndür" icon={RotateCcw} action={() => rot(-45)} />
          <button
            className="compass"
            onClick={() =>
              view({
                ...v,
                elev: v.elev === 90 ? home.elev : 90,
                az: v.elev === 90 ? home.az : 0,
              })
            }
            title={v.elev === 90 ? "Perspektife dön" : "Tam üstten bak"}
            aria-label={v.elev === 90 ? "Perspektife dön" : "Tam üstten bak"}
          >
            <svg
              viewBox="0 0 56 56"
              style={{ transform: "rotate(" + v.az + "deg)" }}
            >
              <circle cx="28" cy="28" r="26" fill="white" stroke="#dbdbda" />
              <path fill="#e95e2f" d="M28 11 35 30 28 27 21 30Z" />
              <path fill="#a0a4a7" d="M28 45 21 30 28 27 35 30Z" />
            </svg>
          </button>
          <Icon label="Sağa döndür" icon={RotateCw} action={() => rot(45)} />
        </div>
      )}
      <div className="float bottom-tools">
        <Icon
          label="Seç ve taşı (V)"
          icon={MousePointer2}
          active={tool === "select"}
          action={() => setTool("select")}
        />
        <Icon
          label="Kaydır (H)"
          icon={Hand}
          active={tool === "pan"}
          action={() => setTool("pan")}
        />
        {!plan && (
          <Icon
            label="Görünümü döndür (O)"
            icon={Rotate3D}
            active={tool === "orbit"}
            action={() => setTool("orbit")}
          />
        )}
        {all && plan && (
          <Icon
            label="Odaları taşı"
            icon={Move}
            active={tool === "rooms"}
            action={() => setTool("rooms")}
          />
        )}
        <i />
        <Icon
          label="Mesafe ölç (M)"
          icon={Ruler}
          active={tool === "measure"}
          action={() => setTool("measure")}
        />
        <Icon
          label="Eşyaları birbirine tuttur"
          icon={Magnet}
          active={snapping && !bypass}
          action={() => setSnapping(!snapping)}
        />
        {full && (
          <Icon
            label={plan ? "3B Görünüm" : "2B Plan"}
            icon={Box}
            action={() => changePlan(!plan)}
          />
        )}
      </div>
      <div className="float zoom">
        <Icon
          label="Uzaklaştır"
          icon={Minus}
          action={() => view({ ...v, zoom: limit(v.zoom / 1.2, 0.22, 6) })}
        />
        <button
          className="percent"
          title="Yakınlaştırmayı sıfırla"
          onClick={() => view({ ...v, zoom: 1, dx: 0, dy: 0 })}
        >
          %{Math.round(v.zoom * 100)}
        </button>
        <Icon
          label="Yakınlaştır"
          icon={Plus}
          action={() => view({ ...v, zoom: limit(v.zoom * 1.2, 0.22, 6) })}
        />
        <i />
        <Icon
          label="Ekrana sığdır (F)"
          icon={Scan}
          action={() => view(fitView)}
        />
      </div>
      {(title || msg || !support) && (
        <div
          role="status"
          className={"notice " + (msg ? "warning" : guide ? "snap-notice" : "")}
        >
          {guide && <Magnet size={15} />}
          {msg && <TriangleAlert size={16} />}
          <span>{msg || title || "WebGL kullanılamıyor. 2B plan açık."}</span>
          {draft && !preview && (
            <>
              <Icon
                extra="mobileonly"
                label="Ölçüleri düzenle"
                icon={Pencil}
                action={reopen}
              />
              <Icon label="İptal" icon={X} action={onCancel} />
              <Icon
                label="Yerleşimi onayla"
                icon={Check}
                action={onComplete}
                disabled={!!msg || invalid}
              />
            </>
          )}
          {tool !== "select" && !draft && (
            <Icon
              label="Aracı kapat"
              icon={X}
              action={() => setTool("select")}
            />
          )}
        </div>
      )}
      {moving && (
        <div className="float moving-info">
          {moving.name} · X {fmt(moving.x)} / Y {fmt(moving.y)} cm
        </div>
      )}
    </div>
  );
}
