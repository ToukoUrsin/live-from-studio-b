// Wind-up tin toys built from primitives with lithographed canvas sheets. They move like clockwork: stiff hinges,
// stepped turns, a turning key. No human figures.
import * as THREE from 'three';
import { paintTin } from './art.ts';

function tinMat(kind: 'cow' | 'horse' | 'truck') {
  const t = new THREE.CanvasTexture(paintTin(kind)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.32 });
}
const keyMat = new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: 1, roughness: 0.25 });
const darkTin = new THREE.MeshStandardMaterial({ color: 0x1c1712, metalness: 0.6, roughness: 0.4 });
const creamTin = new THREE.MeshStandardMaterial({ color: 0xeadfc6, metalness: 0.5, roughness: 0.35 });
const redTin = new THREE.MeshStandardMaterial({ color: 0xb3261e, metalness: 0.55, roughness: 0.3 });

function windKey(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.008, 8), keyMat); shaft.rotation.z = Math.PI / 2; shaft.position.x = 0.004; g.add(shaft);
  const bow = new THREE.Group(); bow.position.x = 0.009;
  for (const s of [-1, 1]) { const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0012, 14), keyMat); lobe.rotation.z = Math.PI / 2; lobe.position.y = s * 0.004; bow.add(lobe); }
  g.add(bow); g.userData.bow = bow; return g;
}
export interface Toy { root: THREE.Group; legs: THREE.Object3D[]; key: THREE.Object3D; body: THREE.Object3D; extra?: THREE.Object3D[] }

export function makeCow(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('cow');
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.018), m); torso.position.y = 0.019; body.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.01), m); head.position.set(0.022, 0.026, 0); body.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.009), new THREE.MeshStandardMaterial({ color: 0xd99a8a, metalness: 0.4, roughness: 0.4 })); snout.position.set(0.029, 0.024, 0); body.add(snout);
  for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.0014, 0.007, 6), creamTin); horn.position.set(0.02, 0.034, s * 0.004); horn.rotation.x = s * 0.6; body.add(horn); }
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.003, 0.004, 10), keyMat); bell.position.set(0.019, 0.017, 0); body.add(bell);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.012, 0.002), darkTin); tail.position.set(-0.019, 0.02, 0); tail.rotation.z = -0.3; body.add(tail);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.012, 0.006], [0.012, -0.006], [-0.012, 0.006], [-0.012, -0.006]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.013, z); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.013, 0.004), m); leg.position.y = -0.0065; pivot.add(leg); body.add(pivot); legs.push(pivot); }
  const key = windKey(); key.rotation.y = Math.PI / 2; key.position.set(0, 0.02, 0.009); body.add(key);
  root.scale.setScalar(1.15);
  return { root, legs, key, body };
}
export function makeHorse(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('horse');
  // rocker base with wheels: tin toys of the period rolled on a little platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.003, 0.016), redTin); base.position.y = 0.004; root.add(base);
  for (const x of [-0.015, 0.015]) for (const z of [-0.009, 0.009]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 12), darkTin); w.rotation.x = Math.PI / 2; w.position.set(x, 0.0035, z); root.add(w); }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.013, 0.012), m); torso.position.y = 0.026; body.add(torso);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.008), m); neck.position.set(0.016, 0.035, 0); neck.rotation.z = -0.5; body.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.007, 0.007), m); head.position.set(0.024, 0.043, 0); head.rotation.z = -0.35; body.add(head);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.009), darkTin); mane.position.set(0.013, 0.041, 0); mane.rotation.z = -0.5; body.add(mane);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.004, 0.014), redTin); saddle.position.set(-0.002, 0.034, 0); body.add(saddle);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.014, 0.003), darkTin); tail.position.set(-0.018, 0.025, 0); tail.rotation.z = 0.4; body.add(tail);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[0.011, 0.004], [0.011, -0.004], [-0.011, 0.004], [-0.011, -0.004]]) { const pivot = new THREE.Group(); pivot.position.set(x, 0.021, z); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.003), m); leg.position.y = -0.008; pivot.add(leg); body.add(pivot); legs.push(pivot); }
  const key = windKey(); key.rotation.y = Math.PI / 2; key.position.set(-0.004, 0.026, 0.006); body.add(key);
  root.scale.setScalar(1.15);
  return { root, legs, key, body };
}
export function makeTruck(): Toy {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = tinMat('truck');
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.022), m); chassis.position.y = 0.012; body.add(chassis);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.02), redTin); cab.position.set(0.024, 0.024, 0); body.add(cab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.007, 0.016), new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.9, roughness: 0.1 })); glass.position.set(0.0325, 0.026, 0); body.add(glass);
  const ladder = new THREE.Group(); ladder.position.set(-0.004, 0.021, 0); body.add(ladder);
  for (const z of [-0.005, 0.005]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.0015, 0.0015), creamTin); rail.position.z = z; ladder.add(rail); }
  for (let x = -0.022; x <= 0.022; x += 0.0055) { const rung = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0012, 0.01), creamTin); rung.position.x = x; ladder.add(rung); }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.003, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), keyMat); bell.position.set(0.024, 0.031, 0); body.add(bell);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); lamp.position.set(0.02, 0.0325, 0.006); body.add(lamp);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.018, 0.022]) for (const z of [-0.012, 0.012]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 14), darkTin); w.rotation.x = Math.PI / 2; w.position.set(x, 0.006, z); body.add(w); legs.push(w); }
  const key = windKey(); key.rotation.y = Math.PI / 2; key.position.set(-0.015, 0.012, 0.011); body.add(key);
  root.scale.setScalar(1.05);
  return { root, legs, key, body, extra: [lamp] };
}
/** clockwork pose: legs swing in diagonal pairs, body bobs on each step, the key turns */
export function poseWalker(t: Toy, phase: number, gait: number) {
  const sw = Math.sin(phase) * 0.55 * gait;
  t.legs.forEach((l, i) => { l.rotation.z = (i === 0 || i === 3 ? sw : -sw); });
  t.body.position.y = Math.abs(Math.sin(phase)) * 0.0016 * gait;
  t.body.rotation.z = Math.sin(phase * 2) * 0.03 * gait;
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.5;
}
export function poseRocker(t: Toy, phase: number, gait: number) {
  const sw = Math.sin(phase) * 0.7 * gait;
  t.legs.forEach((l, i) => { l.rotation.z = i < 2 ? sw : -sw; });
  t.body.rotation.z = Math.sin(phase) * 0.12 * gait; t.body.position.y = Math.max(0, Math.sin(phase)) * 0.003 * gait;
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.4;
}
export function poseTruck(t: Toy, phase: number, now: number) {
  t.legs.forEach(w => { w.rotation.y = -phase; });
  const bow = t.key.userData.bow as THREE.Object3D | undefined; if (bow) bow.rotation.x = -phase * 0.3;
  if (t.extra) (t.extra[0] as THREE.Mesh).visible = Math.sin(now * 14) > 0;
}
