import { sizeLabel, isCircular, dimensions } from "./measurements";
import type { SnapGuide } from "./furnitureSnap";
import type { ResizeHandle } from "./furnitureResize";
import { drawGrips, gripAt, rotationHintAt, type Grip } from "./resizeHandles";
import { isDining } from "./dining";
import { drawDining } from "./diningSymbol";
import { drawExtra } from "./extraSymbols";
import { isRug } from "./geometry";
import { planSection } from "./section";
import * as T from "three";
import { bounds, footprint, inside, isWall, flush } from "./geometry";
import type { Item, Point, Room } from "./types";
import { edges, world, lights, remove, roomShape, rad } from "./interior";
import { meters, fmt } from "./catalog";
import {
  planFloor,
  roomBadge,
  furniture,
  perimeter,
  isEntry,
} from "./planSymbols";
import { makeModel } from "./models";
import { sharedDoors } from "./geometry";

export type View = {
  zoom: number;
  az: number;
  elev: number;
  dx: number;
  dy: number;
};
export const home: View = { zoom: 1, az: 34, elev: 35, dx: 0, dy: 0 };
export type Frame = {
  cut?: boolean;
  compactPreview?: boolean;
  context?: Room[];
  fixed?: Room[];
  rooms: Room[];
  outside?: Room;
  fitItems?: Item[];
  plan: boolean;
  all: boolean;
  selected?: string;
  positioning?: boolean;
  handles?: boolean;
  resizing?: { start: Item; handle: ResizeHandle };
  turning?: Point;
  guide?: SnapGuide;
  radius?: boolean;
  bad?: string;
  measures: boolean;
  view: View;
  focus: string;
  showWalls: boolean;
  ruler: Point[];
};
const add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y });
function outline(g: CanvasRenderingContext2D, pts: Point[]) {
  g.beginPath();
  pts.forEach((p, j) => (j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
}
function line(g: CanvasRenderingContext2D, a: Point, b: Point) {
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.stroke();
}
const vec = (p: Point, h = 0) => new T.Vector3(p.x, h, p.y);
type Cached = { key: string; obj: T.Group };
export class Studio {
  gl?: T.WebGLRenderer;
  scene = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 50000);
  light = lights(this.scene);
  cache = new Map<string, Cached>();
  ray = new T.Raycaster();
  scale = 1;
  w = 0;
  h = 0;
  g: CanvasRenderingContext2D;
  frame!: Frame;
  occupied: Point[] = [];
  private grips: Grip[] = [];
  constructor(
    public canvas: HTMLCanvasElement,
    public overlay: HTMLCanvasElement,
  ) {
    this.g = overlay.getContext("2d")!;
    try {
      this.gl = new T.WebGLRenderer({
        antialias: true,
        alpha: true,
        canvas,
        preserveDrawingBuffer: true,
      });
      this.gl.setPixelRatio(Math.min(2, Math.max(1.4, devicePixelRatio)));
      this.gl.shadowMap.enabled = true;
      this.gl.shadowMap.type = T.PCFShadowMap;
    } catch {
      this.gl = undefined;
    }
  }
  dispose() {
    for (const { obj } of this.cache.values()) remove(obj);
    this.cache.clear();
    this.light.shadow.dispose();
    this.gl?.dispose();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.gl?.setSize(w, h, false);
    const dpr = Math.min(2, Math.max(1.5, devicePixelRatio));
    this.overlay.width = Math.round(w * dpr);
    this.overlay.height = Math.round(h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.frame) this.draw(this.frame);
  }
  project(p: Point, height = 0) {
    const v = vec(p, height).project(this.cam);
    return { x: ((1 + v.x) * this.w) / 2, y: ((1 - v.y) * this.h) / 2 };
  }
  getRay(p: Point) {
    this.ray.setFromCamera(
      new T.Vector2((p.x * 2) / this.w - 1, 1 - (p.y * 2) / this.h),
      this.cam,
    );
    return this.ray;
  }
  floor(p: Point, height = 0): Point {
    const v = this.getRay(p).ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -height),
      new T.Vector3(),
    )!;
    return { x: v.x, y: v.z };
  }
  handleAt(p: Point, touch = false) {
    return gripAt(this.grips, p, touch);
  }
  rotationHint(p: Point) {
    return rotationHintAt(this.grips, p);
  }
  hit(p: Point) {
    const { rooms, plan, positioning, selected, outside } = this.frame,
      ground = this.floor(p);
    const room = rooms.find((r) => inside(ground, world(r)));
    // The pending object can overlap a taller object or sit beyond the
    // perimeter. Allow it to be picked back up there, even outside any room.
    if (positioning && selected) {
      if (plan) {
        for (const owner of outside ? [...rooms, outside] : rooms) {
          const item = owner.items.find((i) => i.id === selected);
          if (
            item &&
            inside(
              { x: ground.x - owner.x, y: ground.y - owner.y },
              footprint(item),
            )
          )
            return { room: owner, item };
        }
      } else {
        const obj = this.cache.get(selected)?.obj;
        if (obj?.visible && this.getRay(p).intersectObject(obj).length)
          return {
            room: obj.userData.room as Room,
            item: obj.userData.item as Item,
          };
      }
    }
    if (plan && outside) {
      const item = outside.items.find((i) => inside(ground, footprint(i)));
      if (item) return { room: outside, item };
    }
    if (!plan) {
      const targets = [...this.cache.values()]
        .map((v) => v.obj)
        .filter((o) => o.visible && o.userData.item);
      const hits = this.getRay(p).intersectObjects(targets);
      if (hits.length) {
        let o = hits[0].object;
        while (o.parent && !o.userData.item) o = o.parent;
        if (o.userData.item)
          return {
            room: o.userData.room as Room,
            item: o.userData.item as Item,
          };
      }
    } else if (room) {
      // The footprint is the symbol in plan view. In 3D the space between
      // table legs or below an overhead beam must stay available for orbit.
      const pt = { x: ground.x - room.x, y: ground.y - room.y };
      const item = [...room.items]
        .sort((a, b) => b.base + b.h - (a.base + a.h))
        .find((i) => inside(pt, footprint(i)));
      return { room, item };
    }
    return { room, item: undefined };
  }
  draw(f: Frame) {
    this.frame = f;
    const { view: v, rooms, plan, all, selected, bad, measures } = f;
    if (!this.w || !rooms.length) return;
    const { w, h, g } = this;
    const vx = plan ? 0 : Math.sin(rad(v.az)),
      vy = plan ? 1 : Math.cos(rad(v.az)),
      el = plan ? Math.PI / 2 : rad(v.elev),
      top = plan || v.elev > 83 || !f.showWalls;
    const baseRooms = f.fixed || rooms,
      points = baseRooms.flatMap(world),
      b = bounds(points),
      center = { x: b.minX + b.w / 2, y: b.minY + b.d / 2 };
    const cam = this.cam,
      focus = vec(center);
    cam.up.set(-vx * Math.sin(el), Math.cos(el), -vy * Math.sin(el));
    cam.position
      .copy(focus)
      .addScaledVector(
        new T.Vector3(vx * Math.cos(el), Math.sin(el), vy * Math.cos(el)),
        20000,
      );
    cam.lookAt(focus);
    cam.updateMatrixWorld();
    const projected = baseRooms.flatMap((r) =>
      world(r).flatMap((p) =>
        [0, top ? 0 : r.height].map((h) => {
          const t = vec(p, h).applyMatrix4(cam.matrixWorldInverse);
          return { x: t.x, y: t.y };
        }),
      ),
    );
    const around = [
      { x: b.minX, y: b.minY },
      { x: b.maxX, y: b.minY },
      { x: b.maxX, y: b.maxY },
      { x: b.minX, y: b.maxY },
    ];
    if (all && measures)
      for (const p of around) {
        const t = vec(p).applyMatrix4(cam.matrixWorldInverse);
        projected.push({ x: t.x, y: t.y });
      }
    // Only committed objects affect the frame. Pulling a draft across the
    // perimeter must never move the camera underneath the pointer.
    for (const i of f.fitItems ?? []) {
      for (const p of footprint(i))
        for (const h of [i.base, i.base + i.h]) {
          const t = vec(p, h).applyMatrix4(cam.matrixWorldInverse);
          projected.push({ x: t.x, y: t.y });
        }
    }
    const ext = bounds(projected);
    const compact = w < 540,
      pad = f.compactPreview ? 12 : compact ? 39 : 67,
      padY = f.compactPreview
        ? 32
        : h < 510
          ? 112
          : compact
            ? 174
            : plan && measures
              ? 238
              : all
                ? 220
                : 201;
    const s = (this.scale =
      Math.max(
        0.0001,
        Math.min((w - pad * 2) / (ext.w + 26), (h - padY) / (ext.d + 26)),
      ) * v.zoom);
    const cx = ext.minX + ext.w / 2 - v.dx / s,
      cy = ext.minY + ext.d / 2 + (v.dy - (measures && !plan ? 10 : 0)) / s;
    cam.left = cx - w / (2 * s);
    cam.right = cx + w / (2 * s);
    cam.top = cy + h / (2 * s);
    cam.bottom = cy - h / (2 * s);
    cam.updateProjectionMatrix();
    this.canvas.style.visibility = plan ? "hidden" : "visible";
    g.clearRect(0, 0, w, h);
    this.occupied = [];
    this.grips = [];
    const live = new Set<string>();
    const get = (id: string, key: string, create: () => T.Group) => {
      live.add(id);
      let entry = this.cache.get(id);
      if (!entry || entry.key !== key) {
        if (entry) remove(entry.obj);
        entry = { key, obj: create() };
        this.cache.set(id, entry);
        this.scene.add(entry.obj);
      }
      return entry.obj;
    };
    const marks: (() => void)[] = [];
    const thresholds: (() => void)[] = [];
    const faces = rooms.map((r) => sharedDoors(r, f.context ?? rooms));
    const shared = new Set(faces.flat().map((entry) => entry.door.id));

    // First composite all floors, then draw the common wall once at full width.
    if (plan)
      for (const r of rooms) {
        planFloor(
          g,
          r,
          world(r).map((p) => this.project(p)),
          s,
        );
      }
    const layers = f.outside?.items.length ? [...rooms, f.outside] : rooms;
    for (const r of layers) {
      const outside = r === f.outside;
      const pts = world(r);
      const linked = outside ? [] : faces[rooms.indexOf(r)];
      const section =
        !outside && all && f.cut && !plan && !top
          ? planSection(
              r,
              rooms,
              linked.map((l) => l.face),
            )
          : undefined;
      if (!outside && !plan) {
        const house = get(
          r.id,
          JSON.stringify([
            r.points,
            r.wall,
            r.floor,
            r.finish,
            r.height,
            all,
            section?.walls,
          ]),
          () => roomShape(r, all, section?.walls),
        );
        house.userData.day.update(r);
        house.position.set(r.x, 0, r.y);
        house.children.forEach((o) => o.userData.update?.(vx, vy, top));
      } else if (!outside) {
        outline(
          g,
          pts.map((p) => this.project(p)),
        );
        g.lineJoin = "round";
        g.lineWidth = Math.max(3, Math.min(14, 9 * s));
        g.strokeStyle =
          bad === r.id
            ? "#dc2820"
            : all && f.fixed && f.focus === r.id
              ? "#108750"
              : "#4b4a46";
        g.stroke();
      }
      const items = [...r.items].sort((a, b) => {
        if (plan && bad && (a.id === bad || b.id === bad))
          return a.id === bad ? 1 : -1;
        return a.base + a.h - b.base - b.h;
      });
      for (const i of items) {
        const err = bad === i.id,
          active = selected === i.id || err;
        if (!plan) {
          // Reuse the original mesh while pulling a handle. Rebuild the
          // detailed model once when the pointer is released.
          const source = f.resizing?.start.id === i.id ? f.resizing.start : i;
          const obj = get(
            i.id,
            [
              i.kind,
              i.color,
              source.w,
              source.d,
              i.h,
              i.doors,
              i.counter,
              i.decor,
              JSON.stringify(i.parts),
              i.topMaterial,
              i.legMaterial,
            ].join(","),
            () => makeModel(source, source.decor),
          );
          obj.scale.set(i.w / source.w, 1, i.d / source.d);
          if (!outside && isRug(i.kind))
            obj.traverse((o) => {
              if (o instanceof T.Mesh)
                this.cache.get(r.id)!.obj.userData.day.bind(o.material);
            });
          obj.userData.item = i;
          obj.userData.room = r;
          obj.position.set(
            i.x + r.x,
            i.base + (isRug(i.kind) ? 0.14 : 0),
            i.y + r.y,
          );
          obj.rotation.y = -rad(i.angle);
          const mounted =
            !outside && i.kind === "cabinet" && i.base > 100 && flush(i, r);
          const cut =
            (isWall(i.kind) ||
              mounted ||
              (i.kind === "beam" && !top && flush(i, r))) &&
            (top ||
              -Math.sin(rad(i.angle)) * vx + Math.cos(rad(i.angle)) * vy <
                0.01);
          const sliced =
            section &&
            (mounted || isWall(i.kind) || i.kind === "beam") &&
            section.clipped(i);
          obj.visible = (!cut && !sliced) || active || v.elev > 83;
          if (
            !obj.visible &&
            !mounted &&
            !sliced &&
            !f.compactPreview &&
            !shared.has(i.id)
          )
            this.floorMark(i, r, false, false, true);
        } else if (i.kind === "door")
          thresholds.push(() => this.doorSymbol(i, r, true));
        else this.symbol(i, r);
        if (active) marks.push(() => this.floorMark(i, r, err, true, false));
      }
      if (outside) continue;
      for (const { owner, door, face } of linked) {
        if (section?.clipped(face)) continue;
        if (plan) {
          if (!all) thresholds.push(() => this.doorSymbol(face, r, false));
          continue;
        }
        const facing =
          -Math.sin(rad(face.angle)) * vx + Math.cos(rad(face.angle)) * vy;
        // Render the inside finish of the same doorway on the visible wall.
        // A single-room camera must not move items in a hidden room.
        if ((top || facing < 0.01) && !(v.elev > 83 && !all)) {
          if (!all) this.floorMark(face, r, false, false, true);
          continue;
        }
        const reverse = get(
          "reverse:" + door.id,
          [door.w, door.d, door.h, door.color, JSON.stringify(door.parts)].join(
            ",",
          ),
          () => makeModel(face, false),
        );
        reverse.userData.item = all ? door : undefined;
        reverse.userData.room = owner;
        reverse.position.set(r.x + face.x, face.base, r.y + face.y);
        reverse.rotation.y = -rad(face.angle);
        reverse.scale.x = -1;
      }
      if (all && plan && !selected)
        roomBadge(g, r, s, this.project(r), rooms.indexOf(r), bad === r.id);
      if (measures && !all) this.dimensions(pts, vx, vy, plan, all);
    }
    thresholds.forEach((draw) => draw());
    if (
      measures &&
      all &&
      (!plan || !perimeter(g, rooms, around, this.project(around[0]), s, w, h))
    )
      this.dimensions(around, vx, vy, plan, false);
    if (!plan && this.gl) {
      for (const [id, { obj }] of this.cache)
        if (!live.has(id)) {
          remove(obj);
          this.cache.delete(id);
        }
      const dist = Math.max(400, Math.hypot(b.w, b.d)),
        sun = this.light;
      sun.target.position.copy(focus);
      sun.position
        .copy(focus)
        .addScaledVector(new T.Vector3(0.59, 1, 0.44), dist);
      const span = dist * 0.74;
      Object.assign(sun.shadow.camera, {
        left: -span,
        right: span,
        top: span,
        bottom: -span,
        far: dist * 3,
      });
      sun.shadow.camera.updateProjectionMatrix();
      this.gl.render(this.scene, cam);
    }
    marks.forEach((fn) => fn());
    if (f.guide && !bad) this.drawSnap(f.guide);
    const [a, c] = f.ruler;
    if (a) {
      g.save();
      g.strokeStyle = "#df5320";
      g.fillStyle = "#df5320";
      g.lineWidth = 2;
      if (c) {
        const p = this.project(a),
          q = this.project(c);
        line(g, p, q);
        this.label(
          { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - 18 },
          meters(Math.hypot(a.x - c.x, a.y - c.y)),
          0,
          "#c8400d",
        );
      }
      for (const pt of f.ruler) {
        const p = this.project(pt);
        g.beginPath();
        g.arc(p.x, p.y, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
  label(p: Point, text: string, a = 0, color = "#50535a") {
    this.occupied.push(p);
    const g = this.g;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(a);
    g.font = '600 12px "Inter Variable", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    const w = g.measureText(text).width + 16;
    g.beginPath();
    g.roundRect(-w / 2, -11, w, 22, 6);
    g.fillStyle = "rgba(255,255,255,.96)";
    g.fill();
    g.strokeStyle = "#00000010";
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = color;
    g.fillText(text, 0, 0.5);
    g.restore();
  }
  dimensions(
    pts: Point[],
    vx: number,
    vy: number,
    plan: boolean,
    all: boolean,
  ) {
    const g = this.g;
    const labels: (() => void)[] = [];
    const segments = edges(pts);
    // Resolve the long runs first. A recess can have several dimension
    // strings competing for the same corner, particularly on a small plan.
    const labelsAt: { x: number; y: number; rx: number; ry: number }[] = [];
    const order = [...segments.entries()].sort((a, b) => b[1].len - a[1].len);
    for (const [idx, { p, q, nx, ny, len }] of order) {
      if (!plan && nx * vx + ny * vy <= 0.02) continue;
      const a = this.project(p),
        b = this.project(q);
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      if (L < 36) continue;
      const dx = (b.x - a.x) / L,
        dy = (b.y - a.y) / L;
      const outside = this.project({ x: p.x + nx, y: p.y + ny });
      const sign = (outside.x - a.x) * dy - (outside.y - a.y) * dx > 0 ? 1 : -1;
      const offset = (v: Point, t: number) => ({
        x: v.x + dy * sign * t,
        y: v.y - dx * sign * t,
      });
      const space = all
        ? 18
        : this.w < 540
          ? 24
          : this.h < 510
            ? 19
            : plan
              ? 30
              : 36;
      const angle = Math.atan2(dy, dx);
      const before = segments[(idx + segments.length - 1) % segments.length].p,
        after = segments[(idx + 1) % segments.length].q;
      const innerStart = (before.x - p.x) * nx + (before.y - p.y) * ny > 0.001;
      const innerEnd = (after.x - q.x) * nx + (after.y - q.y) * ny > 0.001;
      const slide =
        (Number(innerStart) - Number(innerEnd)) *
        Math.min(L * 0.23, space * 0.63);
      const middle = {
        x: (a.x + b.x) / 2 + dx * slide,
        y: (a.y + b.y) / 2 + dy * slide,
      };
      const text = len < 100 ? fmt(len, 1) + " cm" : meters(len);
      g.save();
      g.font = '600 12px "Inter Variable", sans-serif';
      const half = g.measureText(text).width / 2 + 8;
      const rx = Math.abs(dx) * half + Math.abs(dy) * 11,
        ry = Math.abs(dy) * half + Math.abs(dx) * 11;
      const choices =
        plan && L < 105 && innerStart !== innerEnd
          ? [-22, space, space + 26, -48]
          : [space, space + 26, -space, space + 52];
      const distance = choices.find((t) => {
        const c = offset(middle, t);
        return (
          c.x >= rx &&
          c.x <= this.w - rx &&
          c.y >= ry &&
          c.y <= this.h - ry &&
          labelsAt.every(
            (d) =>
              Math.abs(d.x - c.x) >= d.rx + rx + 3 ||
              Math.abs(d.y - c.y) >= d.ry + ry + 3,
          )
        );
      });
      if (distance === undefined) {
        g.restore();
        continue;
      }
      const pos = offset(middle, distance);
      labelsAt.push({ ...pos, rx, ry });
      g.strokeStyle = "#858584";
      g.lineWidth = 1;
      line(g, offset(a, distance), offset(b, distance));
      for (const end of [a, b])
        line(g, offset(end, distance - 9), offset(end, distance + 7));
      labels.push(() =>
        this.label(
          pos,
          text,
          angle > Math.PI / 2
            ? angle - Math.PI
            : angle < -Math.PI / 2
              ? angle + Math.PI
              : angle,
        ),
      );
      g.restore();
    }
    labels.forEach((draw) => draw());
  }
  // Project the join at its actual height, even with a tilted camera.
  private drawSnap(guide: SnapGuide) {
    const g = this.g;
    const a = this.project(guide.a, guide.height);
    const b = this.project(guide.b, guide.height);
    const dots = guide.kind === "point" ? [a] : [a, b];
    g.save();
    g.lineCap = "round";
    for (const rim of [true, false]) {
      g.strokeStyle = rim ? "#ffffff" : "#087455";
      g.lineWidth = rim ? 5.5 : 2.6;
      line(g, a, b);
    }
    for (const p of dots) {
      g.fillStyle = "#087455";
      g.strokeStyle = "#fff";
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(p.x, p.y, guide.kind === "edge" ? 3.3 : 5, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
    }
    g.restore();
  }
  floorMark(i: Item, r: Room, err: boolean, active: boolean, wall: boolean) {
    const shape = footprint(i).map((pt) => add(pt, r));
    const at = (h: number) => shape.map((p) => this.project(p, h));
    const pts = at(wall ? 4 : i.base + 0.5),
      g = this.g;
    const color = err ? "#d82020" : active ? "#108750" : "#8f7460";
    const upper = at(i.base + i.h);
    const raised =
      active && !this.frame.plan && Math.abs(upper[0].y - pts[0].y) > 12;
    const count = pts.length;
    const rear = (j: number) => pts[(j + 1) % count].x > pts[j].x;
    g.save();
    g.lineJoin = "round";
    g.lineCap = "round";
    outline(g, pts);
    g.fillStyle = color + (err ? "48" : active ? "0a" : "50");
    g.fill();
    for (const rim of active ? [true, false] : [false]) {
      g.strokeStyle = rim ? "#ffffffd6" : color;
      g.lineWidth = rim ? 4 : active ? 1.9 : 1;
      if (!raised) {
        g.stroke();
        continue;
      }
      for (let j = 0; j < count; j++) {
        const back = rear(j);
        if (back && rim) continue;
        g.save();
        if (back) {
          g.setLineDash([3, 5]);
          g.globalAlpha = 0.47;
          g.lineWidth = 1.2;
        }
        line(g, pts[j], pts[(j + 1) % count]);
        g.restore();
      }
    }
    if (active) {
      if (raised) {
        // Use the scene camera to connect the volume to its floor projection.
        const ground = i.base > 5 ? at(0) : pts;
        const corners =
          count <= 6
            ? pts.map((_, j) => j)
            : [0, 1, 2, 3].map((n) => {
                const dir = (n * Math.PI) / 2;
                const score = (p: Point) =>
                  p.x * Math.cos(dir) + p.y * Math.sin(dir);
                return pts.reduce(
                  (best, p, j) => (score(p) > score(pts[best]) ? j : best),
                  0,
                );
              });
        g.save();
        g.setLineDash([3, 4]);
        g.lineWidth = 1.2;
        g.strokeStyle = color + "a0";
        if (ground !== pts) {
          outline(g, ground);
          g.stroke();
        }
        for (const j of corners) {
          g.globalAlpha = rear(j) && rear((j + count - 1) % count) ? 0.4 : 1;
          line(g, ground[j], upper[j]);
        }
        g.globalAlpha = 1;
        g.setLineDash([]);
        g.strokeStyle = color;
        g.lineWidth = 2;
        for (const j of corners) {
          const q = upper[j];
          for (const k of [-1, 1]) {
            const offset = count > 8 ? Math.max(1, Math.round(count / 12)) : 1;
            const end = upper[(j + offset * k + count) % count];
            const dx = end.x - q.x,
              dy = end.y - q.y,
              l = Math.min(0.45, 10 / Math.max(1, Math.hypot(dx, dy)));
            line(g, q, { x: q.x + l * dx, y: q.y + l * dy });
          }
          line(g, q, { x: q.x, y: q.y + Math.min(8, (pts[j].y - q.y) / 3) });
        }
        g.restore();
      }
      const turning = this.frame.turning;
      if (this.frame.positioning) {
        const center = this.project(add(i, r), i.base + (turning ? i.h : 0.5));
        if (turning) {
          g.save();
          g.strokeStyle = "#ffffffcd";
          g.lineWidth = 3.5;
          line(g, center, turning);
          g.strokeStyle = color;
          g.lineWidth = 1.75;
          g.setLineDash([4, 4]);
          line(g, center, turning);
          g.restore();
        }
        g.beginPath();
        g.arc(center.x, center.y, turning ? 5 : 4, 0, Math.PI * 2);
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = "white";
        g.lineWidth = 1.6;
        g.stroke();
      }
      const box = bounds(raised ? [...pts, ...upper] : pts);
      if (isCircular(i) && !turning) {
        const size = dimensions(i, i.kind === "roundDining");
        const h = i.base + (i.kind === "plant" ? 0 : size.h);
        const a = this.project(add(i, r), h);
        const angle = this.frame.plan ? 0 : -rad(this.frame.view.az);
        const edge = this.project(
          add(
            {
              x: i.x + (size.w / 2) * Math.cos(angle),
              y: i.y + (size.w / 2) * Math.sin(angle),
            },
            r,
          ),
          h,
        );
        if (Math.hypot(a.x - edge.x, a.y - edge.y) > 24) {
          g.strokeStyle = "#ffffffce";
          g.lineWidth = 3.5;
          const from = this.frame.radius
            ? a
            : { x: a.x * 2 - edge.x, y: a.y * 2 - edge.y };
          line(g, from, edge);
          g.strokeStyle = color;
          g.lineWidth = 1.6;
          line(g, from, edge);
          for (const p of [from, edge]) {
            g.beginPath();
            g.arc(p.x, p.y, 3, 0, Math.PI * 2);
            g.fillStyle = color;
            g.fill();
            g.strokeStyle = "#fff";
            g.lineWidth = 1;
            g.stroke();
          }
        }
      }
      const text = turning
        ? fmt(i.angle, 1) + "°"
        : sizeLabel(i, raised || i.kind === "roundDining", this.frame.radius);
      const pad = Math.min(this.w / 2, Math.max(64, 4 * text.length + 12));
      const x = Math.max(pad, Math.min(this.w - pad, box.minX + box.w / 2));
      const layers = this.frame.outside
        ? [...this.frame.rooms, this.frame.outside]
        : this.frame.rooms;
      const obstacles = layers.flatMap((room) =>
        room.items.flatMap((other) => {
          if (
            other.id === i.id ||
            isRug(other.kind) ||
            isWall(other.kind) ||
            other.kind === "beam"
          )
            return [];
          const base = footprint(other).map((pt) => add(pt, room));
          const otherBox = bounds(
            base.flatMap((p) => [
              this.project(p, other.base),
              this.project(p, other.base + other.h),
            ]),
          );
          return otherBox.maxX < x - pad || otherBox.minX > x + pad
            ? []
            : [otherBox];
        }),
      );
      // Small objects have offset handles. Also keep the label clear of the
      // staging button, including its mobile icon and counter.
      const offset = Math.max(22, 39 - box.d / 2);
      const bottom = x + pad > this.w - 200 ? this.h - 145 : this.h - 78;
      const candidates = [
        box.maxY + offset,
        box.minY - offset,
        box.maxY + offset + 28,
        box.minY - offset - 28,
      ].filter(
        (y) =>
          y > 76 &&
          y < bottom &&
          !(
            turning &&
            Math.abs(turning.x - x) < 48 &&
            Math.abs(turning.y - y) < 30
          ),
      );
      const clear = (y: number) =>
        !this.occupied.some(
          (p) => Math.abs(x - p.x) < pad + 46 && Math.abs(y - p.y) < 38,
        );
      const y =
        candidates.find(
          (y) =>
            clear(y) &&
            !obstacles.some((b) => y > b.minY - 14 && y < b.maxY + 14),
        ) ??
        candidates.find(clear) ??
        candidates[0] ??
        Math.min(bottom, Math.max(86, box.minY + box.d / 2));
      this.label({ x, y }, text, 0, err ? "#bf1818" : "#08643c");
      if (
        (this.frame.handles || this.frame.resizing) &&
        !i.locked &&
        !isWall(i.kind)
      ) {
        this.grips = drawGrips(
          g,
          i,
          r,
          (p, h) => this.project(p, h),
          color,
          raised,
          this.frame.resizing?.handle,
        );
      }
    }
    g.restore();
  }
  doorSymbol(i: Item, r: Room, swing: boolean) {
    const g = this.g,
      p = this.project(add(i, r));
    const w = i.w * this.scale,
      depth = i.d * this.scale,
      wall = Math.max(3, Math.min(14, 9 * this.scale));
    g.save();
    g.translate(p.x, p.y);
    g.rotate(rad(i.angle));
    g.translate(-w / 2, -depth / 2);
    g.fillStyle = "#fffdfa";
    g.fillRect(0, -wall / 2 - 1, w, wall + 2 + depth);
    g.strokeStyle = "#805b3b";
    g.lineWidth = Math.max(1, Math.min(2.8, 2 * this.scale));
    g.beginPath();
    g.moveTo(0, -wall / 2);
    g.lineTo(0, swing ? depth + w : depth);
    g.moveTo(w, -wall / 2);
    g.lineTo(w, depth);
    g.stroke();
    g.lineWidth = Math.min(1.45, 0.7 + this.scale * 0.4);
    g.strokeStyle = "#846c56";
    g.beginPath();
    if (swing) g.arc(0, depth, w, 0, Math.PI / 2);
    else {
      g.moveTo(0, depth);
      g.lineTo(w, depth);
    }
    g.stroke();
    if (this.frame.all && swing && isEntry(i)) {
      const radius = Math.max(4, Math.min(8, w / 10));
      const x = w / 2,
        y = -wall / 2 - 3;
      g.fillStyle = "#ae4825";
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - radius, y - radius * 1.6);
      g.lineTo(x + radius, y - radius * 1.6);
      g.closePath();
      g.fill();
      const nx = Math.sin(rad(i.angle)),
        ny = -Math.cos(rad(i.angle));
      const padding = 39;
      const tx = p.x + nx * (depth / 2 + padding),
        ty = p.y + ny * (depth / 2 + padding);
      if (tx > 22 && tx < this.w - 22 && ty > 12 && ty < this.h - 12) {
        g.translate(x, -padding);
        g.rotate(-rad(i.angle));
        g.font =
          "650 " +
          Math.min(15, Math.max(11, 10 + this.scale * 3)) +
          'px "Inter Variable", sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("Giriş", 0, 0);
      }
    }
    g.restore();
  }
  symbol(i: Item, r: Room) {
    const g = this.g,
      center = this.project(add(i, r));
    g.save();
    outline(
      g,
      footprint(i).map((p) => this.project(add(p, r))),
    );
    if (i.kind === "cabinet" && i.base > 100) {
      g.strokeStyle = "#716452ad";
      g.setLineDash([4, 3]);
      g.lineWidth = 1;
      g.stroke();
      g.restore();
      return;
    }
    if (i.kind === "beam") {
      // A dashed overhead footprint leaves the floor layout legible.
      g.fillStyle = "#aa805233";
      g.strokeStyle = "#86552c";
      g.lineWidth = 1.6;
      g.setLineDash([6, 3]);
      g.fill();
      g.stroke();
      g.clip();
      g.translate(center.x, center.y);
      g.rotate(rad(i.angle) + (Math.cos(rad(i.angle)) < -0.001 ? Math.PI : 0));
      const w = i.w * this.scale,
        d = i.d * this.scale;
      const text = "Kiriş · altı " + fmt(i.base) + " cm";
      g.font = '600 11px "Inter Variable", sans-serif';
      const tw = g.measureText(text).width;
      if (d >= 20 && w >= tw + 14) {
        g.fillStyle = "#fffaf0ea";
        g.beginPath();
        g.roundRect(-tw / 2 - 5, -9, tw + 10, 18, 4);
        g.fill();
        g.fillStyle = "#6b492b";
        g.textBaseline = "middle";
        g.textAlign = "center";
        g.fillText(text, 0, 0.5);
      }
      g.restore();
      return;
    }
    g.translate(center.x, center.y);
    g.rotate(rad(i.angle));
    g.scale(this.scale, this.scale);
    if (isDining(i.kind)) drawDining(g, i, this.scale);
    else if (!drawExtra(g, i, this.scale)) furniture(g, i, this.scale);
    g.restore();
  }
  snapshot() {
    const out = document.createElement("canvas");
    out.width = this.overlay.width;
    out.height = this.overlay.height;
    const g = out.getContext("2d")!;
    g.fillStyle = "#f7f7f5";
    g.fillRect(0, 0, out.width, out.height);
    if (!this.frame.plan) g.drawImage(this.canvas, 0, 0, out.width, out.height);
    g.drawImage(this.overlay, 0, 0);
    return out.toDataURL("image/png");
  }
}
