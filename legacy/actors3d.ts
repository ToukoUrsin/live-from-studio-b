// The cast as small lit figures in the studio wash: built from primitives, coloured by costume, turned three-quarters to the microphone.
// The jaw opens on the vowels the ElevenLabs timestamps mark; arms hold the script at the chest and fly up at a stray noise.
import * as THREE from 'three';

type Hat = 'ranger' | 'fedora' | 'cap' | 'cloche' | 'stetson' | 'none';
type Look = { coat: string; shirt: string; tie?: string; skin: string; hair: string; legs: string; shoes: string; skirt?: boolean; apron?: string; hat: Hat; hatC?: string; hairStyle: 'bun' | 'short' | 'slick' | 'wave' | 'grey'; h: number; bulk: number; beard?: string; stoop?: number; star?: boolean; bag?: boolean };
const LOOKS: Record<string, Look> = {
  BESS: { coat: '#9a5040', shirt: '#efe2c4', skin: '#e6b896', hair: '#6a4028', legs: '#c89a80', shoes: '#2a1810', skirt: true, apron: '#efe6d0', hat: 'none', hairStyle: 'bun', h: 1.66, bulk: 1.08 },
  MARY: { coat: '#4e6488', shirt: '#f2e8d2', skin: '#efc6a6', hair: '#c8913c', legs: '#d8b098', shoes: '#3a1a14', skirt: true, hat: 'cloche', hatC: '#8a3444', hairStyle: 'wave', h: 1.64, bulk: 0.92 },
  JIM: { coat: '#6b6a3e', shirt: '#c9c29a', tie: '#3a2a16', skin: '#d9a47e', hair: '#4a3420', legs: '#5a5636', shoes: '#2a1a0e', hat: 'ranger', hatC: '#7a6440', hairStyle: 'short', h: 1.84, bulk: 1.12, star: true },
  JERRY: { coat: '#4f6f86', shirt: '#e8e0c8', skin: '#ecb894', hair: '#9a5a2a', legs: '#3c3a34', shoes: '#2a1c12', hat: 'cap', hatC: '#9a7444', hairStyle: 'short', h: 1.8, bulk: 0.94 },
  SHERIFF: { coat: '#7a5432', shirt: '#d8c8a0', tie: '#6a1a12', skin: '#d29a76', hair: '#5a4a3a', legs: '#4a3a2a', shoes: '#2a1408', hat: 'stetson', hatC: '#d2bc8e', hairStyle: 'grey', h: 1.88, bulk: 1.3, star: true },
  THIEF: { coat: '#3e3c44', shirt: '#6a6a70', tie: '#8a2a1a', skin: '#c89a7a', hair: '#1a1410', legs: '#2c2a30', shoes: '#141010', hat: 'fedora', hatC: '#2a2826', hairStyle: 'short', h: 1.78, bulk: 0.9 },
  ANNOUNCER: { coat: '#24242e', shirt: '#f4efe4', tie: '#101014', skin: '#e2b08e', hair: '#2a1e14', legs: '#202028', shoes: '#0e0e10', hat: 'none', hairStyle: 'slick', h: 1.82, bulk: 1.0 },
  KYGER: { coat: '#5a5e66', shirt: '#eae6dc', tie: '#2a3a5a', skin: '#e8bc9c', hair: '#3a2c20', legs: '#4a4e56', shoes: '#16120e', hat: 'fedora', hatC: '#6e6a62', hairStyle: 'short', h: 1.8, bulk: 0.96, bag: true },
  TOM: { coat: '#7a6040', shirt: '#b8a888', skin: '#cf9a74', hair: '#cfc8bc', legs: '#4a4232', shoes: '#2a1c10', hat: 'cap', hatC: '#5a4a34', hairStyle: 'grey', h: 1.74, bulk: 1.04, beard: '#d8d2c8', stoop: 0.14 },
};

export type Actor = { root: THREE.Group; set: (o: { lean: number; startle: number; mouth: number; lit: number; T: number; sway: boolean; talk?: number; look?: number; jab?: number; shrug?: number }) => void };

const paperTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d')!; g.fillStyle = '#efe4c8'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#8a7a5c'; for (let y = 12; y < 90; y += 7) g.fillRect(8, y, 36 + ((y * 13) % 14), 2); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();

export function buildActor(who: string): Actor {
  const L = LOOKS[who] ?? LOOKS.JERRY;
  const mats: THREE.MeshStandardMaterial[] = [];
  const M = (color: string, rough = 0.82) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }); mats.push(m); return m; };
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const coat = M(L.coat), shirt = M(L.shirt), skin = M(L.skin, 0.7), hair = M(L.hair, 0.9), legs = M(L.legs), shoes = M(L.shoes, 0.5), dark = M('#1a0e0a', 0.6);
  const s = L.h / 1.8, bw = L.bulk;
  const root = new THREE.Group(); root.scale.setScalar(s);
  // legs and shoes (forward is +x; the figure's width runs along z)
  const legH = 0.82;
  for (const z of [-0.075, 0.075]) {
    root.add(mesh(new THREE.CylinderGeometry(0.058, 0.05, legH, 12), L.skirt ? M(L.legs) : legs, 0, legH / 2, z));
    const sh = mesh(new THREE.BoxGeometry(0.2, 0.06, 0.09), shoes, 0.04, 0.03, z); root.add(sh);
  }
  // the body pivots at the hips, so it can lean in to the microphone
  const body = new THREE.Group(); body.position.y = legH; root.add(body);
  const prof = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  if (L.skirt) { const sk = mesh(prof([[0.05, 0.12], [0.16, 0.1], [0.2, -0.1], [0.27, -0.42], [0.28, -0.46], [0.001, -0.46]]), coat); sk.scale.set(0.82, 1, 1); body.add(sk); }
  else { const hip = mesh(prof([[0.001, -0.05], [0.15 * bw, -0.04], [0.16 * bw, 0.06], [0.001, 0.08]]), legs); hip.scale.set(0.72, 1, 1); body.add(hip); }
  const torso = mesh(prof([[0.001, 0], [0.15 * bw, 0], [0.16 * bw, 0.1], [0.155 * bw, 0.22], [0.2 * bw, 0.4], [0.205 * bw, 0.47], [0.15, 0.53], [0.07, 0.56], [0.001, 0.565]]), coat); torso.scale.set(0.66, 1, 1); body.add(torso);
  // shirt front, tie, apron, badge
  const vee = mesh(new THREE.BoxGeometry(0.02, 0.2, 0.11), shirt, 0.112 * bw * 0.66 + 0.02, 0.44, 0); vee.rotation.z = 0.08; body.add(vee);
  if (L.tie) { const t = mesh(new THREE.BoxGeometry(0.02, 0.18, 0.035), M(L.tie), 0.112 * bw * 0.66 + 0.035, 0.42, 0); t.rotation.z = 0.08; body.add(t); }
  if (L.apron) { const a = mesh(new THREE.BoxGeometry(0.015, 0.62, 0.24), M(L.apron), 0.15, 0.02, 0); a.rotation.z = 0.12; body.add(a); }
  if (L.star) body.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 5), M('#d8b048', 0.3), 0.125 * bw, 0.4, -0.08).rotateZ(Math.PI / 2));
  if (L.bag) { const b = mesh(new THREE.BoxGeometry(0.1, 0.24, 0.32), M('#4a2a16', 0.5), 0, -0.3, -0.24 * bw); body.add(b); }
  // head on a neck; turned and nodding as it speaks
  const neck = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), skin, 0, 0.6, 0); body.add(neck);
  const head = new THREE.Group(); head.position.set(0.01, 0.74, 0); body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.1, 20, 16), skin); skull.scale.set(1.0, 1.14, 0.88); head.add(skull);
  const jaw = new THREE.Group(); jaw.position.set(-0.01, -0.04, 0); head.add(jaw);
  const chin = mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin, 0.025, 0, 0); chin.scale.set(1.05, 1.0, 0.95); jaw.add(chin);
  const mouth = mesh(new THREE.SphereGeometry(0.018, 10, 8), dark, 0.096, -0.048, 0); mouth.scale.set(0.5, 0.35, 1.5); head.add(mouth);
  const nose = mesh(new THREE.ConeGeometry(0.018, 0.05, 8), skin, 0.11, 0.0, 0); nose.rotation.z = -Math.PI / 2 + 0.3; head.add(nose);
  const eyes: THREE.Mesh[] = [], brows: THREE.Mesh[] = []; const seed = Math.random() * 10;
  for (const z of [-0.036, 0.036]) { const ey = mesh(new THREE.SphereGeometry(0.012, 8, 6), dark, 0.088, 0.03, z); head.add(ey); eyes.push(ey); const br = mesh(new THREE.BoxGeometry(0.012, 0.008, 0.032), hair, 0.094, 0.058, z); head.add(br); brows.push(br); head.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), skin, -0.005, 0.0, z * 2.75)); }
  if (L.beard) { const bd = mesh(new THREE.SphereGeometry(0.078, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), M(L.beard, 0.95), 0.03, -0.03, 0); bd.scale.set(1.0, 1.1, 1.0); jaw.add(bd); }
  const cap = (r: number, m: THREE.Material, y: number, sy = 1, back = 0) => { const o = mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, -back, y, 0); o.scale.set(1, sy, 0.92); head.add(o); return o; };
  cap(0.106, hair, 0.015, 1.0, 0.012);
  if (L.hairStyle === 'bun') head.add(mesh(new THREE.SphereGeometry(0.05, 12, 10), hair, -0.1, 0.05, 0));
  if (L.hairStyle === 'wave') { const w = mesh(new THREE.SphereGeometry(0.1, 14, 10), hair, -0.03, -0.03, 0); w.scale.set(0.95, 0.7, 1.08); head.add(w); }
  if (L.hairStyle === 'slick') cap(0.108, M(L.hair, 0.25), 0.02, 0.9, 0.006);
  const hatM = M(L.hatC ?? '#333', 0.85); const band = M('#1a120c', 0.6);
  const brim = (r: number, y: number, tilt = 0) => { const b = mesh(new THREE.CylinderGeometry(r, r, 0.012, 24), hatM, 0, y, 0); b.rotation.z = tilt; head.add(b); return b; };
  if (L.hat === 'ranger') { brim(0.2, 0.085); const cr = mesh(new THREE.ConeGeometry(0.105, 0.13, 4), hatM, 0, 0.15, 0); cr.rotation.y = Math.PI / 4; head.add(cr); head.add(mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.025, 20), band, 0, 0.1, 0)); }
  if (L.hat === 'stetson') { const b = brim(0.22, 0.085); b.scale.set(1, 1, 0.8); const cr = mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.13, 18), hatM, 0, 0.15, 0); head.add(cr); head.add(mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.022, 18), band, 0, 0.1, 0)); }
  if (L.hat === 'fedora') { brim(0.16, 0.08, -0.08); head.add(mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.11, 18), hatM, 0, 0.13, 0)); head.add(mesh(new THREE.CylinderGeometry(0.101, 0.101, 0.024, 18), band, 0, 0.094, 0)); }
  if (L.hat === 'cap') { cap(0.11, hatM, 0.03, 0.75); const v = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 16, 1, false, -Math.PI / 2, Math.PI), hatM, 0.07, 0.04, 0); v.rotation.z = -0.15; head.add(v); }
  if (L.hat === 'cloche') { cap(0.118, hatM, 0.0, 1.05); const b = brim(0.125, 0.0); b.scale.set(1, 1, 1); head.add(mesh(new THREE.TorusGeometry(0.115, 0.01, 6, 24).rotateX(Math.PI / 2), band, 0, 0.03, 0)); }
  // arms: shoulder, elbow; hold the script at the chest
  const arms: { sh: THREE.Group; el: THREE.Group }[] = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0, 0.47, side * 0.2 * bw); body.add(sh);
    sh.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), coat));
    sh.add(mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.28, 10), coat, 0, -0.14, 0));
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    el.add(mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.26, 10), coat, 0, -0.13, 0));
    el.add(mesh(new THREE.SphereGeometry(0.038, 10, 8), skin, 0, -0.28, 0));
    arms.push({ sh, el });
  }
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.25, 0.18), [M('#e8dcc0', 0.9), new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.9 }), M('#e8dcc0', 0.9), M('#e8dcc0', 0.9), M('#e8dcc0', 0.9), M('#e8dcc0', 0.9)]);
  body.add(paper);
  if (L.stoop) body.rotation.z = -L.stoop;
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const lerp = THREE.MathUtils.lerp;
  const glow = new THREE.Color('#ff9a40');
  return {
    root,
    set: ({ lean, startle: st, mouth: mo, lit, T, sway, talk = 0, look = 0, jab = 0, shrug = 0 }) => {
      // jab: a beat of the free hand on a word the line exclaims; shrug: shoulders up and palms out on a question
      // the speaker talks with one hand and nods on the vowels; the others turn their heads to whoever is talking
      const g = sway ? talk * Math.max(0, 0.4 + 0.35 * Math.sin(T * 2.2 + 1.3) + 0.25 * Math.sin(T * 3.7)) : 0;
      head.rotation.y = look;
      // a blink every few seconds; brows go up at a fright and move a little with the words
      const bl = sway && (T + seed) % (3.1 + seed * 0.13) < 0.13 ? 0.12 : 1;
      for (const e of eyes) e.scale.y = bl;
      brows.forEach((b, i) => { b.position.y = 0.058 + st * 0.016 + mo * talk * 0.006; b.rotation.x = (i ? -1 : 1) * st * 0.35; });
      body.rotation.z = -(L.stoop ?? 0) - lean * 0.14 + st * 0.08;
      head.rotation.z = -lean * 0.12 + st * 0.18 + (sway && mo > 0 ? Math.sin(T * 9) * 0.03 + mo * talk * 0.05 : 0) - jab * 0.09 + shrug * 0.05; head.rotation.x = shrug * 0.16;
      jaw.rotation.z = -mo * 0.28; mouth.scale.y = 0.35 + mo * 1.3; mouth.position.y = -0.048 - mo * 0.012;
      arms.forEach(({ sh, el }, i) => {
        const side = i ? 1 : -1;
        sh.rotation.z = lerp(0.12, 2.7, st) + (i ? g * 0.55 + jab * 0.85 : 0); sh.rotation.x = lerp(side * 0.22, side * 0.35, st) - (i ? g * 0.2 : 0) + side * shrug * 0.25; sh.position.y = 0.47 + shrug * 0.035;
        el.rotation.z = lerp(1.45, 0.35, st) - (i ? g * 0.45 + jab * 0.7 : 0) - (i ? shrug * 0.5 : 0); el.rotation.x = lerp(-side * 0.35, 0, st) + (i ? side * shrug * 0.7 : 0);
      });
      paper.position.set(lerp(0.27, 0.36, st), lerp(0.3, 0.95, st), 0); paper.rotation.z = lerp(0.55, 1.2, st);
      for (const m of mats) { m.emissive.copy(glow); m.emissiveIntensity = lit; }
    },
  };
}
