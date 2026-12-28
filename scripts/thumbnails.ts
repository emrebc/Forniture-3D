import * as T from "three";
import { makeModel } from "../src/models";
import { createItem, catalog } from "../src/catalog";
import { lights, remove } from "../src/interior";
const gl = new T.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
gl.setSize(420, 305);
gl.shadowMap.enabled = true;
gl.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
const light = lights(scene, true);
light.position.set(-300, 600, 400);
const shadow = new T.Mesh(
  new T.PlaneGeometry(1500, 1500),
  new T.ShadowMaterial({ color: 0x513b26, opacity: 0.075 }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -0.25;
shadow.receiveShadow = true;
scene.add(shadow);
const camera = new T.OrthographicCamera(-100, 100, 100, -100, 1, 5000);
for (const { kind, h, w, d } of catalog) {
  const i = createItem(kind),
    model = makeModel(i);
  scene.add(model);
  const yaw = kind === "sectional" ? -0.53 : 0.57,
    angle = kind.toLowerCase().endsWith("dining")
      ? 0.65
      : ["rug", "bed", "coffee", "side"].includes(kind)
        ? 0.48
        : 0.32;
  const focus = new T.Vector3(0, h / 2, 0);
  camera.position.set(
    750 * Math.sin(yaw),
    h / 2 + 750 * Math.tan(angle),
    750 * Math.cos(yaw),
  );
  camera.lookAt(focus);
  camera.updateMatrixWorld();
  const sz = Math.max(w, d, h) * 0.93;
  Object.assign(light.shadow.camera, {
    left: -sz,
    right: sz,
    top: sz,
    bottom: -sz,
    far: 1800,
  });
  light.shadow.camera.updateProjectionMatrix();
  const box = new T.Box3();
  const p = new T.Vector3();
  model.updateMatrixWorld();
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const pos = o.geometry.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      p.fromBufferAttribute(pos, j)
        .applyMatrix4(o.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse);
      box.expandByPoint(p);
    }
  });
  const mid = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3());
  const extent = Math.max(size.x, (size.y * 420) / 305) * 0.59,
    vertical = (extent * 305) / 420;
  Object.assign(camera, {
    left: mid.x - extent,
    right: mid.x + extent,
    bottom: mid.y - vertical * 1.04,
    top: mid.y + vertical * 0.96,
  });
  camera.updateProjectionMatrix();
  gl.render(scene, camera);
  const img = document.createElement("img");
  img.alt = kind;
  img.src = gl.domElement.toDataURL("image/webp", 0.93);
  document.body.appendChild(img);
  remove(model);
}
gl.dispose();
