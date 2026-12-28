import { useLayoutEffect, useRef, useState } from "react";
import { Rotate3d } from "lucide-react";
import * as T from "three";
import { lights, remove } from "./interior";
import { makeModel } from "./models";
import { photo } from "./assets";
import type { Item } from "./types";

function preview(host?: HTMLDivElement) {
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true });
  const scene = new T.Scene();
  const key = lights(scene, true);
  key.position.set(-300, 600, 400);
  Object.assign(key.shadow.camera, {
    left: -220,
    right: 220,
    bottom: -220,
    top: 220,
    far: 1800,
  });
  key.shadow.camera.updateProjectionMatrix();
  gl.setPixelRatio(host ? Math.min(2, window.devicePixelRatio) : 1);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  host?.appendChild(gl.domElement);
  const ground = new T.Mesh(
    new T.PlaneGeometry(1500, 1500),
    new T.ShadowMaterial({ color: 0x513b26, opacity: 0.09 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.position.y = -0.2;
  scene.add(ground);
  const camera = new T.OrthographicCamera(-100, 100, 100, -100, 1, 3000);
  let current: T.Group | undefined;
  let yaw = 0,
    pitch = 0;
  const size = new T.Vector3();

  function render() {
    const w = host?.clientWidth ?? 192,
      h = host?.clientHeight ?? 144;
    if (!w || !h || !current) return;
    gl.setSize(w, h, false);
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    camera.position.set(
      700 * sin,
      size.y / 2 + 700 * Math.tan(pitch),
      700 * cos,
    );
    camera.lookAt(0, size.y / 2, 0);
    const horizontal = size.x * Math.abs(cos) + size.z * Math.abs(sin);
    const depth = size.z * Math.abs(cos) + size.x * Math.abs(sin);
    const vertical = size.y * Math.cos(pitch) + depth * Math.sin(pitch);
    const half = Math.max(horizontal / w, vertical / h) * 0.57;
    Object.assign(camera, {
      left: -w * half,
      right: w * half,
      bottom: -h * half,
      top: h * half,
    });
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
  }
  const observer = new ResizeObserver(render);
  if (host) observer.observe(host);
  return {
    thumbnail(item: Item) {
      yaw = item.kind === "sectional" ? -0.52 : 0.52;
      pitch = item.h / Math.max(item.w, item.d) < 0.6 ? 0.61 : 0.36;
      this.update(item);
      return gl.domElement.toDataURL("image/png");
    },
    update(item: Item) {
      if (current) remove(current);
      current = makeModel(item, item.decor);
      new T.Box3().setFromObject(current).getSize(size);
      const scale = 200 / Math.max(size.x, size.y, size.z);
      size.multiplyScalar(scale);
      current.scale.setScalar(scale);
      scene.add(current);
      render();
    },
    orbit(angle: number, elevation: number) {
      yaw = (angle * Math.PI) / 180;
      pitch = (elevation * Math.PI) / 180;
      render();
    },
    dispose() {
      observer.disconnect();
      remove(scene);
      key.shadow.dispose();
      gl.dispose();
      gl.forceContextLoss();
      gl.domElement.remove();
    },
  };
}

// Reuse one renderer across the visible tray rows. A parked table must
// still be recognizable after its finish, legs or upholstery have changed.
let thumbnails: ReturnType<typeof preview> | undefined;
const snapshots = new WeakMap<Item, string>();
export function ItemPhoto({ item }: { item: Item }) {
  const image = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const el = image.current!;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      try {
        if (!snapshots.has(item)) {
          thumbnails ??= preview();
          snapshots.set(item, thumbnails.thumbnail(item));
        }
        el.src = snapshots.get(item)!;
      } catch {
        el.src = photo(item.kind);
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [item]);
  return (
    <img
      ref={image}
      src={snapshots.get(item) ?? photo(item.kind)}
      alt=""
      draggable={false}
    />
  );
}

export function ItemPreview({ item }: { item: Item }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof preview> | undefined>(undefined);
  const drag = useRef<{
    x: number;
    y: number;
    angle: number;
    pitch: number;
  } | null>(null);
  const [fallback, setFallback] = useState(false);
  const initial = {
    angle: item.kind === "sectional" ? -29 : 31,
    pitch: item.h / Math.max(item.w, item.d) < 0.55 ? 28 : 18,
  };
  const [{ angle, pitch }, setPose] = useState(initial);
  function rotate(a: number, p: number) {
    setPose({
      angle: Math.round(a) % 360,
      pitch: Math.max(4, Math.min(84, Math.round(p))),
    });
  }
  useLayoutEffect(() => {
    try {
      view.current = preview(host.current!);
    } catch {
      setFallback(true);
    }
    return () => {
      view.current?.dispose();
      view.current = undefined;
    };
  }, []);
  useLayoutEffect(() => view.current?.orbit(angle, pitch), [angle, pitch]);
  useLayoutEffect(
    () => view.current?.update(item),
    [
      item.kind,
      item.w,
      item.h,
      item.d,
      item.doors,
      item.color,
      item.counter,
      item.parts,
      item.topMaterial,
      item.legMaterial,
      item.decor,
    ],
  );
  if (fallback)
    return (
      <img
        className="preview-fallback"
        alt={item.name}
        src={photo(item.kind)}
      />
    );
  return (
    <div className="item-preview">
      <div
        ref={host}
        className="item-orbit"
        role="slider"
        tabIndex={0}
        aria-label="3B önizlemeyi döndür"
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={(angle + 360) % 360}
        aria-valuetext={((angle + 360) % 360) + "° · Yukarıdan " + pitch + "°"}
        title="Sürükleyerek veya ok tuşlarıyla döndürün"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, angle, pitch };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          rotate(
            start.angle + (start.x - e.clientX) * 1.5,
            start.pitch + (e.clientY - start.y) * 0.65,
          );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          const delta = (
            {
              ArrowLeft: -15,
              ArrowRight: 15,
              ArrowUp: 10,
              ArrowDown: -10,
            } as Record<string, number>
          )[e.key];
          if (delta === undefined && e.key !== "Home" && e.key !== "End")
            return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === "Home") rotate(0, pitch);
          else if (e.key === "End") rotate(359, pitch);
          else if (e.key === "ArrowUp" || e.key === "ArrowDown")
            rotate(angle, pitch + delta);
          else rotate(angle + delta, pitch);
        }}
      />
      <button
        title="Önizlemeyi sıfırla"
        aria-label="Önizlemeyi sıfırla"
        onClick={() => setPose(initial)}
      >
        <Rotate3d />
      </button>
    </div>
  );
}
