import {
  BufferGeometry,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";

export type V = [number, number, number];
type Surface =
  | "matte"
  | "weave"
  | "oak"
  | "walnut"
  | "porcelain"
  | "travertine"
  | "metal"
  | "leaf"
  | "glass"
  | "light";
type Tint = string | Color;
interface Batch {
  positions: number[];
  normals: number[];
  indices: number[];
  colors: number[];
  uv: number[];
}

export function tint(color: Tint, strength: number) {
  return new Color(color).multiplyScalar(strength);
}

function rng(initial: number) {
  let seed = initial;
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Seamless grain and basketweave maps. They modulate the linear albedo modestly,
// so custom swatches stay close to the user's choice even under different lights.
const textures = new Map<Surface, DataTexture>();
function texture(surface: Surface) {
  if (textures.has(surface)) return textures.get(surface)!;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = rng(452);
  const tau = (2 * Math.PI) / size;
  const rows = Array.from({ length: size }, () => rand());
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (x + y * size) * 4;
      const wave =
        y + Math.sin(x * tau + y * 0.08) * 1.7 + Math.sin(x * tau * 2) * 0.45;
      const grain =
        Math.sin(wave * 0.54) +
        Math.sin(wave * 0.29) * 0.4 +
        Math.sin(wave * 1.24) * 0.42;
      const stitch = (y % 4 < 2 ? x : x + 2) % 4 < 2;
      let level =
        surface === "weave"
          ? 224 +
            (stitch ? 8 : -8) +
            rand() * 34 -
            (x % 4 === 0 || y % 4 === 0 ? 26 : 0)
          : 226 +
            grain * 10 +
            rand() * 13 -
            rows[Math.floor(wave + size) % size] * 20;
      if (surface === "walnut") {
        const bend =
          y * tau +
          0.14 * Math.sin(x * tau + 0.3 * Math.sin(y * tau)) +
          0.075 * Math.sin(2 * x * tau + 2 * y * tau);
        const field =
          bend * 24 + Math.sin(bend * 6 + Math.cos(x * tau) * 0.65) * 1.15;
        level =
          209 +
          Math.sin(field) * 15 +
          Math.sin(field * 2) * 9 +
          18 * Math.sin(bend * 5) +
          (rand() - 0.5) * 25;
      } else if (surface === "porcelain") {
        const u = x * tau,
          v = y * tau;
        const seam =
          2 * u +
          v +
          0.38 * Math.sin(u + v) +
          0.12 * Math.sin(2 * u + 4 * v) +
          0.045 * Math.cos(11 * u - v) +
          0.02 * Math.sin(19 * v);
        const vein = (t: number) => Math.exp(-Math.abs(Math.sin(t)) * 23);
        level =
          246 +
          4 * Math.cos(seam + v) -
          51 * vein(seam) -
          24 * vein(seam + 0.24 * Math.cos(2 * v)) +
          (rand() - 0.5) * 8;
      } else if (surface === "travertine") {
        const band =
          y * tau +
          0.08 * Math.sin(x * tau + y * tau) +
          0.04 * Math.sin(2 * x * tau);
        const pores = Math.sin(band * 14 + 3 * Math.sin(band * 4));
        level =
          224 +
          17 * Math.sin(band * 7) +
          9 * Math.sin(band * 14) +
          10 * pores +
          (rand() - 0.5) * 24;
        if (rand() < 0.033 + 0.023 * pores) level -= 40 + rand() * 59;
      }
      data[index] =
        data[index + 1] =
        data[index + 2] =
          Math.max(0, Math.min(255, level));
      data[index + 3] = 255;
    }
  }
  const t = new DataTexture(data, size, size);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  t.userData.shared = true;
  textures.set(surface, t);
  return t;
}

function material(surface: Surface) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  if (surface === "metal") {
    m.metalness = 0.38;
    m.roughness = 0.44;
  }
  if (surface === "glass") {
    m.metalness = 0.22;
    m.roughness = 0.24;
  }
  if (
    surface === "oak" ||
    surface === "weave" ||
    surface === "walnut" ||
    surface === "porcelain" ||
    surface === "travertine"
  ) {
    m.map = texture(surface);
    m.roughness = {
      oak: 0.62,
      walnut: 0.49,
      porcelain: 0.27,
      travertine: 0.83,
      weave: 0.92,
    }[surface];
    if (surface === "travertine") {
      m.bumpMap = m.map;
      m.bumpScale = 0.14;
    }
  }
  if (surface === "leaf") m.side = DoubleSide;
  if (surface === "light") {
    m.emissive.set("#fff9e9");
    m.emissiveIntensity = 0.42;
  }
  return m;
}

const basisY = new Vector3(0, 1, 0);
const v3 = (v: V) => new Vector3(...v);
const clamp = (value: number, bound: number) =>
  Math.max(-bound, Math.min(bound, value));

/**
 * Soft cushions use a rounded, slightly inflated cuboid. Keeping the long
 * planar sections separate from the short corner arcs avoids faceted edges.
 */
function softBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  puff: number,
) {
  const r = Math.min(radius, w * 0.49, h * 0.49, d * 0.49);
  if (r < 0.03) return new BoxGeometry(w, h, d);
  const n = puff > 0 ? 8 : 5;
  const geo = new BoxGeometry(2, 2, 2, n, n, n);
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const v = new Vector3(),
    dir = new Vector3(),
    s = new Vector3();
  const f = (t: number, dim: number) =>
    Math.abs(t) > 0.55
      ? Math.sign(t) * (dim * 0.5 - r + ((Math.abs(t) - 0.55) * r) / 0.45)
      : (t / 0.55) * (dim * 0.5 - r);
  for (let i = 0; i < pos.count; i++) {
    v.set(f(pos.getX(i), w), f(pos.getY(i), h), f(pos.getZ(i), d));
    s.set(
      clamp(v.x, w * 0.5 - r),
      clamp(v.y, h * 0.5 - r),
      clamp(v.z, d * 0.5 - r),
    );
    dir.subVectors(v, s).normalize();
    v.copy(s).addScaledVector(dir, r);
    const xx = (v.x / w) * 2,
      yy = (v.y / h) * 2,
      zz = (v.z / d) * 2;
    if (puff > 0) {
      v.x += dir.x * (1 - yy * yy) * (1 - zz * zz) * puff;
      v.y += dir.y * (1 - xx * xx) * (1 - zz * zz) * puff;
      v.z += dir.z * (1 - xx * xx) * (1 - yy * yy) * puff;
      dir.x += (xx * puff * 3.5) / w;
      dir.y += (yy * puff * 3.5) / h;
      dir.z += (zz * puff * 3.5) / d;
      dir.normalize();
    }
    pos.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i, dir.x, dir.y, dir.z);
  }
  return geo;
}

export class Builder {
  random = rng(615);
  private batches = new Map<Surface, Batch>();
  private transform = new Matrix4();

  // Bake grouped rotations once, so a detailed piece still has only a handful
  // of draw calls and no separately selectable knobs, legs, cushions etc.
  at(center: V, rotation: V, fn: () => void) {
    const prior = this.transform;
    const local = new Matrix4()
      .makeRotationFromEuler(new Euler(...rotation))
      .setPosition(...center);
    this.transform = new Matrix4().multiplyMatrices(prior, local);
    fn();
    this.transform = prior;
  }
  add(
    geo: BufferGeometry,
    center: V,
    color: Tint,
    surface: Surface = "matte",
    rotation?: V | Quaternion,
    shadow = 0.13,
  ) {
    let batch = this.batches.get(surface);
    if (!batch) {
      batch = { positions: [], normals: [], indices: [], colors: [], uv: [] };
      this.batches.set(surface, batch);
    }
    const { position, normal } = geo.attributes;
    const offset = batch.positions.length / 3;
    const c = new Color(color);
    const p = new Vector3(),
      n = new Vector3();
    const res =
      surface === "oak" || surface === "walnut"
        ? 96
        : surface === "porcelain"
          ? 200
          : surface === "travertine"
            ? 118
            : 25.6;
    const index = geo.index;
    for (let i = 0; i < (index ? index.count : position.count); i++) {
      batch.indices.push(offset + (index ? index.getX(i) : i));
    }
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      const side = Math.abs(n.x) > 0.7;
      batch.uv.push(
        (side ? p.z : p.x) / res,
        (Math.abs(n.y) > 0.7 ? p.z : p.y) / res,
      );
    }
    if (rotation instanceof Quaternion) geo.applyQuaternion(rotation);
    else if (rotation)
      geo.applyQuaternion(
        new Quaternion().setFromEuler(new Euler(...rotation)),
      );
    geo.translate(...center).applyMatrix4(this.transform);
    // Mild local occlusion towards the underside prevents contact seams from
    // washing out when the scene is lit very evenly.
    geo.computeBoundingBox();
    const min = geo.boundingBox!.min.y,
      height = Math.max(0.01, geo.boundingBox!.max.y - min);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      const shade = 1 - shadow * (1 - (p.y - min) / height) ** 2;
      batch.positions.push(p.x, p.y, p.z);
      batch.normals.push(n.x, n.y, n.z);
      batch.colors.push(c.r * shade, c.g * shade, c.b * shade);
    }
    geo.dispose();
  }
  box(
    center: V,
    size: V,
    color: Tint,
    r = 0,
    surface: Surface = "matte",
    rotation?: V,
    puff = 0,
  ) {
    this.add(
      softBox(...size, r, puff),
      center,
      color,
      surface,
      rotation,
      puff > 0 ? 0.22 : 0.12,
    );
  }
  oval(
    center: V,
    radii: V,
    color: Tint,
    surface: Surface = "matte",
    rotation?: V,
  ) {
    this.add(
      new SphereGeometry(1, 18, 12).scale(...radii),
      center,
      color,
      surface,
      rotation,
    );
  }
  tube(
    a: V,
    b: V,
    r: number,
    color: Tint,
    surface: Surface = "matte",
    end = r,
    segments = 12,
  ) {
    const start = v3(a),
      finish = v3(b);
    const dir = finish.clone().sub(start);
    if (dir.length() < 0.001) return;
    const center = start.lerp(finish, 0.5).toArray() as V;
    const geo = new CylinderGeometry(end, r, dir.length(), segments);
    this.add(
      geo,
      center,
      color,
      surface,
      new Quaternion().setFromUnitVectors(basisY, dir.normalize()),
    );
  }
  lathe(
    center: V,
    points: [number, number][],
    color: Tint,
    surface: Surface = "matte",
    segments = 32,
  ) {
    this.add(
      new LatheGeometry(
        points.map((p) => new Vector2(...p)),
        segments,
      ),
      center,
      color,
      surface,
    );
  }
  forEachVertex(visit: (x: number, h: number, z: number) => void) {
    for (const { positions } of this.batches.values()) {
      for (let j = 0; j < positions.length; j += 3)
        visit(
          Math.fround(positions[j]),
          Math.fround(positions[j + 1]),
          Math.fround(positions[j + 2]),
        );
    }
  }
  finish() {
    const group = new Group();
    this.batches.forEach((batch, surface) => {
      const geo = new BufferGeometry();
      geo.setAttribute(
        "position",
        new Float32BufferAttribute(batch.positions, 3),
      );
      geo.setAttribute("normal", new Float32BufferAttribute(batch.normals, 3));
      geo.setAttribute("color", new Float32BufferAttribute(batch.colors, 3));
      geo.setAttribute("uv", new Float32BufferAttribute(batch.uv, 2));
      geo.setIndex(batch.indices);
      const mesh = new Mesh(geo, material(surface));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
    return group;
  }
}
