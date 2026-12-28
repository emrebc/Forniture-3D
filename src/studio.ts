import * as T from "three";
import { bounds, footprint, inside, isWall, flush } from "./geometry";
import type { Item, Point, Room } from "./types";
import { edges, world, lights, remove, roomShape, rad } from "./interior";
import { meters, fmt } from "./catalog";
import { area } from "./geometry";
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
  compactPreview?: boolean;
  context?: Room[];
  fixed?: Room[];
  rooms: Room[];
  plan: boolean;
  all: boolean;
  selected?: string;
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
  floor(p: Point): Point {
    const v = this.getRay(p).ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), 0),
      new T.Vector3(),
    )!;
    return { x: v.x, y: v.z };
  }
  hit(p: Point) {
    const { rooms, plan } = this.frame,
      ground = this.floor(p);
    const room = rooms.find((r) => inside(ground, world(r)));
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

    for (const r of rooms) {
      const pts = world(r);
      if (!plan) {
        const house = get(
          r.id,
          JSON.stringify([r.points, r.wall, r.floor, r.height, all]),
          () => roomShape(r, all),
        );
        house.userData.day.update(r);
        house.position.set(r.x, 0, r.y);
        house.children.forEach((o) => o.userData.update?.(vx, vy, top));
      } else {
        outline(
          g,
          pts.map((p) => this.project(p)),
        );
        g.fillStyle = r.floor + "50";
        g.fill();
        g.lineJoin = "round";
        g.lineWidth = Math.max(3, Math.min(14, 9 * s));
        g.strokeStyle =
          bad === r.id
            ? "#dc2820"
            : all && f.focus === r.id
              ? "#ea6a3a"
              : "#52524f";
        g.stroke();
      }
      const items = [...r.items].sort((a, b) => a.base + a.h - b.base - b.h);
      for (const i of items) {
        const err = bad === i.id,
          active = selected === i.id || err;
        if (!plan) {
          const obj = get(
            i.id,
            [i.kind, i.color, i.w, i.d, i.h, i.doors, i.counter, i.decor].join(
              ",",
            ),
            () => makeModel(i, i.decor),
          );
          if (i.kind === "rug")
            obj.traverse((o) => {
              if (o instanceof T.Mesh)
                this.cache.get(r.id)!.obj.userData.day.bind(o.material);
            });
          obj.userData.item = i;
          obj.userData.room = r;
          obj.position.set(
            i.x + r.x,
            i.base + (i.kind === "rug" ? 0.14 : 0),
            i.y + r.y,
          );
          obj.rotation.y = -rad(i.angle);
          const cut =
            (isWall(i.kind) || (i.kind === "beam" && !top && flush(i, r))) &&
            (top ||
              -Math.sin(rad(i.angle)) * vx + Math.cos(rad(i.angle)) * vy <
                0.01);
          obj.visible = !cut || active || v.elev > 83;
          if (obj.userData.error !== err) {
            obj.userData.error = err;
            obj.traverse((o) => {
              if (o instanceof T.Mesh && o.material.emissive) {
                const m = o.material as T.MeshStandardMaterial;
                m.userData.prev ??= m.emissive.getHex();
                m.emissive.setHex(err ? 0xe01610 : m.userData.prev);
              }
            });
          }
          if (!obj.visible && !f.compactPreview && !shared.has(i.id))
            this.floorMark(i, r, false, false, true);
        } else if (i.kind === "door")
          thresholds.push(() => this.doorSymbol(i, r, true));
        else this.symbol(i, r);
        if (active) marks.push(() => this.floorMark(i, r, err, true, false));
      }
      for (const { owner, door, face } of faces[rooms.indexOf(r)]) {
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
          [door.w, door.d, door.h, door.color].join(","),
          () => makeModel(face, false),
        );
        reverse.userData.item = all ? door : undefined;
        reverse.userData.room = owner;
        reverse.position.set(r.x + face.x, face.base, r.y + face.y);
        reverse.rotation.y = -rad(face.angle);
        reverse.scale.x = -1;
      }
      if (all && plan) {
        const b = bounds(pts),
          p = this.project({ x: b.minX + b.w / 2, y: b.minY + b.d / 2 });
        if (b.w * s > 23 && b.d * s > 18 && !selected) {
          const max = Math.max(2, Math.floor((b.w * s - 22) / 7));
          const label =
            max < 4 || (r.name.length > max && /^Oda [0-9]+$/.test(r.name))
              ? String(rooms.indexOf(r) + 1)
              : r.name.length > max
                ? r.name.slice(0, max - 1) + "…"
                : r.name;
          this.label(
            p,
            b.w * s > (r.name.length + 14) * 7
              ? label + " · " + fmt(area(pts) / 1e4) + " m²"
              : label,
            0,
            bad === r.id ? "#c83127" : r.id === f.focus ? "#bf4313" : "#282725",
          );
        }
      }
      if (measures && !all) this.dimensions(pts, vx, vy, plan, all);
    }
    thresholds.forEach((draw) => draw());
    if (measures && all) this.dimensions(around, vx, vy, plan, false);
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
  floorMark(i: Item, r: Room, err: boolean, active: boolean, wall: boolean) {
    const pts = footprint(i).map((pt) =>
      this.project(add(pt, r), wall ? 4 : i.base + 1),
    );
    const g = this.g;
    g.save();
    outline(g, pts);
    const color = err ? "#d82020" : active ? "#108750" : "#8f7460";
    g.fillStyle = color + (err ? "6e" : active ? "23" : "50");
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = active ? 2 : 1;
    g.stroke();
    if (active) {
      const box = bounds(pts);
      const x = Math.max(60, Math.min(this.w - 60, box.minX + box.w / 2));
      const candidates = [
        box.maxY + 21,
        box.minY - 21,
        box.maxY - 21,
        box.minY + 21,
      ];
      const y =
        candidates.find(
          (y) =>
            y > 76 &&
            y < this.h - 78 &&
            !this.occupied.some(
              (p) => Math.abs(x - p.x) < 103 && Math.abs(y - p.y) < 45,
            ),
        ) ?? box.minY + box.d / 2;
      this.label(
        { x, y },
        fmt(i.w) + " × " + fmt(i.d) + " cm",
        0,
        err ? "#bf1818" : "#08643c",
      );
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
    g.lineWidth = 1.15;
    g.beginPath();
    if (swing) g.arc(0, depth, w, 0, Math.PI / 2);
    else {
      g.moveTo(0, depth);
      g.lineTo(w, depth);
    }
    g.stroke();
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
    g.fillStyle = i.color;
    g.strokeStyle = "#584536a0";
    g.lineWidth = 1.15;
    g.fill();
    g.stroke();
    g.clip();
    g.translate(center.x, center.y);
    g.rotate(rad(i.angle));
    g.scale(this.scale, this.scale);
    g.lineWidth = 1.1 / this.scale;
    g.strokeStyle = "#50423677";
    g.fillStyle = "#ffffff52";
    const w = i.w,
      d = i.d;
    const block = (x: number, y: number, ww: number, hh: number) => {
      g.beginPath();
      g.roundRect(
        x - w / 2,
        y - d / 2,
        ww,
        hh,
        Math.min(Math.abs(ww), Math.abs(hh)) * 0.1,
      );
      g.fill();
      g.stroke();
    };
    switch (i.kind) {
      case "sofa":
      case "armchair":
      case "loveseat":
      case "sectional": {
        const n = i.kind === "armchair" ? 1 : i.kind === "loveseat" ? 2 : 3;
        for (let j = 0; j < n; j++) {
          const start = 0.08 + (0.84 * j) / n;
          block(
            w * start,
            d * 0.19,
            (w * 0.84) / n,
            d * (j && i.kind === "sectional" ? 0.32 : 0.77),
          );
        }
        break;
      }
      case "bed":
        block(0.06 * w, 0.06 * d, 0.42 * w, 0.19 * d);
        block(0.52 * w, 0.06 * d, 0.42 * w, 0.19 * d);
        block(0.04 * w, 0.31 * d, 0.92 * w, 0.66 * d);
        break;
      case "rug":
        block(0.035 * w, 0.05 * d, 0.93 * w, 0.9 * d);
        break;
      case "wardrobe":
      case "kitchen":
      case "cabinet":
        for (let n = 0; n < i.doors; n++) {
          const panel = w / i.doors;
          block(n * panel, 0, panel, d);
          g.fillStyle = "#63412d";
          block((n + 0.34) * panel, d * 0.84, panel * 0.32, d * 0.055);
          g.fillStyle = "#ffffff52";
        }
        break;
      case "dining":
        g.fillStyle = "#fff8e8ac";
        for (const x of [0.09, 0.41, 0.73])
          for (const y of [0.02, 0.74]) block(w * x, d * y, 0.18 * w, 0.24 * d);
        g.fillStyle = "#9c653a";
        block(0.06 * w, 0.19 * d, 0.88 * w, 0.62 * d);
        g.fillStyle = "#fff0d966";
        block(0.1 * w, 0.23 * d, 0.8 * w, 0.54 * d);
        break;
      case "chair":
        block(0.04 * w, 0.03 * d, 0.92 * w, 0.13 * d);
        block(0.08 * w, 0.21 * d, 0.84 * w, 0.74 * d);
        break;
      case "side":
      case "nightstand":
      case "coffee":
      case "desk": {
        block(0.035 * w, 0.06 * d, 0.93 * w, 0.88 * d);
        if (i.decor) {
          g.fillStyle = "#f8edda";
          g.beginPath();
          g.arc(0.12 * w, 0, Math.min(w, d) * 0.16, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        break;
      }
      case "shelf":
      case "tv":
        block(w * 0.03, d * 0.08, w * 0.94, d * 0.84);
        g.fillStyle = "#40372f";
        block(w * 0.12, d * 0.25, w * 0.76, d * 0.17);
        break;
      case "fridge":
        block(w * 0.04, d * 0.04, w * 0.92, d * 0.74);
        block(w * 0.04, d * 0.8, w * 0.92, d * 0.17);
        break;
      case "lamp":
        g.beginPath();
        g.arc(0, 0, w * 0.15, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        break;
      case "plant": {
        g.scale(w, d);
        g.lineWidth = 1 / (this.scale * Math.min(w, d));
        g.fillStyle = "#5a734a";
        for (let k = 0; k < 10; k++) {
          g.rotate(2.4);
          g.beginPath();
          g.ellipse(0, 0.2, 0.13, k % 2 ? 0.28 : 0.22, 0, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        break;
      }
      case "window":
      case "curtain":
        block(0, d * 0.32, w, 0.35 * d);
        break;
      case "column":
        g.beginPath();
        g.moveTo(-w / 2, -d / 2);
        g.lineTo(w / 2, d / 2);
        g.moveTo(-w / 2, d / 2);
        g.lineTo(w / 2, -d / 2);
        g.stroke();
        break;
    }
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
