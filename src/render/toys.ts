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
const horseBrown = paint(0x93501f, 'tin', 0.55, 0.3);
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
const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, r = 0) => { const m = new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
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

// rounded tin forms: pressed-tin bodies are ellipsoids and capsules with a crimped seam where the two halves meet
const SEG = 20;
/** an ellipsoid whose poles point along x (head to tail): the litho wraps around the barrel and runs along its length */
const ell = (rx: number, ry: number, rz: number, mat: THREE.Material, x = 0, y = 0, z = 0) => { const g = new THREE.SphereGeometry(1, SEG, 14); g.rotateZ(Math.PI / 2); g.scale(rx, ry, rz); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return m; };
const ball = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 10) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), mat); m.position.set(x, y, z); return m; };
/** the crimped seam along the spine and belly of a pressed-tin body (an ellipse ring in the xy plane) */
const seam = (rx: number, ry: number, mat: THREE.Material, x = 0, y = 0, t = 0.0011) => {
  const g = new THREE.TorusGeometry(1, 0.001, 5, 48), q = g.attributes.position as THREE.BufferAttribute;   // a unit ring, stretched to the ellipse
  for (let i = 0; i < q.count; i++) { const vx = q.getX(i), vy = q.getY(i), a = Math.atan2(vy, vx), rr = (Math.hypot(vx, vy) - 1) / 0.001 * t; q.setXYZ(i, Math.cos(a) * (rx + rr), Math.sin(a) * (ry + rr), q.getZ(i) / 0.001 * t); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(x, y, 0); return m; };
const taper = (r0: number, r1: number, h: number, mat: THREE.Material, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
const rivet = (mat: THREE.Material, x: number, y: number, z: number, r = 0.0011) => ball(r, mat, x, y, z, 6);
/** a tapered tube swept along a curve in the xy plane (necks, tails, horns): radii run from the first point to the last,
 *  the ends closed with domes, zs squashes it across (a horse's neck is flat) */
function sweep(pts: [number, number][], radii: number[], mat: THREE.Material, zs = 1, radial = 10) {
  const out: THREE.Mesh[] = []; const path = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const T = 16, geo = new THREE.TubeGeometry(path, T, 1, radial, false), q = geo.attributes.position as THREE.BufferAttribute;
  const rAt = (u: number) => { const f = u * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)), k = f - i; return radii[i] * (1 - k) + radii[i + 1] * k; };
  for (let i = 0; i <= T; i++) { const u = i / T, c = path.getPointAt(u), r = rAt(u); for (let j = 0; j <= radial; j++) { const n = i * (radial + 1) + j; q.setXYZ(n, c.x + (q.getX(n) - c.x) * r, c.y + (q.getY(n) - c.y) * r, (q.getZ(n) - c.z) * r); } }
  geo.computeVertexNormals(); out.push(new THREE.Mesh(geo, mat));
  for (const u of [0, 1]) { const c = path.getPointAt(u); out.push(ball(rAt(u), mat, c.x, c.y, 0, radial)); }
  for (const m of out) m.scale.z = zs; return out;
}
/** a turned (lathed) part from a profile of [radius, height] pairs, standing on y */
const lathe = (prof: [number, number][], mat: THREE.Material, seg = 16) => new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat);
/** a pressed-tin wheel: tyre, rolled rim, hub cap; built along y (the caller turns it onto its axle) */
function tinWheel(r: number, w: number, tyre: THREE.Material, rim: THREE.Material, hub: THREE.Material, white = false): THREE.Group {
  const g = new THREE.Group(); g.add(taper(r, r, w, tyre, 20));
  const t = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, w * 0.42, 8, 24), tyre); t.rotation.x = Math.PI / 2; g.add(t);
  if (white) for (const sd of [-1, 1]) { const ww = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72, r * 0.11, 6, 24), creamTin); ww.rotation.x = Math.PI / 2; ww.position.y = sd * w * 0.5; g.add(ww); }
  for (const sd of [-1, 1]) { const rm = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.1, 6, 20), rim); rm.rotation.x = Math.PI / 2; rm.position.y = sd * w * 0.52; g.add(rm); const cap = ball(r * 0.34, hub, 0, sd * w * 0.5, 0, 10); cap.scale.y = 0.5; g.add(cap); }
  return rigid(g);
}
export function makeCow(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('cow'), mh = tinMat('cowhead');
  body.add(ell(0.0262, 0.0128, 0.0132, m, 0, 0.031, 0));                                  // pressed-tin barrel
  body.add(seam(0.0262, 0.0128, keyMat, 0, 0.031));                                        // crimped seam over the spine
  body.add(ell(0.007, 0.0105, 0.0105, m, 0.022, 0.037, 0));                                // shoulders into the neck
  const head = ell(0.0108, 0.009, 0.0084, mh, 0.0325, 0.0435, 0); head.rotation.z = -0.25; body.add(head);
  body.add(ell(0.0058, 0.0055, 0.0072, pinkTin, 0.041, 0.0375, 0));                       // muzzle
  for (const sd of [-1, 1]) {
    body.add(ball(0.0012, darkTin, 0.0465, 0.038, sd * 0.003, 6));                         // nostrils
    for (const m of sweep([[0, 0], [0.0045, 0.0015], [0.0065, 0.0055], [0.0055, 0.0085]], [0.0019, 0.0016, 0.0012, 0.0007], creamTin, 1, 8)) { m.scale.z = 1; const p = new THREE.Group(); p.position.set(0.029, 0.051, sd * 0.0062); p.rotation.y = -sd * 1.35; p.add(m); p.updateMatrix(); m.applyMatrix4(p.matrix); body.add(m); }   // horns that curve out and up
    const ear = ell(0.0032, 0.0016, 0.0062, mh, 0.027, 0.048, sd * 0.0115); ear.rotation.x = sd * 0.45; body.add(ear);
    body.add(ball(0.0026, creamTin, 0.0375, 0.0465, sd * 0.0058, 8)); body.add(ball(0.0015, darkTin, 0.0393, 0.0468, sd * 0.0067, 6));   // painted eyes
    for (const x of [-0.016, 0, 0.016]) body.add(rivet(keyMat, x, 0.031, sd * 0.0128));   // rivets on the flank seam line
  }
  body.add(ell(0.0068, 0.0045, 0.0065, pinkTin, -0.005, 0.019, 0));                       // udder
  for (const [x, z] of [[-0.008, 0.0025], [-0.008, -0.0025], [-0.002, 0.0025], [-0.002, -0.0025]]) { const tt = taper(0.0009, 0.0007, 0.003, pinkTin, 6); tt.position.set(x, 0.0145, z); body.add(tt); }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0098, 0.0016, 6, 20), redTin); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.0; collar.position.set(0.024, 0.038, 0); collar.rotation.z = 0.35; body.add(collar);
  const bell = taper(0.0022, 0.0042, 0.0068, keyMat, 14); bell.position.set(0.027, 0.025, 0); body.add(bell); body.add(ball(0.0014, darkTin, 0.027, 0.0212, 0, 6));
  body.add(...sweep([[-0.025, 0.038], [-0.0305, 0.034], [-0.0325, 0.027], [-0.0325, 0.022]], [0.0011, 0.001, 0.0009, 0.0009], darkTin, 1, 6));
  body.add(ell(0.0028, 0.0042, 0.0028, darkTin, -0.0325, 0.0195, 0));                     // tail tuft
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.016, 0.0075], [0.016, -0.0075], [-0.016, 0.0075], [-0.016, -0.0075]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.024, z); const lg = taper(0.0043, 0.0034, 0.018, m, 10); lg.position.y = -0.009; pivot.add(lg); const hf = taper(0.0037, 0.0042, 0.0042, darkTin, 10); hf.position.y = -0.0195; pivot.add(hf); rigid(pivot); body.add(pivot); legs.push(pivot); }
  const key = windKey(1.3); key.rotation.y = Math.PI / 2; key.position.set(-0.004, 0.033, 0.012); body.add(key);
  root.scale.setScalar(1.7);   // round 15: the names left the playfield (only the called one shows), the toy can be the show (was 1.4)
  return { root, legs, key, body, size: 0.087 };
}
export function makeHorse(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('horse'), mh = tinMat('horsehead');
  // the wheeled platform tin horses of the period rolled on: a rounded red board with a brass rim
  const base = new THREE.Group(); base.add(box(0.064, 0.0052, 0.024, redTin, 0, 0.0072, 0, 0.0024)); base.add(box(0.066, 0.0013, 0.026, keyMat, 0, 0.0052, 0, 0.0006));   // red board on a thin brass rim
  for (const x of [-0.028, 0.028]) for (const z of [-0.01, 0.01]) base.add(rivet(keyMat, x, 0.0099, z, 0.0009));
  rigid(base); root.add(base);
  const wheels: THREE.Object3D[] = [];
  for (const x of [-0.024, 0.024]) for (const z of [-0.0135, 0.0135]) { const w = tinWheel(0.0056, 0.0028, darkTin, keyMat, keyMat); w.rotation.x = Math.PI / 2; w.position.set(x, 0.0056, z); root.add(w); wheels.push(w); }
  body.add(ell(0.0225, 0.0098, 0.0088, m, 0, 0.038, 0));                                   // barrel, the blanket printed round its middle
  body.add(seam(0.0225, 0.0098, keyMat, 0, 0.038));
  body.add(...sweep([[0.011, 0.041], [0.018, 0.053], [0.025, 0.063], [0.03, 0.068]], [0.0082, 0.0066, 0.0054, 0.0048], horseBrown, 0.78, 12));   // an arched neck, flat across like a real one
  const head = ell(0.0118, 0.0058, 0.0052, mh, 0.034, 0.064, 0); head.rotation.z = -0.45; body.add(head);
  body.add(ball(0.0046, horseBrown, 0.0425, 0.0592, 0, 10));                                       // muzzle
  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0007, 5, 16), keyMat); bridle.rotation.y = Math.PI / 2; bridle.rotation.x = -0.45; bridle.position.set(0.039, 0.0618, 0); body.add(bridle);
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.0021, 0.0075, 8), horseBrown); ear.position.set(0.0285, 0.0735, sd * 0.0028); ear.rotation.x = sd * 0.2; body.add(ear);
    body.add(ball(0.0019, creamTin, 0.0355, 0.0685, sd * 0.0047, 8)); body.add(ball(0.0011, darkTin, 0.0368, 0.0688, sd * 0.0055, 6));
    body.add(rivet(keyMat, 0.012, 0.038, sd * 0.0086)); body.add(rivet(keyMat, -0.012, 0.038, sd * 0.0086));
  }
  for (let i = 0; i < 6; i++) body.add(ell(0.0034, 0.0026, 0.0018, darkTin, 0.0135 + i * 0.0035, 0.0565 + i * 0.0026, 0));   // mane, a row of pressed curls
  const saddle = ell(0.0085, 0.0034, 0.0098, redTin, -0.002, 0.0475, 0); body.add(saddle);
  body.add(seam(0.0086, 0.0035, keyMat, -0.002, 0.0478, 0.0006));
  for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.0022, 0.0006, 4, 10), keyMat); st.position.set(-0.002, 0.031, sd * 0.0098); body.add(st); }
  body.add(...sweep([[-0.021, 0.042], [-0.028, 0.042], [-0.033, 0.034], [-0.034, 0.022], [-0.031, 0.016]], [0.0017, 0.0024, 0.0031, 0.0033, 0.0022], darkTin, 0.7, 8));   // the tail: a pressed-tin plume, flaring and curling under
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.016, 0.0055], [0.016, -0.0055], [-0.016, 0.0055], [-0.016, -0.0055]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.032, z); const lg = taper(0.0027, 0.0021, 0.021, horseBrown, 10); lg.position.y = -0.0105; pivot.add(lg); const hf = taper(0.0022, 0.0027, 0.0034, darkTin, 10); hf.position.y = -0.0215; pivot.add(hf); rigid(pivot); body.add(pivot); legs.push(pivot); }
  const key = windKey(1.2); key.rotation.y = Math.PI / 2; key.position.set(-0.006, 0.038, 0.008); body.add(key);
  root.scale.setScalar(2.35);
  return { root, legs, key, body, extra: wheels, size: 0.128 };
}
/** a curved tin mudguard over a wheel (half a tube, open underneath) */
function fender(r: number, w: number, mat: THREE.Material, x: number, y: number, z: number) { const g = new THREE.CylinderGeometry(r, r, w, 18, 1, true, -Math.PI / 2, Math.PI); const f = new THREE.Mesh(g, mat); f.rotation.x = Math.PI / 2; f.position.set(x, y, z); return f; }
export function makeTruck(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('truck');
  body.add(box(0.074, 0.016, 0.026, m, -0.004, 0.017, 0, 0.0055));                 // body with FIRE DEPT litho, rolled edges
  body.add(box(0.022, 0.021, 0.026, redTin, 0.03, 0.032, 0, 0.0065));              // cab with a rounded roof
  body.add(box(0.014, 0.013, 0.022, redTin, 0.045, 0.0205, 0, 0.0055));           // bonnet
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) body.add(box(0.008, 0.0007, 0.0006, darkTin, 0.045, 0.019 + i * 0.0025, sd * 0.0111));   // louvres
  body.add(box(0.0014, 0.009, 0.02, glassTin, 0.0412, 0.035, 0, 0.0006));          // windscreen
  for (const sd of [-1, 1]) body.add(box(0.012, 0.0075, 0.0012, glassTin, 0.03, 0.0345, sd * 0.0128, 0.0005));   // side windows
  body.add(box(0.003, 0.0115, 0.02, chromeTin, 0.0525, 0.0195, 0, 0.0012));        // grille
  for (let i = -3; i <= 3; i++) body.add(box(0.0008, 0.0095, 0.0008, darkTin, 0.0542, 0.0195, i * 0.0026));
  body.add(box(0.004, 0.003, 0.03, chromeTin, 0.054, 0.0105, 0, 0.0012));          // bumper
  for (const sd of [-1, 1]) body.add(box(0.05, 0.0024, 0.006, keyMat, -0.002, 0.0094, sd * 0.016, 0.0008));   // running boards
  for (const x of [-0.024, 0.03]) for (const sd of [-1, 1]) body.add(fender(0.0108, 0.0068, redTin, x, 0.0088, sd * 0.0152));
  for (const z of [-0.0075, 0.0075]) body.add(box(0.064, 0.0022, 0.0022, creamTin, -0.008, 0.0285, z, 0.0008));   // ladder rails
  for (let x = -0.036; x <= 0.02; x += 0.0065) body.add(box(0.0016, 0.0016, 0.015, creamTin, x, 0.0285, 0));
  const reel = taper(0.0055, 0.0055, 0.018, keyMat, 16); reel.rotation.x = Math.PI / 2; reel.position.set(-0.036, 0.0265, 0); body.add(reel);   // hose reel at the tail
  const bell = lathe([[0, 0.0068], [0.0013, 0.0066], [0.0017, 0.0057], [0.0024, 0.0038], [0.0037, 0.0012], [0.0046, 0.0002], [0.0042, 0]], keyMat, 18); bell.position.set(0.03, 0.0425, 0); body.add(bell);   // a turned brass bell on the cab roof
  for (const sd of [-1, 1]) { const hl = lathe([[0.0008, -0.001], [0.0022, -0.0006], [0.0034, 0.0016], [0.0037, 0.0032], [0.0033, 0.0034]], chromeTin, 16); hl.rotation.z = -Math.PI / 2; hl.position.set(0.0505, 0.0275, sd * 0.0095); body.add(hl); const lens = ball(0.0031, creamTin, 0.0535, 0.0275, sd * 0.0095, 12); lens.scale.x = 0.35; body.add(lens); }   // turned chrome lamp shells, cream lenses
  for (const x of [-0.03, -0.012, 0.006]) for (const sd of [-1, 1]) body.add(rivet(keyMat, x, 0.0235, sd * 0.0131, 0.0009));
  rigid(body);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), lampMat); lamp.position.set(0.027, 0.0445, 0.008); body.add(lamp);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.024, 0.03]) for (const z of [-0.0155, 0.0155]) { const w = new THREE.Group(); w.position.set(x, 0.0085, z); const t = tinWheel(0.0085, 0.005, darkTin, chromeTin, chromeTin, true); t.rotation.x = Math.PI / 2; w.add(t); body.add(w); legs.push(w); }
  const key = windKey(1.2); key.rotation.y = Math.PI / 2; key.position.set(-0.02, 0.018, 0.0135); body.add(key);
  root.scale.setScalar(1.8);
  return { root, legs, key, body, extra: [lamp], size: 0.122 };
}
/** a 1930s tin motor car, parked in the horse's stall until HOOVES comes true and it spins away into the horse */
export function makeCar(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const maroon = paint(0x6e1c24, 'tin', 0.6, 0.28), cream = creamTin;
  body.add(box(0.066, 0.0135, 0.027, maroon, 0, 0.0175, 0, 0.0055));               // body, rolled edges
  const cab = ell(0.0215, 0.0125, 0.0128, maroon, -0.007, 0.0255, 0); body.add(cab);  // the round-topped cabin
  for (const sd of [-1, 1]) body.add(ell(0.0135, 0.0052, 0.0012, glassTin, -0.007, 0.0315, sd * 0.0117));   // side windows
  const ws = box(0.0012, 0.0085, 0.019, glassTin, 0.0095, 0.031, 0, 0.0005); ws.rotation.z = -0.35; body.add(ws);
  for (const sd of [-1, 1]) body.add(box(0.064, 0.0018, 0.001, cream, 0, 0.0205, sd * 0.0138));   // cream waist lines
  body.add(box(0.0035, 0.0115, 0.019, chromeTin, 0.0335, 0.0175, 0, 0.0014));     // grille
  for (let i = -2; i <= 2; i++) body.add(box(0.0007, 0.0095, 0.0007, darkTin, 0.0353, 0.0175, i * 0.0032));
  body.add(box(0.0035, 0.0028, 0.03, chromeTin, 0.035, 0.0098, 0, 0.0012)); body.add(box(0.0035, 0.0028, 0.03, chromeTin, -0.035, 0.0098, 0, 0.0012));   // bumpers
  for (const x of [-0.022, 0.024]) for (const sd of [-1, 1]) body.add(fender(0.0105, 0.0066, maroon, x, 0.009, sd * 0.0152));
  for (const sd of [-1, 1]) { body.add(box(0.026, 0.0018, 0.005, darkTin, 0.001, 0.0092, sd * 0.0162, 0.0007)); body.add(ball(0.0033, chromeTin, 0.0318, 0.026, sd * 0.0098, 12)); body.add(ball(0.0023, cream, 0.0345, 0.026, sd * 0.0098, 8)); }
  const spare = tinWheel(0.0075, 0.004, darkTin, chromeTin, chromeTin, true); spare.rotation.z = Math.PI / 2; spare.position.set(-0.0365, 0.0195, 0); body.add(spare);
  rigid(body);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.022, 0.024]) for (const z of [-0.0155, 0.0155]) { const w = new THREE.Group(); w.position.set(x, 0.0085, z); const t = tinWheel(0.0085, 0.005, darkTin, chromeTin, chromeTin, true); t.rotation.x = Math.PI / 2; w.add(t); body.add(w); legs.push(w); }
  const key = windKey(1.1); key.rotation.y = Math.PI / 2; key.position.set(-0.014, 0.02, 0.0135); body.add(key);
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
