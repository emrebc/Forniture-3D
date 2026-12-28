import type { Cut } from "./section";
import * as T from "three";
import { Daylight } from "./daylight";
import type { Point, Room } from "./types";

export const world = (r: Room) =>
  r.points.map((p) => ({ x: p.x + r.x, y: p.y + r.y }));
export const rad = (deg: number) => (deg * Math.PI) / 180;
export function edges(points: Point[]) {
  const clockwise =
    points.reduce((a, p, j) => {
      let q = points[(j + 1) % points.length];
      return a + p.x * q.y - q.x * p.y;
    }, 0) > 0;
  return points.map((p, j) => {
    const q = points[(j + 1) % points.length],
      dx = q.x - p.x,
      dy = q.y - p.y;
    const len = Math.hypot(dx, dy),
      a = Math.atan2(dy, dx),
      sign = clockwise ? 1 : -1;
    return { p, q, len, a, nx: (dy / len) * sign, ny: (-dx / len) * sign };
  });
}
export function lights(s: T.Scene, thumb = false) {
  const key = new T.DirectionalLight(0xfff8ed, thumb ? 2.15 : 2.55);
  key.position.set(380, 720, 440);
  key.castShadow = true;
  const sm = key.shadow;
  sm.mapSize.set(thumb ? 512 : 2048, thumb ? 512 : 2048);
  sm.radius = thumb ? 4 : 10;
  sm.normalBias = 0.36;
  sm.bias = -0.00014;
  const fill = new T.DirectionalLight(0xfffaff, thumb ? 0.55 : 0.52);
  fill.position.set(-650, 300, -160);
  s.add(
    new T.HemisphereLight("#fffefa", "#eee4d7", thumb ? 1.94 : 1.46),
    key,
    key.target,
    fill,
  );
  return key;
}
export function remove(obj: T.Object3D) {
  obj.removeFromParent();
  obj.userData.day?.map.dispose();
  obj.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Line)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.map && !m.map.userData.shared) m.map.dispose();
      m.dispose();
    }
  });
}
function boardTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1536;
  const g = cv.getContext("2d")!;
  let seed = 115;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = "#b6b0a6";
  g.fillRect(0, 0, 1536, 1536);
  for (let row = 0; row < 24; row++) {
    let start = -Math.floor(rand() * 512);
    for (let k = 0; k < 4; k++) {
      const x = start + 512 * k,
        y = row * 64,
        v = 87 + rand() * 11;
      g.fillStyle = "hsl(35 14% " + v + "%)";
      g.fillRect(x, y, 511, 63);
      g.save();
      g.beginPath();
      g.rect(x, y, 511, 63);
      g.clip();
      for (let z = 0; z < 65; z++) {
        let cy = y + rand() * 64;
        g.beginPath();
        g.moveTo(x, cy);
        g.bezierCurveTo(
          x + 200,
          cy + 12 * rand() - 6,
          x + 340,
          cy - 8 * rand(),
          x + 512,
          cy + 4 * rand(),
        );
        g.strokeStyle =
          rand() > 0.37
            ? "rgba(128,84,33," + rand() * 0.073 + ")"
            : "#ffffff40";
        g.lineWidth = rand() * 2;
        g.stroke();
      }
      g.restore();
    }
  }
  const map = new T.CanvasTexture(cv);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1 / 425, 1 / 425);
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  map.userData.shared = true;
  return map;
}
function tileTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 768;
  const g = cv.getContext("2d")!;
  let seed = 29;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#ada99f";
  g.fillRect(0, 0, 768, 768);
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 4; y++) {
      const value = Math.floor(234 + rand() * 11);
      g.fillStyle = "rgb(" + value + " " + value + " " + value + ")";
      g.fillRect(192 * x + 0.7, 192 * y + 0.7, 190.6, 190.6);
    }
  for (let k = 0; k < 34000; k++) {
    g.fillStyle = rand() > 0.55 ? "#8c807508" : "#fffefa35";
    g.fillRect(rand() * 768, rand() * 768, rand() * 3 + 0.5, rand() * 2 + 0.5);
  }
  const map = new T.CanvasTexture(cv);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1 / 240, 1 / 240);
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  map.userData.shared = true;
  return map;
}
let boards: T.Texture, tiles: T.Texture;
export function roomShape(r: Room, all: boolean, cuts?: (Cut | null)[]) {
  const obj = new T.Group();
  const ps = r.points.map((p) => new T.Vector2(p.x, -p.y)),
    shape = new T.Shape(ps);
  const slab = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 16, bevelEnabled: false }),
    new T.MeshStandardMaterial({ color: "#c2ab96" }),
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -16.1;
  obj.add(slab);
  const flooring = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.MeshStandardMaterial({
      map:
        r.finish === "tile"
          ? (tiles ??= tileTexture())
          : (boards ??= boardTexture()),
      color: r.floor,
      roughness: 0.92,
    }),
  );
  const day = new Daylight();
  obj.userData.day = day;
  day.bind(flooring.material);
  flooring.rotation.x = -Math.PI / 2;
  flooring.receiveShadow = true;
  obj.add(flooring);
  const size = all ? 7 : 13;
  const segments = edges(r.points);
  for (const [j, { p, q, len, a, nx, ny }] of segments.entries()) {
    const group = new T.Group();
    group.position.set(
      (p.x + q.x) / 2 + (nx * size) / 2,
      0,
      (p.y + q.y) / 2 + (ny * size) / 2,
    );
    group.rotation.y = -a;
    obj.add(group);
    const wall = (
      w: number,
      h: number,
      d: number,
      y: number,
      color: string,
      z = 0,
    ) => {
      const b = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({ color, roughness: 0.86 }),
      );
      b.receiveShadow = true;
      b.position.set(0, y, z);
      group.add(b);
      return b;
    };
    const sign = ny * Math.cos(a) - nx * Math.sin(a);
    const spans = cuts?.[j];
    if (spans) {
      const height = Math.min(69, r.height);
      for (const { start, end, opening } of spans) {
        const x = (start + end - len) / 2;
        if (opening) {
          // A threshold and matching cut jambs mark the actual door opening.
          const sill = wall(end - start, 1.6, size, 0.4, "#bf916b");
          sill.position.x = x;
          for (const offset of [-1, 1]) {
            const trim = wall(
              3.6,
              height + 0.5,
              size + 0.6,
              height / 2,
              "#ad7b55",
            );
            trim.position.x = x + offset * ((end - start) / 2 - 1.8);
          }
          continue;
        }
        const plaster = wall(end - start, height, size, height / 2, r.wall);
        plaster.position.x = x;
        plaster.castShadow = true;
        const cap = wall(
          end - start,
          1.8,
          size + 0.12,
          height + 0.8,
          "#f4eee4",
        );
        cap.position.x = x;
        const plinth = wall(
          end - start,
          7,
          1.6,
          3.5,
          "#fbf9ef",
          -sign * (size / 2 + 0.8),
        );
        plinth.position.x = x;
      }
      continue;
    }
    const tall = wall(len, r.height, size, r.height / 2, r.wall);
    const lower = wall(len, 20, size, -6, "#c6bbad");
    // Meet at the intersection of the offset edges, preserving exact inner dimensions.
    for (const obj of [tall, lower]) {
      const pos = obj.geometry.attributes.position;
      for (let t = 0; t < pos.count; t++) {
        if (pos.getZ(t) * sign < 0) continue;
        const right = pos.getX(t) > 0,
          neighbor =
            segments[
              (j + segments.length + (right ? 1 : -1)) % segments.length
            ];
        const dot = nx * neighbor.nx + ny * neighbor.ny;
        const delta =
          ((neighbor.nx * Math.cos(a) + neighbor.ny * Math.sin(a)) * size) /
          Math.max(0.1, 1 + dot);
        const max = Math.min(size * 2.5, len * 0.46, neighbor.len * 0.46);
        pos.setX(t, pos.getX(t) + Math.min(max, Math.max(-max, delta)));
      }
      obj.geometry.computeVertexNormals();
    }
    const skirting = wall(len, 10, 1.6, 5, "#faf7ed", -sign * (size / 2 + 0.8));
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const g = cv.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#63402200");
    grad.addColorStop(0.68, "#63402206");
    grad.addColorStop(0.95, "#6340221a");
    grad.addColorStop(1, "#63402255");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const horiz = g.createLinearGradient(0, 0, 256, 0);
    horiz.addColorStop(0, "#523c2f24");
    horiz.addColorStop(0.12, "#523c2f00");
    horiz.addColorStop(0.88, "#523c2f00");
    horiz.addColorStop(1, "#523c2f24");
    g.fillStyle = horiz;
    g.fillRect(0, 0, 256, 256);
    const ao = new T.Mesh(
      new T.PlaneGeometry(len, r.height),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(cv),
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    ao.position.set(0, r.height / 2, -sign * (size / 2 + 0.05));
    group.add(ao);
    const strip = new T.Mesh(
      new T.PlaneGeometry(len, 34),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(cv),
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        opacity: 0.75,
      }),
    );
    strip.rotation.x = (sign * Math.PI) / 2;
    strip.position.set(0, 0.09, -sign * (size / 2 + 17));
    group.add(strip);
    // Side faces of a stepped wall belong to the two parallel runs.
    // Cutting them independently would open holes in the back wall.
    const before = segments[(j + segments.length - 1) % segments.length];
    const after = segments[(j + 1) % segments.length];
    const face =
      before.nx * after.nx + before.ny * after.ny > 0.9999
        ? before
        : { nx, ny };
    group.userData = {
      nx,
      ny,
      update: (vx: number, vy: number, top: boolean) => {
        const visible = face.nx * vx + face.ny * vy < -0.004 && !top;
        tall.visible = visible;
        skirting.visible = visible;
        ao.visible = visible;
        strip.visible = visible;
        lower.position.y = visible ? -10.025 : -6;
        lower.material.color.set(visible ? r.wall : "#e4dbd1");
      },
    };
  }
  return obj;
}
