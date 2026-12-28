import { isRug } from "./geometry";
import * as T from "three";
import type { Room } from "./types";
import { bounds, footprint, isWall } from "./geometry";

// One soft contact-light map per room. Project it in world space so a carpet
// receives exactly the same window light and soft shadows as the boards beneath.
export class Daylight {
  map: T.CanvasTexture;
  ctx: CanvasRenderingContext2D;
  rect = new T.Vector4();
  key = "";
  constructor() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    this.ctx = c.getContext("2d")!;
    this.map = new T.CanvasTexture(c);
    this.map.generateMipmaps = false;
    this.map.minFilter = T.LinearFilter;
  }
  bind(m: T.MeshStandardMaterial) {
    const key = "floorLight";
    const uniforms = m.userData[key];
    if (uniforms) {
      uniforms.lightField.value = this.map;
      uniforms.floorRegion.value = this.rect;
      return;
    }
    const bindings = (m.userData[key] = {
      lightField: { value: this.map },
      floorRegion: { value: this.rect },
    });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, bindings);
      shader.vertexShader =
        "varying vec2 lightPoint;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\n lightPoint = (modelMatrix * vec4(transformed,1.)).xz;",
        );
      shader.fragmentShader =
        "varying vec2 lightPoint; uniform sampler2D lightField; uniform vec4 floorRegion;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          "vec2 floorUV = (lightPoint - floorRegion.xy) / floorRegion.zw;\n outgoingLight *= texture2D(lightField, vec2(floorUV.x,1.0-floorUV.y)).rgb * 1.5;\n #include <opaque_fragment>",
        );
    };
  }
  update(r: Room) {
    const key = JSON.stringify(
      r.items.map((i) => [i.id, i.x, i.y, i.w, i.d, i.h, i.angle, i.base]),
    );
    if (this.key === key) return;
    this.key = key;
    const g = this.ctx,
      b = bounds(r.points);
    const sx = 512 / b.w,
      sy = 512 / b.d;
    this.rect.set(r.x + b.minX, r.y + b.minY, b.w, b.d);
    g.resetTransform();
    g.fillStyle = "#aaaaaa";
    g.fillRect(0, 0, 512, 512);
    g.setTransform(sx, 0, 0, sy, -b.minX * sx, -b.minY * sy);
    for (const i of r.items) {
      if (i.kind !== "window" && i.kind !== "balcony") continue;
      g.save();
      g.translate(i.x, i.y);
      g.rotate((i.angle * Math.PI) / 180);
      g.transform(1, 0, 0.44, 0.84, 0, 0);
      const w = i.w * 0.74;
      const sun = g.createLinearGradient(0, i.base, 0, i.base + i.h);
      sun.addColorStop(0, "#fff8eeec");
      sun.addColorStop(1, "#fff9eb77");
      g.fillStyle = sun;
      g.filter = "blur(3px)";
      if (i.kind === "balcony") {
        for (const x of [-w / 2, 0])
          g.fillRect(x + 2, i.base, Math.max(0, w / 2 - 4), i.h);
      } else
        for (let a = 0; a < 3; a++) {
          g.fillRect(-w / 2 + (a * w) / 3, i.base, w / 3 - 5, i.h * 0.7 - 5);
          g.fillRect(
            -w / 2 + (a * w) / 3,
            i.base + i.h * 0.7,
            w / 3 - 5,
            i.h * 0.3,
          );
        }
      g.restore();
    }
    for (const i of r.items) {
      if (i.base > 40 || isWall(i.kind)) continue;
      const pts = footprint(i);
      const rug = isRug(i.kind);
      g.save();
      g.beginPath();
      for (const p of pts) g.lineTo(p.x, p.y);
      g.closePath();
      g.filter =
        "blur(" + Math.max(1, Math.min(19, (rug ? 4 : 12) * sx)) + "px)";
      g.fillStyle = rug ? "#37231221" : "#29140662";
      g.fill();
      if (!rug) {
        g.translate(i.x, i.y);
        g.rotate((i.angle * Math.PI) / 180);
        g.filter = "blur(6px)";
        g.fillStyle = "#1c0d063e";
        g.beginPath();
        g.ellipse(0, 0, i.w * 0.41, i.d * 0.4, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    this.map.needsUpdate = true;
  }
}
