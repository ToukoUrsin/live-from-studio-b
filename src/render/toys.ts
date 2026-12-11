// Wind-up tin toys built from primitives with lithographed canvas sheets. They move like clockwork: stiff hinges,
// stepped turns, a turning key. No human figures. Each rigid part is merged per material (few draw calls).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTin } from './art.ts';

function tinMat(kind: 'cow' | 'horse' | 'truck' | 'cowhead' | 'horsehead') {
  const t = new THREE.CanvasTexture(paintTin(kind)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.3 }); m.userData.cap = 'tin'; return m;
}
const paint = (color: number, cap: 'tin' | 'brass' | 'chrome' | 'dark', metal = 0.6, rough = 0.3) => { const m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }); m.userData.cap = cap; return m; };
const keyMat = paint(0xd9b25a, 'brass', 1, 0.22);
const darkTin = paint(0x1c1712, 'dark', 0.6, 0.4);
const creamTin = paint(0xeadfc6, 'tin', 0.5, 0.3);
const redTin = paint(0xc0281c, 'tin', 0.55, 0.28);
const pinkTin = paint(0xe8a39a, 'tin', 0.4, 0.35);
const chromeTin = paint(0xf4f4f4, 'chrome', 1, 0.1);
const glassTin = paint(0x2c4a5a, 'chrome', 0.9, 0.1);
const lampMat = new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false });

/** bake each child mesh's transform and merge the meshes of a group by material: one draw call per material */
function rigid(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); const keep: THREE.Object3D[] = [];
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  for (const c of [...g.children]) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || m.userData.keep) { keep.push(c); continue; }
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mat = m.material as THREE.Material; if (!by.has(mat)) by.set(mat, []); by.get(mat)!.push(geo); g.remove(c);
  }
  for (const [mat, geos] of by) g.add(new THREE.Mesh(mergeGeometries(geos), mat));
  for (const k of keep) if (k.parent !== g) g.add(k);
  return g;
}
const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, r = 0) => { const m = new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);

function windKey(s = 1): THREE.Group {
  const g = new THREE.Group();
  const shaft = cyl(0.0016 * s, 0.0016 * s, 0.01 * s, keyMat, 8); shaft.rotation.z = Math.PI / 2; shaft.position.x = 0.005 * s; g.add(shaft);
  const bow = new THREE.Group(); bow.position.x = 0.011 * s;
  for (const sd of [-1, 1]) { const lobe = cyl(0.0062 * s, 0.0062 * s, 0.0016 * s, keyMat, 16); lobe.rotation.z = Math.PI / 2; lobe.position.y = sd * 0.0058 * s; bow.add(lobe); }
  const hub = cyl(0.0025 * s, 0.0025 * s, 0.0024 * s, keyMat, 10); hub.rotation.z = Math.PI / 2; bow.add(hub);
  rigid(bow); g.add(bow); g.userData.bow = bow; return g;
}
export interface Toy { root: THREE.Group; legs: THREE.Object3D[]; key: THREE.Object3D; body: THREE.Object3D; extra?: THREE.Object3D[]; size: number }

export function makeCow(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('cow'), mh = tinMat('cowhead');
  body.add(box(0.05, 0.024, 0.026, m, 0, 0.03, 0, 0.007));                               // barrel body
  body.add(box(0.018, 0.019, 0.017, mh, 0.03, 0.041, 0, 0.005));                        // head
  body.add(box(0.008, 0.012, 0.015, pinkTin, 0.04, 0.037, 0, 0.003));                   // muzzle
  for (const sd of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.011, 8), creamTin); horn.position.set(0.028, 0.053, sd * 0.007); horn.rotation.x = sd * 0.9; body.add(horn);
    const ear = box(0.004, 0.007, 0.01, m, 0.025, 0.046, sd * 0.012); ear.rotation.x = sd * 0.5; body.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 8, 6), darkTin); eye.position.set(0.0365, 0.046, sd * 0.006); body.add(eye);
  }
  body.add(box(0.012, 0.005, 0.01, pinkTin, -0.006, 0.016, 0, 0.002));                  // udder
  const collar = box(0.004, 0.022, 0.022, redTin, 0.02, 0.037, 0, 0.003); collar.rotation.z = 0.3; body.add(collar);
  const bell = cyl(0.0026, 0.0045, 0.007, keyMat, 12); bell.position.set(0.026, 0.023, 0); body.add(bell);
  const tail = box(0.0025, 0.02, 0.0025, darkTin, -0.027, 0.03, 0); tail.rotation.z = -0.35; body.add(tail);
  body.add(box(0.005, 0.006, 0.005, darkTin, -0.031, 0.019, 0));
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.016, 0.008], [0.016, -0.008], [-0.016, 0.008], [-0.016, -0.008]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.022, z); pivot.add(box(0.006, 0.018, 0.006, m, 0, -0.009, 0)); pivot.add(box(0.0068, 0.004, 0.0068, darkTin, 0, -0.02, 0)); rigid(pivot); body.add(pivot); legs.push(pivot); }
  const key = windKey(1.3); key.rotation.y = Math.PI / 2; key.position.set(-0.004, 0.032, 0.013); body.add(key);
  root.scale.setScalar(1.55);
  return { root, legs, key, body, size: 0.087 };
}
export function makeHorse(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('horse'), mh = tinMat('horsehead');
  // the wheeled platform tin horses of the period rolled on
  const base = new THREE.Group(); base.add(box(0.064, 0.005, 0.024, redTin, 0, 0.006, 0, 0.0015)); base.add(box(0.066, 0.0015, 0.026, keyMat, 0, 0.0092, 0));
  rigid(base); root.add(base);
  const wheels: THREE.Object3D[] = [];
  for (const x of [-0.024, 0.024]) for (const z of [-0.0135, 0.0135]) { const w = cyl(0.0055, 0.0055, 0.003, darkTin, 14); w.rotation.x = Math.PI / 2; w.position.set(x, 0.0055, z); root.add(w); wheels.push(w); }
  body.add(box(0.044, 0.018, 0.016, m, 0, 0.038, 0, 0.006));                                     // barrel
  const neck = box(0.012, 0.024, 0.011, m, 0.022, 0.052, 0, 0.004); neck.rotation.z = -0.55; body.add(neck);
  const head = box(0.022, 0.011, 0.01, mh, 0.034, 0.064, 0, 0.004); head.rotation.z = -0.45; body.add(head);
  for (const sd of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.007, 6), m); ear.position.set(0.029, 0.073, sd * 0.003); body.add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 8, 6), creamTin); eye.position.set(0.036, 0.069, sd * 0.0052); body.add(eye); }
  const mane = box(0.018, 0.006, 0.004, darkTin, 0.017, 0.062, 0, 0.002); mane.rotation.z = -0.55; body.add(mane);
  body.add(box(0.016, 0.005, 0.02, redTin, -0.002, 0.049, 0, 0.002));                             // saddle
  body.add(box(0.006, 0.003, 0.022, keyMat, -0.002, 0.052, 0));
  const tail = box(0.004, 0.022, 0.004, darkTin, -0.025, 0.036, 0, 0.0015); tail.rotation.z = 0.5; body.add(tail);
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.016, 0.0055], [0.016, -0.0055], [-0.016, 0.0055], [-0.016, -0.0055]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.032, z); pivot.add(box(0.0045, 0.022, 0.0045, m, 0, -0.011, 0)); pivot.add(box(0.005, 0.003, 0.005, darkTin, 0, -0.022, 0)); rigid(pivot); body.add(pivot); legs.push(pivot); }
  const key = windKey(1.2); key.rotation.y = Math.PI / 2; key.position.set(-0.006, 0.038, 0.008); body.add(key);
  root.scale.setScalar(1.95);
  return { root, legs, key, body, extra: wheels, size: 0.128 };
}
export function makeTruck(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('truck');
  body.add(box(0.078, 0.016, 0.028, m, 0, 0.016, 0, 0.003));                       // body with FIRE DEPT litho
  body.add(box(0.022, 0.02, 0.027, redTin, 0.03, 0.032, 0, 0.004));               // cab
  body.add(box(0.012, 0.012, 0.024, redTin, 0.045, 0.02, 0, 0.003));             // bonnet
  body.add(box(0.0015, 0.009, 0.021, glassTin, 0.0412, 0.035, 0));               // windscreen
  body.add(box(0.003, 0.01, 0.026, chromeTin, 0.0515, 0.017, 0, 0.001));          // grille
  body.add(box(0.084, 0.003, 0.03, keyMat, 0, 0.0085, 0));                        // running board
  for (const z of [-0.0075, 0.0075]) body.add(box(0.064, 0.0022, 0.0022, creamTin, -0.008, 0.029, z));   // ladder rails
  for (let x = -0.036; x <= 0.02; x += 0.0065) body.add(box(0.0016, 0.0016, 0.015, creamTin, x, 0.029, 0));
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), keyMat); bell.position.set(0.03, 0.0425, 0); body.add(bell);
  for (const sd of [-1, 1]) { const hl = cyl(0.0028, 0.0028, 0.003, chromeTin, 10); hl.rotation.z = Math.PI / 2; hl.position.set(0.052, 0.026, sd * 0.009); body.add(hl); }
  rigid(body);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), lampMat); lamp.position.set(0.027, 0.0445, 0.008); body.add(lamp);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.024, 0.03]) for (const z of [-0.0155, 0.0155]) { const w = new THREE.Group(); w.position.set(x, 0.0085, z); const t = cyl(0.0085, 0.0085, 0.005, darkTin, 16); t.rotation.x = Math.PI / 2; w.add(t); const hub = cyl(0.0042, 0.0042, 0.0056, chromeTin, 10); hub.rotation.x = Math.PI / 2; w.add(hub); rigid(w); body.add(w); legs.push(w); }
  const key = windKey(1.2); key.rotation.y = Math.PI / 2; key.position.set(-0.02, 0.018, 0.015); body.add(key);
  root.scale.setScalar(1.5);
  return { root, legs, key, body, extra: [lamp], size: 0.122 };
}
/** a 1930s tin motor car, parked in the horse's stall until HOOVES comes true and it spins away into the horse */
export function makeCar(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const maroon = paint(0x6e1c24, 'tin', 0.6, 0.28), cream = creamTin;
  body.add(box(0.07, 0.014, 0.03, maroon, 0, 0.017, 0, 0.004));                  // body
  body.add(box(0.034, 0.016, 0.027, maroon, -0.008, 0.031, 0, 0.005));           // cabin
  for (const sd of [-1, 1]) body.add(box(0.026, 0.008, 0.0012, glassTin, -0.008, 0.032, sd * 0.0137));   // side windows
  body.add(box(0.0012, 0.009, 0.022, glassTin, 0.0093, 0.032, 0));               // windscreen
  for (const sd of [-1, 1]) body.add(box(0.07, 0.0022, 0.001, cream, 0, 0.0215, sd * 0.0153));   // cream waist lines
  body.add(box(0.004, 0.012, 0.022, chromeTin, 0.036, 0.018, 0, 0.001));          // grille
  for (const sd of [-1, 1]) { body.add(box(0.08, 0.0025, 0.007, darkTin, 0, 0.0095, sd * 0.0165)); const hl = cyl(0.0032, 0.0032, 0.003, chromeTin, 10); hl.rotation.z = Math.PI / 2; hl.position.set(0.037, 0.027, sd * 0.01); body.add(hl); }
  const spare = cyl(0.0075, 0.0075, 0.004, darkTin, 16); spare.rotation.z = Math.PI / 2; spare.position.set(-0.038, 0.02, 0); body.add(spare);
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.022, 0.024]) for (const z of [-0.0155, 0.0155]) { const w = new THREE.Group(); w.position.set(x, 0.0085, z); const t = cyl(0.0085, 0.0085, 0.005, darkTin, 16); t.rotation.x = Math.PI / 2; w.add(t); const hub = cyl(0.0042, 0.0042, 0.0056, chromeTin, 10); hub.rotation.x = Math.PI / 2; w.add(hub); rigid(w); body.add(w); legs.push(w); }
  const key = windKey(1.1); key.rotation.y = Math.PI / 2; key.position.set(-0.014, 0.02, 0.015); body.add(key);
  root.scale.setScalar(1.35);
  return { root, legs, key, body, size: 0.1 };
}
/** clockwork pose: legs swing in diagonal pairs, body bobs on each step, the key turns */
export function poseWalker(t: Toy, phase: number, gait: number, keySpin = 0) {
  const sw = Math.sin(phase) * 0.55 * gait;
  t.legs.forEach((l, i) => { l.rotation.z = (i === 0 || i === 3 ? sw : -sw); });
  t.body.position.y = Math.abs(Math.sin(phase)) * 0.002 * gait;
  t.body.rotation.z = Math.sin(phase * 2) * 0.035 * gait;
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.5 - keySpin;
}
export function poseRocker(t: Toy, phase: number, gait: number, keySpin = 0) {
  const sw = Math.sin(phase) * 0.75 * gait;
  t.legs.forEach((l, i) => { l.rotation.z = i < 2 ? -sw : sw; });
  t.body.rotation.z = Math.sin(phase) * 0.14 * gait; t.body.position.y = Math.max(0, Math.sin(phase)) * 0.004 * gait;
  if (t.extra) for (const w of t.extra) w.rotation.y = -phase * 0.6;
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.4 - keySpin;
}
export function poseTruck(t: Toy, phase: number, now: number, keySpin = 0) {
  t.legs.forEach(w => { w.rotation.z = -phase; });
  t.body.position.y = Math.abs(Math.sin(phase * 0.5)) * 0.0012;
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.3 - keySpin;
  if (t.extra) (t.extra[0] as THREE.Mesh).visible = Math.sin(now * 14) > 0;
}
