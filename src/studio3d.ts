// The studio in 3D: the foley table you play, the cast at the microphone, the director behind the booth glass.
import * as THREE from 'three';
import { buildActor, type Actor } from './actors3d';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PROPS, type Action, type PropId } from './props';
import ALIGN from './data/align.json';

type Anim = (t: number, p: PropRig) => void;
interface PropRig { id: PropId; group: THREE.Group; parts: Record<string, THREE.Object3D>; hit: THREE.Mesh; anchor: THREE.Vector3; t: number; anim: Anim; state: Record<string, number>; mats: THREE.MeshStandardMaterial[] }
export type Mood = 'calm' | 'happy' | 'despair' | 'cue';
const CAST = ['ANNOUNCER', 'BESS', 'JIM', 'JERRY', 'MARY', 'SHERIFF', 'THIEF', 'KYGER', 'TOM'] as const;

// ---------- procedural textures ----------
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function rnd(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const woodTex = (base: string, dark: string, seed = 3) => canvasTex(512, 512, g => {
  const r = rnd(seed); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { g.strokeStyle = dark; g.globalAlpha = 0.05 + r() * 0.12; g.lineWidth = 1 + r() * 3; const y = r() * 512; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 6 * r()); g.stroke(); }
  g.globalAlpha = 1;
});
const tileTex = () => canvasTex(512, 512, g => {
  g.fillStyle = '#6b5c48'; g.fillRect(0, 0, 512, 512); const r = rnd(9);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = 98 + r() * 14; g.fillStyle = 'rgb(' + v + ',' + (v - 10) + ',' + (v - 26) + ')'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    g.fillStyle = 'rgba(40,30,20,.35)'; for (let k = 0; k < 36; k++) { g.beginPath(); g.arc(x * 64 + 8 + (k % 6) * 9.5, y * 64 + 8 + Math.floor(k / 6) * 9.5, 1.6, 0, 7); g.fill(); }
  }
});
const curtainTex = () => canvasTex(512, 64, g => {
  const gr = g.createLinearGradient(0, 0, 512, 0);
  for (let i = 0; i <= 16; i++) { gr.addColorStop(i / 16, i % 2 ? '#3a0f0c' : '#6e1d16'); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 64);
});
const signTex = (txt: string, fg: string, bg: string) => canvasTex(512, 128, g => {
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.fillStyle = fg; g.font = 'bold 86px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 70);
});
const grilleTex = () => canvasTex(128, 256, g => { g.fillStyle = '#ccc'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#222'; for (let y = 6; y < 256; y += 8) g.fillRect(8, y, 112, 3); });

// silhouettes: one figure per character, read by outline (hat, hair, coat), never a face
// shade a black silhouette: warm dark body with a lit upper-left edge from the cast spot
function shadeFig(g: CanvasRenderingContext2D, who: string) {
  const c = g.canvas, w = c.width, h = c.height;
  const m = document.createElement('canvas'); m.width = w; m.height = h; m.getContext('2d')!.drawImage(c, 0, 0);
  const tint = (fill: string | CanvasGradient, dx = 0, dy = 0) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d')!; tg.drawImage(m, dx, dy); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = fill; tg.fillRect(0, 0, w, h); return t; };
  const coat: Record<string, [string, string]> = { BESS: ['#5a3a2e', '#1d130e'], MARY: ['#4a3a4e', '#18121a'], JIM: ['#4a4630', '#16140c'], JERRY: ['#3e4250', '#121318'], SHERIFF: ['#55402a', '#1a130c'], THIEF: ['#3a3a3a', '#101010'], ANNOUNCER: ['#3a3440', '#121016'], KYGER: ['#2e3a44', '#0e1216'], TOM: ['#5a4a34', '#1a140c'], DIRECTOR: ['#303438', '#0e1012'] };
  const [top, bot] = coat[who] ?? ['#3a2e24', '#120c08'];
  const gr = g.createLinearGradient(0, 60, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.55, bot); gr.addColorStop(1, '#0a0706');
  g.clearRect(0, 0, w, h);
  g.drawImage(tint('#f0c890', -3, -3), 0, 0);
  if (who !== 'DIRECTOR') g.drawImage(tint('#d89a5c', 3, -1), 0, 0);
  g.drawImage(tint(gr), 0, 0);
}
function glowOf(src: THREE.Texture) {
  const c = src.image as HTMLCanvasElement;
  // soft edge by down- and up-scaling (ctx.filter blur drew stripes on some GPUs)
  const s = document.createElement('canvas'); s.width = Math.max(1, c.width >> 3); s.height = Math.max(1, c.height >> 3);
  const sg = s.getContext('2d')!; sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, s.width, s.height);
  return canvasTex(c.width, c.height, g => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffb060'; g.fillRect(0, 0, c.width, c.height); });
}
function figure(who: string, pose: 'stand' | 'lean' | 'startle' = 'stand', open = false) {
  return canvasTex(256, 512, g => {
    g.fillStyle = '#000'; const cx = 128; const lean = pose === 'lean' ? 10 : 0;
    // a head in profile, turned to the microphone: brow, nose, lips and chin read in silhouette, and the jaw drops when the line is spoken
    const head = (x: number, y: number, r: number) => {
      if (who === 'DIRECTOR') { g.beginPath(); g.ellipse(x, y, r * 0.86, r, 0, 0, 7); g.fill(); return; }
      const o = open ? r * 0.22 : 0, f = (dx: number, dy: number): [number, number] => [x + dx * r, y + dy * r];
      g.beginPath(); g.ellipse(x - r * 0.12, y - r * 0.12, r * 0.9, r * 0.92, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(...f(0.3, -0.85));
      const pts: [number, number][] = [[0.68, -0.55], [0.8, -0.22], [0.78, -0.08], [1.1, 0.16], [0.86, 0.26], [0.9, 0.36], [0.8, 0.42]];
      for (const p of pts) g.lineTo(...f(p[0], p[1]));
      for (const p of [[0.88, 0.5], [0.8, 0.62], [0.84, 0.8], [0.56, 0.9], [0.2, 0.88], [0.0, 1.35], [-0.6, 1.3], [-0.7, 0.3]] as [number, number][]) g.lineTo(x + p[0] * r, y + p[1] * r + o * (p[1] > 0.45 && p[0] > 0 ? 1 : 0));
      g.closePath(); g.fill();
      if (open) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(...f(0.95, 0.42)); g.lineTo(...f(0.68, 0.46)); g.lineTo(x + 0.95 * r, y + 0.5 * r + o); g.closePath(); g.fill(); g.restore(); }
      // an ear and the eye socket, cut faintly so the face reads at a distance
      g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x + r * 0.5, y - r * 0.18, r * 0.09, r * 0.05, 0.2, 0, 7); g.fill(); g.restore();
    };
    const body = (w: number, top: number, skirt = false) => {
      g.beginPath(); g.moveTo(cx - 18 + lean, top); g.quadraticCurveTo(cx - w, top + 10, cx - w + 4, top + 60);
      if (skirt) { g.lineTo(cx - w - 4, 330); g.quadraticCurveTo(cx, 344, cx + w + 4, 330); }
      else { g.lineTo(cx - w + 10, 330); g.lineTo(cx - 8, 512); g.lineTo(cx + 8, 512); g.lineTo(cx + w - 10, 330); }
      g.lineTo(cx + w - 4, top + 60); g.quadraticCurveTo(cx + w, top + 10, cx + 18 + lean, top); g.fill();
      if (skirt) { g.fillRect(cx - 26, 330, 14, 182); g.fillRect(cx + 12, 330, 14, 182); }
    };
    const fedora = (x: number, y: number, brim = 44) => { g.beginPath(); g.ellipse(x, y, brim, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 26, y); g.quadraticCurveTo(x - 24, y - 34, x, y - 30); g.quadraticCurveTo(x + 24, y - 34, x + 26, y); g.fill(); };
    const ranger = (x: number, y: number) => { g.beginPath(); g.ellipse(x, y, 50, 6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x - 6, y - 34); g.lineTo(x, y - 26); g.lineTo(x + 6, y - 34); g.lineTo(x + 22, y); g.fill(); };
    const hx = cx + lean * 2;
    switch (who) {
      case 'BESS': body(62, 150, true); head(hx, 112, 30); g.beginPath(); g.arc(hx - 24, 96, 15, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx - 4, 88, 30, 18, -0.2, Math.PI, 0); g.fill(); break; // bun at the back, waved hair
      case 'MARY': body(58, 156, true); head(hx, 118, 28); g.beginPath(); g.ellipse(hx, 96, 40, 12, -0.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx + 2, 86, 22, 16, 0, 0, 7); g.fill(); break; // cloche
      case 'JIM': body(70, 150); head(hx, 112, 30); ranger(hx, 88); break;
      case 'JERRY': body(64, 160); head(hx, 122, 29); g.beginPath(); g.ellipse(hx, 98, 30, 14, 0, Math.PI, 0); g.fill(); g.fillRect(hx, 94, 40, 6); break; // cap
      case 'SHERIFF': body(78, 152); head(hx, 114, 31); g.beginPath(); g.ellipse(hx, 90, 60, 8, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(hx - 26, 90); g.quadraticCurveTo(hx - 30, 50, hx - 8, 60); g.quadraticCurveTo(hx, 52, hx + 8, 60); g.quadraticCurveTo(hx + 30, 50, hx + 26, 90); g.fill(); break;
      case 'THIEF': body(60, 158); head(hx, 120, 28); fedora(hx, 98, 40); g.fillRect(cx - 70, 200, 30, 8); break;
      case 'KYGER': body(56, 160); head(hx, 120, 27); fedora(hx, 98, 46); g.fillRect(cx + 40, 214, 34, 22); break; // city hat, briefcase
      case 'TOM': body(72, 146); head(hx + 6, 118, 29); g.beginPath(); g.ellipse(hx + 6, 98, 36, 6, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx + 6, 92, 26, 12, 0, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(hx + 2, 132); g.quadraticCurveTo(hx + 20, 168, hx + 34, 134); g.fill(); break; // cap, beard, stoop
      case 'ANNOUNCER': body(66, 150); head(hx, 112, 29); g.fillRect(hx - 30, 80, 60, 10); /* slick hair */ g.beginPath(); g.moveTo(cx - 6, 150); g.lineTo(cx + 6, 150); g.lineTo(cx, 168); g.fill(); break;
      case 'DIRECTOR': body(70, 150); head(hx, 112, 30); g.lineWidth = 8; g.strokeStyle = '#000'; g.beginPath(); g.arc(hx, 112, 38, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.fillRect(hx - 44, 104, 14, 24); g.fillRect(hx + 30, 104, 14, 24); break;
    }
    // startled: both arms thrown up at a noise nobody wrote in
    if (pose === 'startle') { g.lineWidth = 20; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#000'; const sy = who === 'BESS' || who === 'MARY' ? 172 : 168; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 44, sy); g.lineTo(cx + s * 78, sy - 46); g.lineTo(cx + s * 70, sy - 104); g.stroke(); g.beginPath(); g.arc(cx + s * 70, sy - 110, 11, 0, 7); g.fill(); } }
    shadeFig(g, who);
    // every actor reads from a script held at the chest: the one pale thing on a dark figure
    if (who !== 'DIRECTOR') {
      const [px, py] = pose === 'startle' ? [cx + 46, 30] : [cx + 6 + lean * 2, 214];
      g.save(); g.translate(px, py); g.rotate(pose === 'startle' ? 0.35 : pose === 'lean' ? -0.12 : -0.05);
      const pg = g.createLinearGradient(-22, 0, 22, 0); pg.addColorStop(0, '#cbbd9c'); pg.addColorStop(1, '#efe4c8');
      g.fillStyle = pg; g.fillRect(-22, 0, 44, 58); g.fillStyle = '#8a7a5c'; for (let y = 10; y < 52; y += 7) g.fillRect(-15, y, 24 + ((y * 7) % 7), 2);
      g.fillStyle = '#100a06'; g.fillRect(-26, 40, 10, 16); g.fillRect(16, 40, 10, 16); // hands
      g.restore();
    }
  });
}
function directorTex(m: Mood) {
  return canvasTex(256, 256, g => {
    g.fillStyle = '#000'; const cx = 128;
    g.beginPath(); g.ellipse(cx, 96, 28, 32, 0, 0, 7); g.fill(); // head
    g.lineWidth = 8; g.strokeStyle = '#000'; g.beginPath(); g.arc(cx, 96, 38, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.fillRect(cx - 44, 88, 14, 24); g.fillRect(cx + 30, 88, 14, 24);
    g.beginPath(); g.moveTo(cx - 20, 130); g.quadraticCurveTo(cx - 80, 140, cx - 84, 256); g.lineTo(cx + 84, 256); g.quadraticCurveTo(cx + 80, 140, cx + 20, 130); g.fill();
    g.lineWidth = 18; g.lineCap = 'round';
    const arm = (pts: number[]) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    if (m === 'despair') { arm([cx - 70, 160, cx - 70, 90, cx - 30, 70]); arm([cx + 70, 160, cx + 70, 90, cx + 30, 70]); }
    else if (m === 'happy') { arm([cx + 70, 160, cx + 100, 90, cx + 104, 40]); g.beginPath(); g.arc(cx + 104, 36, 13, 0, 7); g.fill(); arm([cx - 70, 160, cx - 60, 220]); }
    else if (m === 'cue') { arm([cx + 70, 160, cx + 116, 120, cx + 150, 110]); arm([cx - 70, 160, cx - 60, 220]); }
    else { arm([cx - 70, 160, cx - 50, 220]); arm([cx + 70, 160, cx + 50, 220]); }
  });
}

// ---------- the studio ----------
export class Studio {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; comp: EffectComposer;
  props = new Map<PropId, PropRig>(); hits: THREE.Mesh[] = [];
  cast = new Map<string, { m: THREE.Group; home: THREE.Vector3; at: THREE.Vector3; a: Actor; lit: number; mo: number; st: number; lean: number; look: number }>(); spk!: THREE.PointLight;
  speaker: string | null = null; present = new Set<string>(['ANNOUNCER']);
  dir!: { m: THREE.Mesh; tex: Record<Mood, THREE.Texture>; mood: Mood; until: number };
  onair!: { mat: THREE.MeshStandardMaterial; light: THREE.PointLight; on: boolean };
  cueLamp!: { mat: THREE.MeshStandardMaterial; light: THREE.PointLight; on: boolean };
  mic!: THREE.Group;
  hover: PropId | null = null; clock = new THREE.Clock(); raf = 0; dead = false; reduced = false;
  /** tests: draw rarely so a software GPU cannot stall the page */ sparse = new URLSearchParams(location.search).has('norender');
  private nf = 0; private slow = 0; private pinned = false; private igpu = false; fxLevel = 2; bloom!: UnrealBloomPass; vig!: ShaderPass; software = false;
  /** the light shaft and the dust in it: drawn on the GPU tiers only */ private shaft!: THREE.Group; private dust!: THREE.Points; private dust0!: Float32Array;
  /** set when even the lightest tier cannot reach 10 fps (an old CPU drawing in software): the app swaps to the 2D prop pad */ tooSlow = false; private sdt: number[] = [];
  /** the GPU name the browser reports, for the ?fps readout */ gpu = '';
  onPress: (a: PropId, ts: number) => void;
  labels = new Map<PropId, HTMLElement>(); labelRoot: HTMLElement; viewShift = 0; private lsize = new Map<HTMLElement, [number, number]>();
  private ray = new THREE.Raycaster(); private ptr = new THREE.Vector2();
  constructor(private canvas: HTMLCanvasElement, labelRoot: HTMLElement, onPress: (a: PropId, ts: number) => void) {
    this.onPress = onPress; this.labelRoot = labelRoot;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // a software GPU (SwiftShader, llvmpipe) gets the light tier from the first frame: no MSAA, no bloom, no shadows, half resolution
    this.gpu = glName(); this.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(this.gpu) && !new URLSearchParams(location.search).has('hq'); // hq: captures on a software GPU at full quality
    // an integrated or mobile GPU starts on the lightest tier, and a tier this GPU stepped down to before is where the next visit starts
    this.igpu = !this.software && /intel|iris|uhd|hd graphics|mali|adreno|powervr/i.test(this.gpu);
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !this.software, powerPreference: 'high-performance' });
    r.setPixelRatio(this.software ? Math.max(0.35, Math.min(1, Math.sqrt(300000 / Math.max(1, innerWidth * innerHeight)))) : Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.25;
    this.scene.background = new THREE.Color('#0d0906'); this.scene.fog = new THREE.Fog('#0d0906', 6, 14);
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
    this.build();
    // the composer draws into a multisampled target (4x MSAA) on a GPU: the context's own antialias never reaches the passes
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.software ? 0 : 4 }));
    this.comp.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82); this.comp.addPass(this.bloom);
    this.vig = new ShaderPass(VignetteShader); this.vig.uniforms.offset.value = 0.95; this.vig.uniforms.darkness.value = 1.15; this.comp.addPass(this.vig);
    this.comp.addPass(new OutputPass());
    canvas.addEventListener('pointerdown', this.pd);
    canvas.addEventListener('pointermove', this.pm);
    // ?fx=2|1|0|-1 pins a quality tier (full, no bloom, no shadows, lightest) for measurement; the tier then stays put
    const pin = new URLSearchParams(location.search).get('fx'); if (pin !== null && /^-?[0-2]$/.test(pin)) { this.pinned = true; this.setFx(this.software ? Math.min(+pin, -1) : +pin); }
    else if (!this.software) { let saved = NaN; try { const s = JSON.parse(localStorage.getItem('sb.fx') ?? 'null'); if (s?.gpu === this.gpu) saved = s.level; } catch { /* none */ } const start = Math.min(this.igpu ? -1 : 2, Number.isFinite(saved) ? saved : 2); if (start < 2) this.setFx(start); }
    this.resize();
    const loop = () => { if (this.dead) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  private mat(color: string, rough = 0.6, metal = 0, map?: THREE.Texture) { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); if (map) m.map = map; return m; }

  private build() {
    const S = this.scene;
    // room
    const wood = woodTex('#5a3a22', '#21140a', 5); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(6, 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), this.mat('#ffffff', 0.7, 0, wood)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
    const tiles = tileTex(); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(5, 2);
    const wallM = this.mat('#ffffff', 0.95, 0, tiles);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.5), wallM); back.position.set(0, 2.25, -6); S.add(back);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.5), wallM); w.position.set(sx * 5, 2.25, -1); w.rotation.y = -sx * Math.PI / 2; S.add(w); }
    // curtains on the sides of the back wall
    const ct = curtainTex(); ct.wrapS = THREE.RepeatWrapping; ct.repeat.set(3, 1);
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2, 40, 1), this.mat('#ffffff', 0.9, 0, ct)); const pos = c.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * 0.06); c.geometry.computeVertexNormals(); c.position.set(sx * 3.9, 2.1, -5.85); S.add(c); }
    // booth window with the director
    const frameM = this.mat('#2a1b10', 0.5);
    const win = new THREE.Group(); win.position.set(1.5, 1.72, -5.65); S.add(win);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), new THREE.MeshBasicMaterial({ color: '#5f8590' })); glow.position.z = -0.25; win.add(glow);
    for (const [w, h, x, y] of [[2.9, 0.14, 0, 0.62], [2.9, 0.14, 0, -0.62], [0.14, 1.36, -1.38, 0], [0.14, 1.36, 1.38, 0], [0.06, 1.2, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameM); b.position.set(x, y, 0); win.add(b); }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.15), new THREE.MeshStandardMaterial({ color: '#9fc0c8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12 })); win.add(glass);
    const dtex = { calm: directorTex('calm'), happy: directorTex('happy'), despair: directorTex('despair'), cue: directorTex('cue') } as Record<Mood, THREE.Texture>;
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: dtex.calm, transparent: true, color: '#0b0a09' })); dm.position.set(-0.6, -0.08, -0.15); win.add(dm);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.2), this.mat('#1c120a')); desk.position.set(0, -0.45, -0.1); win.add(desk);
    this.dir = { m: dm, tex: dtex, mood: 'calm', until: 0 };
    // ON AIR sign
    const om = new THREE.MeshStandardMaterial({ color: '#200604', emissive: '#ff2a14', emissiveIntensity: 0.05, emissiveMap: signTex('ON AIR', '#fff', '#300'), map: signTex('ON AIR', '#5a3a30', '#1a0806') });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.08), [frameM, frameM, frameM, frameM, om, frameM]); sign.position.set(-0.75, 2.5, -4.1); sign.scale.setScalar(0.8); S.add(sign);
    const ol = new THREE.PointLight('#ff3a20', 0, 3.5, 2); ol.position.set(-0.75, 2.42, -3.9); S.add(ol);
    this.onair = { mat: om, light: ol, on: false };
    // the cyc behind the cast: a warm wash so the actors read as figures, not puppets
    const cyc = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3), new THREE.MeshBasicMaterial({ color: '#c88a4a', transparent: true, opacity: 0.0 })); cyc.position.set(-1.3, 1.5, -4.4); S.add(cyc);
    const screenTex = canvasTex(512, 512, g => { const gr = g.createRadialGradient(256, 300, 10, 256, 290, 256); gr.addColorStop(0, 'rgba(236,190,128,1)'); gr.addColorStop(0.35, 'rgba(168,104,56,0.9)'); gr.addColorStop(0.7, 'rgba(70,40,20,0.55)'); gr.addColorStop(1, 'rgba(13,9,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.4), new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, depthWrite: false })); screen.position.set(-1.3, 1.5, -4.25); S.add(screen);
    // mics: ribbon mic for the cast, a second for the announcer
    this.mic = this.ribbonMic(); this.mic.position.set(-0.25, 0, -3.0); S.add(this.mic);
    const am = this.ribbonMic(); am.position.set(1.55, 0, -2.9); am.scale.setScalar(0.9); S.add(am);
    // cast silhouettes
    const homes: Record<string, [number, number]> = { BESS: [-1.4, -3.6], JIM: [-0.9, -3.65], JERRY: [0.4, -3.65], MARY: [0.9, -3.6], SHERIFF: [-1.9, -3.65], THIEF: [1.4, -3.7], ANNOUNCER: [1.55, -3.3], KYGER: [1.4, -3.7], TOM: [-1.9, -3.65] };
    for (const who of CAST) {
      const a = buildActor(who); const m = a.root;
      const [x, z] = homes[who]; const home = new THREE.Vector3(x, 0, z);
      m.position.copy(home); m.visible = who === 'ANNOUNCER'; S.add(m);
      this.cast.set(who, { m, home, at: home.clone(), a, lit: 0, mo: 0, st: 0, lean: 0, look: 0 });
    }
    // a warm key that finds whoever is at the microphone
    this.spk = new THREE.PointLight('#ffcf98', 0, 2.6, 1.6); this.spk.position.set(-0.25, 2.3, -2.4); S.add(this.spk);
    // lights: a key over the table, a warm pool on the cast, a cool booth, practicals
    S.add(new THREE.HemisphereLight('#ffe2b8', '#1a0e06', 0.35));
    const key = new THREE.SpotLight('#ffd7a0', 26, 7, 0.75, 0.6, 1.6); key.position.set(0.3, 3.1, 1.9); key.target.position.set(0, 0.8, 0.25); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; S.add(key, key.target);
    const castL = new THREE.SpotLight('#ffbf80', 14, 9, 0.6, 0.7, 1.4); castL.position.set(-0.2, 3.6, -1.0); castL.target.position.set(-0.2, 0.5, -3.6); S.add(castL, castL.target);
    // a back light over the cast: a bright edge on heads and shoulders so they stand off the cyc
    const rim = new THREE.SpotLight('#ffe8c8', 30, 6, 0.62, 0.5, 1.4); rim.position.set(-0.3, 3.4, -5.4); rim.target.position.set(-0.2, 1.3, -3.3); S.add(rim, rim.target);
    // the cast spot as a shaft of light with dust in it (additive, no depth write)
    this.shaft = new THREE.Group(); S.add(this.shaft);
    { const from = castL.position.clone(), to = new THREE.Vector3(-0.2, 0.0, -3.75), len = from.distanceTo(to);
      const st = canvasTex(4, 128, g => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.8, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); }, false);
      // three nested cones: a brighter core and a soft edge
      for (const [k, op] of [[1, 0.02], [0.75, 0.022], [0.5, 0.026]]) { const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * k, 1.25 * k, len, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#ffc488', alphaMap: st, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        cone.position.copy(from).lerp(to, 0.5); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()); this.shaft.add(cone); }
      const N = 320, P = new Float32Array(N * 3), rr = rnd(9);
      for (let i = 0; i < N; i++) { const k = 0.3 + rr() * 0.65, a = rr() * Math.PI * 2, rad = Math.sqrt(rr()) * (0.06 + 1.19 * k) * 0.9; const c = from.clone().lerp(to, k); P[i * 3] = c.x + Math.cos(a) * rad; P[i * 3 + 1] = c.y + (rr() - 0.5) * 0.3; P[i * 3 + 2] = c.z + Math.sin(a) * rad; }
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(P.slice(), 3)); this.dust0 = P;
      const dt = canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }, false);
      this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#ffd9a8', size: 0.014, map: dt, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.shaft.add(this.dust); }
    const booth = new THREE.PointLight('#8fb8c8', 3, 3, 2); booth.position.set(1.5, 2.1, -6.6); S.add(booth);
    // the foley table
    const tw = woodTex('#7a5232', '#2c1a0c', 11);
    const tm = this.mat('#ffffff', 0.55, 0, tw);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.9), tm); top.position.set(0, 0.78, 0.27); top.receiveShadow = true; top.castShadow = true; S.add(top);
    for (const [x, z] of [[-0.88, -0.14], [0.88, -0.14], [-0.88, 0.68], [0.88, 0.68]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), tm); l.position.set(x, 0.38, z); S.add(l); }
    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 0.02), tm); apron.position.set(0, 0.69, 0.72); S.add(apron);
    // the cue lamp on the table edge
    const lampM = new THREE.MeshStandardMaterial({ color: '#3a2a10', emissive: '#ffae3a', emissiveIntensity: 0.02, roughness: 0.3 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lampM); lamp.position.set(0.82, 0.81, 0.64); S.add(lamp);
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.03, 24), this.mat('#151515', 0.4, 0.6)); lb.position.set(0.82, 0.81, 0.64); S.add(lb);
    const ll = new THREE.PointLight('#ffae3a', 0, 1.6, 2); ll.position.set(0.82, 0.95, 0.62); S.add(ll);
    this.cueLamp = { mat: lampM, light: ll, on: false };
    this.buildProps();
  }

  private ribbonMic() {
    const g = new THREE.Group(); const chrome = this.mat('#d8d8d8', 0.2, 1); const dark = this.mat('#1b1b1b', 0.5, 0.5);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 32), dark); base.position.y = 0.02; g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 12), chrome); pole.position.y = 0.77; g.add(pole);
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 8, 24, Math.PI), chrome); yoke.position.y = 1.56; yoke.rotation.z = Math.PI; g.add(yoke);
    const gm = new THREE.MeshStandardMaterial({ color: '#cfcfcf', roughness: 0.35, metalness: 0.9, map: grilleTex() });
    const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 8, 24), gm); cap.position.y = 1.6; g.add(cap);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.006, 8, 32), chrome); band.position.y = 1.6; band.rotation.x = Math.PI / 2; g.add(band);
    return g;
  }

  // ---------- props ----------
  private buildProps() {
    const brass = this.mat('#b8893a', 0.3, 1), bak = this.mat('#151210', 0.35, 0.1), oak = this.mat('#8a5a30', 0.6), dk = this.mat('#3a2414', 0.6), steel = this.mat('#9aa0a6', 0.35, 1), red = this.mat('#8c1a14', 0.6), leather = this.mat('#5b3420', 0.85), glassM = new THREE.MeshStandardMaterial({ color: '#cfe6ea', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35 }), cork = this.mat('#b98a5a', 0.9), cello = new THREE.MeshStandardMaterial({ color: '#e6d39a', roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.75 }), coco = this.mat('#5a3a1e', 0.95), paper = this.mat('#e8dcc0', 0.8);
    const B = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; return o; };
    const C = (rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = true; return o; };
    const Sp = (r: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); o.position.set(x, y, z); o.castShadow = true; return o; };
    const pivot = (x: number, y: number, z: number, ...kids: THREE.Object3D[]) => { const p = new THREE.Group(); p.position.set(x, y, z); p.add(...kids); return p; };
    const spring = (t: number, f = 18, d = 6) => Math.exp(-d * t) * Math.sin(f * t);
    const make = (id: PropId, x: number, z: number, build: (g: THREE.Group, parts: Record<string, THREE.Object3D>) => void, anim: Anim, hit: [number, number, number], y = 0.81, ry = 0) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (y > 0) g.scale.setScalar(1.25); const parts: Record<string, THREE.Object3D> = {}; build(g, parts);
      g.traverse(o => { const mm = o as THREE.Mesh; if (mm.isMesh && (mm.material as THREE.Material).type === 'MeshStandardMaterial') mm.material = (mm.material as THREE.Material).clone(); });
      const hm = new THREE.Mesh(new THREE.BoxGeometry(...hit), new THREE.MeshBasicMaterial({ visible: false })); hm.position.y = hit[1] / 2; hm.userData.prop = id; g.add(hm);
      g.userData.pid = id; this.scene.add(g); this.hits.push(hm);
      const mats: THREE.MeshStandardMaterial[] = []; g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (m && m.isMeshStandardMaterial && !mats.includes(m)) mats.push(m); });
      const anchor = y > 0 ? new THREE.Vector3(0, 0, hit[2] / 2) : new THREE.Vector3(0, 0.95, 0.1); this.props.set(id, { id, group: g, parts, hit: hm, anchor, t: 99, anim, state: {}, mats });
    };
    // back row (z ~ 0.0): telephone things, doors, knock block, turntable
    make('bell', -0.7, 0, (g, p) => { g.add(B(0.2, 0.1, 0.12, oak)); const d1 = Sp(0.045, brass, -0.05, 0.11, 0); const d2 = Sp(0.045, brass, 0.05, 0.11, 0); d1.scale.y = d2.scale.y = 0.6; g.add(d1, d2); p.d1 = d1; p.d2 = d2; p.h = pivot(0, 0.1, 0, C(0.005, 0.005, 0.06, steel, 0, 0, 0)); g.add(p.h); },
      (t, r) => { const a = t < 0.9 ? Math.sin(t * 90) * 0.35 * (1 - t / 0.9) : 0; r.parts.h.rotation.z = a; r.parts.d1.position.x = -0.05 + a * 0.004; }, [0.24, 0.2, 0.16]);
    make('phone', -0.46, 0.02, (g, p) => { g.add(C(0.055, 0.065, 0.02, bak)); g.add(C(0.014, 0.018, 0.24, bak, 0, 0.02)); const mp = C(0.03, 0.02, 0.04, bak, 0, 0.26); mp.rotation.x = 0.5; g.add(mp); const hook = B(0.06, 0.008, 0.01, steel, 0.04, 0.22); g.add(hook); const rec = new THREE.Group(); rec.add(C(0.016, 0.016, 0.1, bak, 0, -0.05)); const ear = C(0.028, 0.02, 0.03, bak, 0, -0.08); rec.add(ear); rec.position.set(0.07, 0.23, 0); g.add(rec); p.rec = rec; },
      (t, r) => { const off = r.state.off ?? 0; const k = Math.min(1, t / 0.18); const v = off ? k : 1 - k; r.parts.rec.position.set(0.07 + v * 0.06, 0.23 + v * 0.1, v * 0.06); r.parts.rec.rotation.z = -v * 0.9; }, [0.2, 0.32, 0.16]);
    make('door_slam', -0.2, -0.02, (g, p) => { g.add(B(0.26, 0.02, 0.14, dk)); g.add(B(0.02, 0.24, 0.02, dk, -0.12, 0.02, -0.05)); const door = new THREE.Group(); door.add(B(0.22, 0.2, 0.02, oak, 0.11, 0, 0)); door.position.set(-0.12, 0.03, -0.04); door.rotation.y = -1.1; g.add(door); p.door = door; },
      (t, r) => { const k = t < 0.09 ? 1.1 * (1 - t / 0.09) : t < 1.4 ? spring(t - 0.09, 30, 9) * 0.05 + Math.min(1.1, Math.max(0, (t - 0.6) * 1.4)) * 0 : Math.min(1.1, (t - 1.4) * 2); r.parts.door.rotation.y = -Math.max(0, k); }, [0.3, 0.28, 0.2]);
    make('door_open', 0.08, -0.04, (g, p) => { g.add(B(0.24, 0.02, 0.12, dk)); g.add(B(0.02, 0.3, 0.02, dk, -0.11, 0.02, -0.03)); g.add(B(0.02, 0.3, 0.02, dk, 0.11, 0.02, -0.03)); g.add(B(0.24, 0.02, 0.02, dk, 0, 0.32, -0.03)); const door = new THREE.Group(); door.add(B(0.2, 0.28, 0.015, this.mat('#9a6a3a', 0.55), 0.1, 0, 0)); const knob = Sp(0.012, brass, 0.18, 0.13, 0.015); door.add(knob); door.position.set(-0.1, 0.03, -0.03); g.add(door); p.door = door; p.knob = knob; },
      (t, r) => { const o = t < 1.4 ? Math.sin(Math.min(1, t / 1.4) * Math.PI) * 1.0 : 0; r.parts.door.rotation.y = -o; }, [0.28, 0.36, 0.18]);
    make('knock', -0.72, 0.3, (g, p) => { g.add(B(0.16, 0.08, 0.1, oak)); const m = new THREE.Group(); const head = B(0.04, 0.04, 0.07, dk, 0, 0, 0); head.position.set(0.0, 0.0, 0); const hdl = C(0.008, 0.008, 0.12, oak, 0.06, -0.02, 0); hdl.rotation.z = Math.PI / 2; m.add(head, hdl); m.position.set(-0.02, 0.09, 0); g.add(m); p.m = m; },
      (t, r) => { const tap = (u: number) => u > 0 && u < 0.16 ? Math.sin(u / 0.16 * Math.PI) : 0; r.parts.m.position.y = 0.09 + 0.06 * Math.max(tap(t), tap(t - 0.2), tap(t - 0.4)); }, [0.2, 0.2, 0.14]);
    make('motor', 0.42, 0, (g, p) => { g.add(B(0.34, 0.08, 0.3, dk)); const pl = C(0.13, 0.13, 0.01, bak, -0.02, 0.08); g.add(pl); const rec = new THREE.Group(); rec.add(C(0.125, 0.125, 0.004, this.mat('#0a0a0a', 0.25), 0, 0)); rec.add(C(0.04, 0.04, 0.005, this.mat('#a22', 0.6), 0, 0)); rec.position.set(-0.02, 0.092, 0); g.add(rec); p.rec = rec; const arm = new THREE.Group(); const ab = B(0.16, 0.01, 0.012, steel, -0.08, 0, 0); arm.add(ab); arm.position.set(0.14, 0.105, -0.1); arm.rotation.y = 0.6; g.add(arm); p.arm = arm; },
      (t, r) => { r.parts.arm.rotation.y = r.state.on ? 0.95 : 0.4; }, [0.36, 0.14, 0.32]);
    make('motor_up', 0.26, 0.3, (g, p) => { g.add(B(0.1, 0.06, 0.1, dk)); const k = C(0.035, 0.04, 0.03, bak, 0, 0.06); g.add(k); const tick = B(0.006, 0.006, 0.03, this.mat('#eee', 0.4), 0, 0.09, 0.015); const kg = new THREE.Group(); kg.add(k, tick); g.add(kg); p.k = kg; },
      (t, r) => { r.parts.k.rotation.y = -Math.min(1, t / 0.6) * 2.2 * (r.state.up ? 1 : 0); }, [0.14, 0.12, 0.14]);
    make('gears', 0.5, 0.3, (g, p) => { g.add(B(0.16, 0.14, 0.14, oak)); const c = new THREE.Group(); const arm = B(0.012, 0.09, 0.012, steel, 0, 0, 0); const knob = C(0.012, 0.012, 0.04, dk, 0, 0.08, 0); knob.rotation.z = Math.PI / 2; c.add(arm, knob); c.position.set(0.09, 0.07, 0); c.rotation.x = 0; g.add(c); p.c = c; },
      (t, r) => { r.parts.c.rotation.x = t < 0.8 ? t * 22 : 0; }, [0.22, 0.2, 0.18]);
    make('siren', 0.72, 0.04, (g, p) => { g.add(B(0.06, 0.1, 0.06, dk)); const drum = C(0.05, 0.05, 0.08, this.mat('#a33a2a', 0.45, 0.6), 0, 0, 0, 32); drum.rotation.z = Math.PI / 2; drum.position.set(0, 0.14, 0); g.add(drum); const c = new THREE.Group(); c.add(B(0.012, 0.1, 0.012, steel)); c.position.set(0.05, 0.14, 0); g.add(c); p.c = c; p.drum = drum; },
      (t, r) => { r.parts.c.rotation.x = t < 2 ? t * 30 * (1 - t / 4) : 0; }, [0.2, 0.22, 0.18], 0.81, -0.5);
    // front row (z ~ 0.42): car things, fight things, decoys
    make('horn', 0.74, 0.32, (g, p) => { const tr = C(0.05, 0.012, 0.22, brass, 0, 0, 0); tr.rotation.z = Math.PI / 2; tr.position.set(0.02, 0.05, 0); g.add(tr); const bulb = Sp(0.045, this.mat('#2a2a2a', 0.8), -0.13, 0.05, 0); g.add(bulb); p.bulb = bulb; g.add(B(0.1, 0.02, 0.06, dk, 0.02, 0)); },
      (t, r) => { const s = t < 0.5 ? 1 - Math.sin(t / 0.5 * Math.PI) * 0.4 : 1; r.parts.bulb.scale.set(s, 1 / Math.sqrt(s), 1 / Math.sqrt(s)); }, [0.3, 0.12, 0.14]);
    make('squeal', 0.44, 0.56, (g, p) => { g.add(B(0.18, 0.015, 0.12, dk)); const gl = B(0.16, 0.12, 0.006, glassM, 0, 0.015, -0.03); g.add(gl); const ck = C(0.014, 0.014, 0.04, cork, 0, 0.07, 0.0); ck.rotation.x = Math.PI / 2; g.add(ck); p.ck = ck; },
      (t, r) => { r.parts.ck.position.x = t < 1.2 ? Math.sin(t * 16) * 0.05 : 0; }, [0.22, 0.16, 0.16]);
    make('punch', -0.46, 0.32, (g, p) => { const ch = Sp(0.07, leather, 0, 0.05, 0); ch.scale.set(1.3, 0.6, 1); g.add(ch); p.ch = ch; },
      (t, r) => { const s = t < 0.35 ? 1 - Math.exp(-t * 14) * Math.sin(t * 40) * 0.35 : 1; r.parts.ch.scale.set(1.3 * (2 - s), 0.6 * s, 1 * (2 - s) * 0.95 + 0.05); }, [0.2, 0.1, 0.16]);
    make('gunshot', -0.2, 0.32, (g, p) => { const gun = new THREE.Group(); gun.add(B(0.14, 0.025, 0.025, bak, 0.02, 0.04)); const grip = B(0.03, 0.07, 0.025, this.mat('#5a3a1e', 0.6), -0.04, -0.015); grip.rotation.z = -0.3; gun.add(grip); gun.position.y = 0.0; gun.rotation.y = 0.4; g.add(gun); p.gun = gun; const fl = new THREE.PointLight('#ffcf7a', 0, 1.6, 2); fl.position.set(0.12, 0.06, 0); g.add(fl); p.fl = fl; },
      (t, r) => { r.parts.gun.rotation.z = t < 0.4 ? spring(t, 20, 9) * 0.5 : 0; (r.parts.fl as THREE.PointLight).intensity = t < 0.08 ? 8 : 0; }, [0.2, 0.12, 0.14]);
    make('cowbell', -0.66, 0.56, (g, p) => { g.add(B(0.02, 0.18, 0.02, dk, 0, 0, -0.04)); const bell = new THREE.Group(); const b = C(0.035, 0.055, 0.09, this.mat('#4a3a2a', 0.5, 0.7), 0, -0.09, 0, 4); b.rotation.y = Math.PI / 4; bell.add(b); bell.position.set(0, 0.17, 0); g.add(bell); p.bell = bell; g.add(B(0.1, 0.012, 0.03, dk, 0, 0.17, -0.03)); },
      (t, r) => { r.parts.bell.rotation.z = t < 1.2 ? spring(t, 16, 3.5) * 0.5 : 0; }, [0.14, 0.22, 0.14]);
    make('coconuts', -0.38, 0.56, (g, p) => { const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), coco); h1.rotation.x = Math.PI; h1.position.set(-0.04, 0.05, 0); h1.castShadow = true; const h2 = h1.clone(); h2.position.x = 0.07; g.add(h1, h2); p.h1 = h1; p.h2 = h2; },
      (t, r) => { const st = (u: number) => u > 0 && u < 0.18 ? Math.sin(u / 0.18 * Math.PI) * 0.05 : 0; r.parts.h1.position.y = 0.05 + st(t) + st(t - 0.36) + st(t - 0.72); r.parts.h2.position.y = 0.05 + st(t - 0.18) + st(t - 0.54) + st(t - 0.9); }, [0.22, 0.12, 0.14]);
    make('bird', -0.1, 0.58, (g, p) => { const w = new THREE.Group(); const b = Sp(0.03, this.mat('#7a8a5a', 0.4), 0, 0.03, 0); b.scale.set(1, 0.8, 1); const s = C(0.008, 0.01, 0.08, this.mat('#7a8a5a', 0.4), 0.05, 0.02, 0); s.rotation.z = Math.PI / 2; w.add(b, s); g.add(w); p.w = w; },
      (t, r) => { r.parts.w.rotation.x = t < 0.8 ? Math.sin(t * 50) * 0.15 : 0; r.parts.w.position.y = t < 0.8 ? 0.03 : 0; }, [0.16, 0.1, 0.12]);
    make('cellophane', 0.16, 0.56, (g, p) => { const ge = new THREE.IcosahedronGeometry(0.055, 2); const pos = ge.attributes.position; const rr = rnd(4); for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(0.75 + rr() * 0.45); pos.setXYZ(i, v.x, v.y, v.z); } ge.computeVertexNormals(); const c = new THREE.Mesh(ge, cello); c.position.y = 0.05; g.add(c); p.c = c; },
      (t, r) => { const j = t < 1.2 ? 1 + Math.sin(t * 60) * 0.08 : 1; r.parts.c.scale.set(j, 2 - j, j); r.parts.c.rotation.y = t < 1.2 ? t * 2 : 0; }, [0.16, 0.14, 0.14]);
    // floor stands at the table's ends: thunder sheet (right), wind machine (left)
    make('thunder', 1.3, -0.75, (g, p) => { g.add(B(0.04, 1.4, 0.04, dk, -0.32, 0)); g.add(B(0.04, 1.4, 0.04, dk, 0.32, 0)); g.add(B(0.68, 0.04, 0.04, dk, 0, 1.4)); const sh = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.74, 12, 20), new THREE.MeshStandardMaterial({ color: '#5d656a', metalness: 0.7, roughness: 0.38, side: THREE.DoubleSide })); m.position.y = -0.4; m.castShadow = true; sh.add(m); sh.position.set(0, 1.36, 0); g.add(sh); p.sh = sh; p.m = m; },
      (t, r) => { r.parts.sh.rotation.x = t < 2.4 ? spring(t, 9, 1.6) * 0.18 : 0; r.parts.sh.rotation.z = t < 2.4 ? spring(t, 13, 2) * 0.05 : 0; }, [0.72, 1.5, 0.3], 0, -0.25);
    make('wind', -1.12, -0.35, (g, p) => { g.add(B(0.05, 0.9, 0.05, dk, -0.25, 0)); g.add(B(0.05, 0.9, 0.05, dk, 0.25, 0)); const drum = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const sl = B(0.5, 0.025, 0.04, oak, 0, 0, 0); sl.position.set(0, Math.sin(a) * 0.2, Math.cos(a) * 0.2); sl.rotation.x = -a; drum.add(sl); } drum.position.y = 1.0; g.add(drum); const cv = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.46, 24, 1, true, -0.4, 2.6), new THREE.MeshStandardMaterial({ color: '#d8c8a0', roughness: 0.95, side: THREE.DoubleSide })); cv.rotation.z = Math.PI / 2; cv.position.y = 1.0; g.add(cv); const c = new THREE.Group(); c.add(B(0.02, 0.18, 0.02, steel)); c.position.set(0.29, 1.0, 0); g.add(c); p.drum = drum; p.c = c; },
      (t, r) => { const a = t < 2.4 ? t * 6 * (1 - t / 4.8) : 0; r.parts.drum.rotation.x = a; r.parts.c.rotation.x = a; }, [0.7, 1.3, 0.5], 0, 0.6);
    // labels
    for (const p of PROPS) {
      const el = document.createElement('div'); el.className = 'plabel' + (p.decoy ? ' decoy' : ''); el.innerHTML = '<kbd>' + p.key.toUpperCase() + '</kbd><span>' + p.tag + '</span>';
      // a label's text can lie over another prop's model: the model drawn under the pointer wins, the key chip always fires its own prop
      el.addEventListener('pointerdown', e => { e.preventDefault(); const m = (e.target as HTMLElement).tagName === 'KBD' ? null : this.pick(e, true); this.onPress(m ?? p.id, e.timeStamp); });
      this.labelRoot.appendChild(el); this.labels.set(p.id, el);
    }
    void paper;
  }

  // ---------- API ----------
  /** A prop was played: animate it. state carries table state (phone off hook, record on, volume up). */
  fire(act: Action, state: { offHook: boolean; motorOn: boolean }) {
    const id: PropId = act === 'motor_stop' ? 'motor' : act;
    const p = this.props.get(id); if (!p) return;
    p.t = 0; p.state.off = state.offHook ? 1 : 0; p.state.on = state.motorOn ? 1 : 0;
    if (id === 'motor_up') p.state.up = 1;
    if (id === 'motor') { this.props.get('motor_up')!.state.up = 0; }
    const el = this.labels.get(id); if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
    // the sound, written out in the air above the prop like a 1930s comic; the camera gives a small kick
    {
      const word = act === 'motor_stop' ? 'SCRITCH' : act === 'phone' && !state.offHook ? 'CLICK' : POP[id];
      const v = p.anchor.clone(); p.group.localToWorld(v); v.y += 0.12; v.project(this.cam);
      const pe = document.createElement('div'); pe.className = 'pop'; pe.textContent = word;
      pe.style.left = ((v.x + 1) / 2 * this.canvas.clientWidth).toFixed(0) + 'px'; pe.style.top = ((1 - v.y) / 2 * this.canvas.clientHeight).toFixed(0) + 'px';
      pe.style.setProperty('--r', ((Math.random() - 0.5) * 16).toFixed(1) + 'deg');
      this.labelRoot.appendChild(pe); setTimeout(() => pe.remove(), 1000);
      this.kick = Math.min(0.05, this.kick + 0.025);
    }
    document.querySelectorAll('.pad [data-prop="' + id + '"]').forEach(b => { b.classList.remove('hit'); void (b as HTMLElement).offsetWidth; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 180); });
  }
  setSpeaker(who: string | null) { this.speaker = who; if (who) this.present.add(who); }
  /** the line being spoken: the speaker's jaw follows its vowels, timed by the ElevenLabs character timestamps */
  private talkLine: { who: string; at: number; m: number[] } | null = null; private acc: { who: string; t: number; k: '!' | '?' }[] = []; now: () => number = () => 0;
  talk(who: string, id: string, at: number, trimmed?: number[], text?: string, words?: [number, number, number, number][]) {
    const m = trimmed ?? (ALIGN as Record<string, { m?: number[] }>)[id]?.m; this.talkLine = m ? { who, at, m } : null;
    // gestures land on the words the ElevenLabs timestamps place: a beat on a word the line exclaims, a shrug on a question
    this.acc = []; if (text && words) for (const [, t1, , c1] of words) { const k = /^[^\s\w]*[!?]/.exec(text.slice(c1 - 1, c1 + 3))?.[0].slice(-1); if (k === '!' || k === '?') this.acc.push({ who, t: at + t1 - 0.25, k }); }
  }
  private gest(who: string, k: '!' | '?') { const n = this.now(); let v = 0; for (const a of this.acc) if (a.who === who && a.k === k && n > a.t - 0.2 && n < a.t + 0.9) v = Math.max(v, Math.sin(Math.PI * Math.min(1, (n - a.t + 0.2) / 1.1))); return v; }
  private mouthOpen(who: string) {
    const l = this.talkLine; if (!l || l.who !== who) return false;
    const t = this.now() - l.at; for (let i = 0; i < l.m.length; i += 2) { if (t < l.m[i]) return false; if (t <= l.m[i + 1]) return true; } return false;
  }
  setScene(id: string) {
    const by: Record<string, string[]> = { S1: ['ANNOUNCER', 'BESS'], S2: ['ANNOUNCER', 'JIM', 'JERRY'], S3: ['ANNOUNCER', 'JIM', 'JERRY'], S4: ['ANNOUNCER', 'BESS', 'JIM', 'JERRY', 'MARY'], K1: ['ANNOUNCER', 'BESS', 'JIM', 'JERRY'], K2: ['JIM', 'JERRY', 'TOM'], K3: ['ANNOUNCER', 'JIM', 'JERRY', 'KYGER'] };
    this.present = new Set(by[id] ?? ['ANNOUNCER']);
  }
  hint(id: PropId | null) { for (const [k, el] of this.labels) el.classList.toggle('want', k === id); document.querySelectorAll('.pad [data-prop]').forEach(b => b.classList.toggle('want', (b as HTMLElement).dataset.prop === id)); }
  setOnAir(on: boolean) { this.onair.on = on; }

  /** quality tiers: 2 full (MSAA, bloom, shadows, light shaft), 1 no bloom, 0 no shadows or shaft at 1x, -1 straight to the screen at 0.75x with the key light's shadow (0.6x and no shadow on a software GPU), -2 no shadow at 0.55x (GPU only); the page draws a CSS vignette over the two lightest */
  setFx(level: number) {
    this.fxLevel = level; this.bloom.enabled = level >= 2; this.shaft.visible = level >= 1 && !this.software; this.r.shadowMap.enabled = level >= 1 || (level === -1 && !this.software);
    this.r.setPixelRatio(level >= 1 ? Math.min(devicePixelRatio, 1.5) : level === 0 ? 1 : this.software ? 0.6 : level === -1 ? 0.75 : 0.55); this.resize();
  }
  setCue(on: boolean) { this.cueLamp.on = on; if (on) this.mood('cue', 0.9); }
  /** a cover on air: the camera pushes in on the actor at the microphone until the line ends (audio clock) */
  private coverUntil = -1; private push = 0; private pushAt = new THREE.Vector3(-0.25, 1.3, -3.15); cover(until: number) { this.coverUntil = until; }
  private kick = 0; private zoom = 1; private startleAt = -9; private camBase = new THREE.Vector3(); private camLook = new THREE.Vector3(); private lookX = 0;
  /** the cast jumps at a wrong prop or a stray noise */
  startle() { this.startleAt = this.clock.elapsedTime; }
  mood(m: Mood, secs = 2.2) { this.dir.mood = m; this.dir.until = this.clock.elapsedTime + secs; (this.dir.m.material as THREE.MeshBasicMaterial).map = this.dir.tex[m]; (this.dir.m.material as THREE.MeshBasicMaterial).needsUpdate = true; }

  private pick(e: PointerEvent, seenOnly = false): PropId | null {
    const rc = this.canvas.getBoundingClientRect();
    this.ptr.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.cam);
    // what you see is what you fire: the first visible prop mesh under the pointer wins; the looser hit boxes only catch near misses
    const groups = [...this.props.values()].map(p => p.group);
    const all = this.ray.intersectObjects(groups, true);
    const seen = all.find(h => !h.object.userData.prop && (h.object as THREE.Mesh).isMesh);
    if (seen) { let o: THREE.Object3D | null = seen.object; while (o && !o.userData.pid) o = o.parent; if (o) return o.userData.pid as PropId; }
    if (seenOnly) return null;
    const h = all.find(h => h.object.userData.prop);
    return (h?.object.userData.prop as PropId) ?? null;
  }
  private pd = (e: PointerEvent) => { const id = this.pick(e); if (id) { e.preventDefault(); this.onPress(id, e.timeStamp); } };
  private pm = (e: PointerEvent) => { const id = this.pick(e); this.hover = id; this.canvas.style.cursor = id ? 'pointer' : 'default'; };

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.comp.setSize(w, h);
    const portrait = h > w;
    // portrait: widen the lens until the whole table fits across the phone
    this.cam.aspect = w / h; this.cam.fov = portrait ? Math.min(100, Math.max(66, 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(24)) / (w / h)) * 180 / Math.PI)) : 50;
    // camera: the sound man's eye over the table, looking up the studio to the cast and the booth
    if (portrait) { this.camBase.set(0, 2.25, 2.2); this.camLook.set(0, 0.8, -0.6); }
    else { this.camBase.set(0, 2.05, 2.35); this.camLook.set(0, 0.98, -0.75); }
    this.cam.position.copy(this.camBase); this.cam.lookAt(this.camLook);
    // in landscape the script sheet covers the left; shift the picture right
    const shift = portrait ? 0 : Math.min(0.4, 500 / w) * 0.5;
    this.viewShift = shift;
    // in portrait the script sits on top: push the picture down so the table fills the lower half
    if (shift) this.cam.setViewOffset(w, h, -w * shift, 0, w, h); else if (portrait) this.cam.setViewOffset(w, h, 0, -h * 0.16, w, h); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }

  private frame() {
    const raw = this.clock.getDelta(), dt = Math.min(0.05, raw); const T = this.clock.elapsedTime;
    for (const p of this.props.values()) {
      p.t += dt; p.anim(p.t, p);
      if (p.id === 'motor' && p.state.on) p.parts.rec.rotation.y -= dt * 4.6;
      const glow = p.id === this.hover ? 0.18 : 0;
      for (const m of p.mats) { if (m.userData.e0 === undefined) { m.userData.e0 = m.emissiveIntensity; } m.emissive.set('#ffcf8a'); m.emissiveIntensity = glow; }
    }
    // lamps
    const ease = (cur: number, to: number, k: number) => cur + (to - cur) * Math.min(1, dt * k);
    this.onair.mat.emissiveIntensity = ease(this.onair.mat.emissiveIntensity, this.onair.on ? 2.4 : 0.05, 8);
    this.onair.light.intensity = ease(this.onair.light.intensity, this.onair.on ? 2.5 : 0, 8);
    this.cueLamp.mat.emissiveIntensity = ease(this.cueLamp.mat.emissiveIntensity, this.cueLamp.on ? 3 : 0.02, 18);
    this.cueLamp.light.intensity = ease(this.cueLamp.light.intensity, this.cueLamp.on ? 1.6 : 0, 18);
    // the camera leans in while a cue is lit and jolts a little on each sound
    this.push = ease(this.push, !this.cueLamp.on && this.now() < this.coverUntil ? 1 : 0, 1.8);
    if (!this.reduced) { this.zoom = ease(this.zoom, this.cueLamp.on ? 1.07 : 1, 2.2); this.kick = Math.max(0, this.kick - dt * 0.25); const z = this.zoom + this.kick + this.push * 0.08; if (Math.abs(this.cam.zoom - z) > 1e-4) { this.cam.zoom = z; this.cam.updateProjectionMatrix(); } }
    // a camera operator's slow drift, and a glance toward the microphone while someone is on it
    if (!this.reduced && this.camBase.lengthSq() > 0) {
      this.lookX = ease(this.lookX, this.speaker && this.speaker !== 'ANNOUNCER' ? -0.06 : 0, 0.8);
      this.cam.position.set(this.camBase.x + Math.sin(T * 0.11) * 0.04, this.camBase.y + Math.sin(T * 0.07 + 1) * 0.025, this.camBase.z);
      // pushed in on a cover: the look swings up to the face at the microphone, held so the table stays in the bottom of the frame
      const pk = this.push * 0.35, sp = this.cast.get(this.speaker ?? '')?.m.position; if (sp) this.pushAt.lerp(sp, Math.min(1, dt * 4));
      this.cam.lookAt(this.camLook.x + this.lookX * (1 - pk) + (this.pushAt.x - this.camLook.x) * pk, this.camLook.y + (1.42 - this.camLook.y) * pk * 0.3, this.camLook.z + (this.pushAt.z - this.camLook.z) * pk * 0.35);
    }
    // cast: the speaker steps up to the mic and leans in; the rest wait in the wash
    let slot = 0; const waiting = [...this.present].filter(w => w !== 'ANNOUNCER' && w !== this.speaker);
    for (const [who, c] of this.cast) {
      const here = this.present.has(who) || who === this.speaker;
      const speaking = who === this.speaker;
      let target: THREE.Vector3;
      if (who === 'ANNOUNCER') target = c.home.clone().setZ(speaking ? -3.1 : -3.3);
      else if (speaking) target = new THREE.Vector3(this.mic.position.x + (who === 'JERRY' || who === 'THIEF' ? 0.36 : -0.36), c.home.y, -3.15); // the face in profile just clear of the mic, seen from the audience
      else { const i = waiting.indexOf(who); slot = i; target = new THREE.Vector3([-1.65, -1.15, 0.75, -2.15, 1.05, -2.6][Math.max(0, i)], c.home.y, -3.7); }
      if (!here) target = new THREE.Vector3(-4.4, c.home.y, -3.7);
      if (!c.m.visible && here) { c.m.position.copy(target).setX(-4.4); }
      c.m.visible = here || c.m.position.x > -4.3;
      const k = this.reduced ? 20 : 3.2;
      c.m.position.lerp(target, Math.min(1, dt * k));
      const sway = this.reduced ? 0 : Math.sin(T * 1.3 + who.length) * 0.004;
      c.m.rotation.z = sway + (speaking ? -0.02 : 0);
      const st = T - this.startleAt < 0.75 + (who.length % 3) * 0.08;
      if (st && !this.reduced) { const u = T - this.startleAt; c.m.position.y = c.home.y + Math.max(0, Math.sin(Math.min(1, u / 0.32) * Math.PI)) * 0.09; }
      // three-quarters to the microphone (the announcer to the cast), so the face reads from the table
      const dir = who === 'ANNOUNCER' || c.m.position.x > this.mic.position.x + 0.02 ? -1 : 1;
      const ry = Math.atan2(-0.8, dir); c.m.rotation.y += (ry - c.m.rotation.y) * Math.min(1, dt * 8);
      c.st = ease(c.st, st ? 1 : 0, st ? 22 : 5); c.lean = ease(c.lean, speaking ? 1 : 0, 4);
      c.mo = ease(c.mo, speaking && this.mouthOpen(who) ? 1 : 0, 30); c.lit = ease(c.lit, speaking ? 0.07 : 0, 5);
      // listeners turn their heads to the speaker
      const sp = !speaking && this.speaker ? this.cast.get(this.speaker)?.m : undefined;
      let lk = 0; if (sp?.visible) { let d = Math.atan2(-(sp.position.z - c.m.position.z), sp.position.x - c.m.position.x) - c.m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); lk = Math.max(-0.75, Math.min(0.75, d)) * 0.8; }
      c.look = ease(c.look, this.reduced ? 0 : lk, 3);
      c.a.set({ lean: c.lean, startle: this.reduced ? Math.min(c.st, 0.5) : c.st, mouth: c.mo, lit: c.lit, T, sway: !this.reduced, talk: c.lean, look: c.look, jab: speaking && !this.reduced ? this.gest(who, '!') : 0, shrug: speaking && !this.reduced ? this.gest(who, '?') : 0 });
      if (speaking) { this.spk.position.set(c.m.position.x + dir * 0.5, 2.2, c.m.position.z + 0.9); }
    }
    void slot;
    // no two actors stand inside each other: overlapping pairs are eased apart along x (the announcer stays at his own microphone)
    const vis = [...this.cast].filter(([, c]) => c.m.visible);
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      const [wa, a] = vis[i], [wb, b] = vis[j], A = a.m.position, B = b.m.position;
      if (Math.abs(A.z - B.z) > 0.45) continue; const dx = B.x - A.x, gap = 0.44 - Math.abs(dx); if (gap <= 0) continue;
      const s = (dx >= 0 ? 1 : -1) * Math.min(gap, dt * 2.5);
      if (wa === 'ANNOUNCER') B.x += s; else if (wb === 'ANNOUNCER') A.x -= s; else { A.x -= s / 2; B.x += s / 2; }
    }
    if (this.shaft.visible && !this.reduced) { const T = performance.now() / 1000, p = this.dust.geometry.attributes.position as THREE.BufferAttribute, P0 = this.dust0; for (let i = 0; i < p.count; i++) { const ph = i * 1.7; p.setXYZ(i, P0[i * 3] + Math.sin(T * 0.13 + ph) * 0.06, P0[i * 3 + 1] + ((T * 0.02 + i * 0.37) % 0.3) - 0.15, P0[i * 3 + 2] + Math.cos(T * 0.11 + ph) * 0.06); } p.needsUpdate = true; }
    this.spk.intensity = ease(this.spk.intensity, this.speaker && this.speaker !== 'DIRECTOR' ? 3.2 : 0, 4);
    if (this.dir.mood !== 'calm' && T > this.dir.until) this.mood('calm');
    this.dir.m.position.y = -0.15 + (this.reduced ? 0 : Math.sin(T * 0.9) * 0.006);
    if (this.nf === 0 && this.software) { this.shaft.visible = false; this.bloom.enabled = false; this.r.shadowMap.enabled = false; this.fxLevel = Math.min(this.fxLevel, -1); this.scene.traverse(o => { if ((o as THREE.PointLight).isPointLight) o.visible = false; }); }
    this.nf++;
    // the lightest tier draws straight to the screen, skipping the composer's full-screen passes
    if (!this.sparse) { if (this.fxLevel < 0) this.r.render(this.scene, this.cam); else this.comp.render(); }
    // keep the frame rate: drop bloom, then shadows and resolution, if frames run long
    // frames over 24 ms (under about 42 fps) most of the time: one tier down, at most once every 2 s
    if (!this.sparse && !this.pinned && this.nf > 30) { this.slow = this.slow * 0.95 + (dt > 0.024 ? 0.05 : 0); if (this.slow > 0.6 && this.fxLevel > (this.software ? -1 : -2)) { this.slow = -0.5; this.setFx(this.fxLevel - 1); try { if (!this.software) localStorage.setItem('sb.fx', JSON.stringify({ gpu: this.gpu, level: this.fxLevel })); } catch { /* private mode */ } } }
    // the lightest tier still under 10 fps for 4 s: give up the 3D table (the show runs on the audio clock either way)
    // (measured on the true frame time: the animation step is capped at 50 ms, which would hide anything under 20 fps; a pinned tier keeps the 3D table)
    if (!this.sparse && !this.pinned && this.fxLevel < 0 && this.nf > 20 && !this.tooSlow) { this.sdt.push(raw); if (this.sdt.length > 12) { const s = [...this.sdt].sort((a, b) => a - b); const med = s[s.length >> 1], tot = this.sdt.reduce((a, b) => a + b, 0); if (tot > 4 && med > 1 / 15) this.tooSlow = true; if (tot > 4) this.sdt.shift(); } }
    // labels follow their props
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; const v = new THREE.Vector3();
    // label sizes are read now and then, not every frame (a read forces layout)
    if (this.nf % 60 === 1) for (const el of this.labels.values()) this.lsize.set(el, [el.offsetWidth, el.offsetHeight]);
    const L: { el: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
    for (const [id, el] of this.labels) {
      const p = this.props.get(id)!; v.copy(p.anchor); p.group.localToWorld(v); v.project(this.cam);
      const [lw, lh] = this.lsize.get(el) ?? [60, 18];
      // kept inside the frame, so no name runs off the edge
      L.push({ el, x: Math.min(Math.max((v.x + 1) / 2 * w, lw / 2 + 4), w - lw / 2 - 4), y: (1 - v.y) / 2 * h, w: lw, h: lh });
      el.classList.toggle('hov', id === this.hover);
    }
    // labels that would overlap slide apart sideways (on a narrow window two props can sit closer than their names are wide)
    L.sort((a, b) => a.y - b.y || a.x - b.x);
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (Math.abs(a.y - b.y) >= (a.h + b.h) / 2) continue;
      const over = (a.w + b.w) / 2 + 4 - Math.abs(a.x - b.x); if (over <= 0) continue;
      const s = a.x <= b.x ? 1 : -1; a.x -= s * over / 2; b.x += s * over / 2;
    }
    for (const l of L) l.el.style.transform = 'translate(-50%,2px) translate(' + l.x.toFixed(1) + 'px,' + l.y.toFixed(1) + 'px)';
  }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.canvas.removeEventListener('pointerdown', this.pd); this.canvas.removeEventListener('pointermove', this.pm); for (const el of this.labels.values()) el.remove(); this.r.dispose(); }
}

export function hasWebGL() {
  try { const c = document.createElement('canvas'); const gl = c.getContext('webgl2') ?? c.getContext('webgl'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch { return false; }
}
function glName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}
const POP: Record<PropId, string> = { bell: 'BRRRING!', phone: 'CLACK', door_slam: 'SLAM!', door_open: 'CREEAK', knock: 'KNOCK KNOCK', motor: 'VROOM', motor_up: 'VRRRRM!', gears: 'GRRIND', siren: 'WEE-OOO!', horn: 'AH-OOGA!', squeal: 'SCREEE!', punch: 'POW!', gunshot: 'BANG!', cowbell: 'CLONK?', coconuts: 'CLIP-CLOP', thunder: 'KA-BOOM!', wind: 'WHOOOSH', bird: 'TWEET!', cellophane: 'CRACKLE' };
