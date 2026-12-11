// The 3D table: three.js PBR with a PMREM room environment, lacquered canvas playfield, brass rails, chrome balls,
// emissive inserts, glass, walnut cabinet, one warm key light. Bloom only on the high tier.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { Table, Seg } from '../sim/table.ts';
import { INCLINE_DEG } from '../sim/table.ts';
import type { PropInfo } from '../game/props.ts';
import { ART, paintPlayfield, paintApron, paintWalnut, paintLabel, paintBumperCap, paintInsertAtlas, paintRain, type InsertSpec } from './art.ts';
import { makeCow, makeHorse, makeTruck, poseWalker, poseRocker, poseTruck, type Toy } from './toys.ts';

export type Tier = 'high' | 'mid' | 'low';
export interface ViewBall { id: number; x: number; y: number; vx: number; vy: number }
export interface ViewToy { on: boolean; x: number; y: number; heading: number; phase: number; gait: number; rise: number }
export interface ViewState {
  balls: ViewBall[]; flip: number[]; plunger: number;
  lamps: Map<string, number>;            // insert key -> brightness 0..2+
  flash: Map<string, number>;            // object id -> hit flash 0..1 (bumpers, targets, slings)
  cueId: string | null; cuePulse: number;
  cow: ViewToy; horse: ViewToy; truck: ViewToy;
  gateOpen: number;                      // 0 closed .. 1 open (gallop gate)
  storm: number; lightning: number; lightsOut: number;
  shake: number; attract: boolean; t: number;
  backglassW: number;                    // px the backglass covers on the right
  guide?: { x: number; y: number; tx: number; ty: number; on: number } | null;
  upPost?: number;                       // 0..1 how far the centre up-post has risen
  // the cue, for drawing it on the playfield: called object id, the armed temptations (object id + what comes true), clock 1..0 and seconds left
  cue?: { id: string; armed: { id: string; what: string /* cow | storm | horse | fire | adlib */ }[]; frac: number; secs: number; rehearsal: boolean } | null;   // shot guide from the game (sweet spot on the flipper -> called target)
}

const P = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

export class TableView {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera;
  table: Table; props: PropInfo[]; tier: Tier; pr = 1;
  group = new THREE.Group();
  private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null;
  private key!: THREE.DirectionalLight; private hemi!: THREE.HemisphereLight;
  private flippers: THREE.Group[] = []; private ballMeshes: THREE.Mesh[] = []; private shadows: THREE.Mesh[] = [];
  private bumpers = new Map<string, { cap: { emissiveIntensity: number }; top: { emissiveIntensity: number }; body: THREE.Group; light?: THREE.PointLight }>();
  private cheap = false;
  private targets = new Map<string, { i: number }>(); private labelColors!: THREE.BufferAttribute;
  private slings = new Map<string, THREE.Mesh>();
  private insertKeys: string[] = []; private insertColors!: THREE.BufferAttribute; private insertBase: number[][] = [];
  private haloColors!: THREE.BufferAttribute;
  private plungerRod!: THREE.Mesh; private gate!: THREE.Group;
  private cueArrow!: THREE.Mesh; private cueHalo!: THREE.Sprite;
  private glass!: THREE.Mesh; private rain!: THREE.Mesh; private rainTex!: THREE.CanvasTexture;
  private cow: Toy; private horse: Toy; private truck: Toy;
  private camBase = new THREE.Vector3(); private lookBase = new THREE.Vector3(); private look = new THREE.Vector3();
  private shakeV = new THREE.Vector3(); private follow = new THREE.Vector2();
  private ballQuat: THREE.Quaternion[] = [];
  private w = 0; private h = 0; private bgW = 0;

  constructor(canvas: HTMLCanvasElement, table: Table, props: PropInfo[], tier: Tier) {
    this.table = table; this.props = props; this.tier = tier;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'low', powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = tier === 'high'; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.02, 20);
    this.scene.background = new THREE.Color(0x0b0705);
    this.scene.fog = new THREE.Fog(0x0b0705, 2.2, 6);
    const T0 = performance.now(); const marks: Record<string, number> = {}; (window as any).__sceneT = marks;
    // the environment map only feeds the PBR tiers; the low tier (Phong) never samples it, and PMREM costs seconds on software GL
    if (tier !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    this.scene.environmentIntensity = 0.38; marks.pmrem = performance.now() - T0;
    this.group.rotation.x = INCLINE_DEG * Math.PI / 180;
    this.scene.add(this.group);
    this.lights();
    this.build(); marks.build = performance.now() - T0;
    this.cow = makeCow(); this.horse = makeHorse(); this.truck = makeTruck();
    for (const t of [this.cow, this.horse, this.truck]) { t.root.visible = false; this.group.add(t.root); t.root.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = tier === 'high'; } }); }
    this.setTier(tier); marks.tier = performance.now() - T0;
    this.renderer.compile(this.scene, this.camera); marks.compile = performance.now() - T0;
  }

  private lights() {
    this.hemi = new THREE.HemisphereLight(0xffe2b8, 0x1a0e08, 0.55); this.scene.add(this.hemi);
    const key = this.key = new THREE.DirectionalLight(0xffd9a8, 2.4);
    key.position.set(-0.35, 1.5, 0.15); key.target.position.set(0.02, 0, -0.5); this.scene.add(key, key.target);
    key.castShadow = this.tier === 'high'; key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = -0.45; sc.right = 0.45; sc.top = 0.75; sc.bottom = -0.75; sc.near = 0.5; sc.far = 3; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.002;
  }

  private build() {
    const T = this.table, g = this.group, hi = this.tier === 'high';
    // ---------- materials ----------
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9ab52, metalness: 1, roughness: 0.28 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0xa82a1a, roughness: 0.55, metalness: 0 });
    const whiteRubber = new THREE.MeshStandardMaterial({ color: 0xece4d2, roughness: 0.5 });
    const plastic = new THREE.MeshStandardMaterial({ color: 0xcfc0a0, roughness: 0.35, metalness: 0 });
    const blackWall = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.4, metalness: 0.2 });
    const wt = new THREE.CanvasTexture(paintWalnut()); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    const walnut = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.32, metalness: 0 });
    // ---------- playfield ----------
    const pfc = paintPlayfield(T, this.props, this.tier === 'low' ? 1024 : 2048);
    const pft = new THREE.CanvasTexture(pfc); pft.colorSpace = THREE.SRGBColorSpace; pft.anisotropy = this.renderer.capabilities.getMaxAnisotropy() >= 8 ? 8 : 1;
    const pfMat = hi ? new THREE.MeshPhysicalMaterial({ map: pft, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.12, envMapIntensity: 0.45 })
      : new THREE.MeshStandardMaterial({ map: pft, roughness: 0.38, metalness: 0.02, envMapIntensity: 0.6 });
    const pf = new THREE.Mesh(new THREE.PlaneGeometry(ART.X1 - ART.X0, ART.Y1 - ART.Y0), pfMat);
    pf.rotation.x = -Math.PI / 2; pf.position.copy(P((ART.X0 + ART.X1) / 2, (ART.Y0 + ART.Y1) / 2, 0)); pf.receiveShadow = hi; g.add(pf);
    // ---------- walls, rails, posts (merged per material) ----------
    const wood: THREE.BufferGeometry[] = [], rails: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], rub: THREE.BufferGeometry[] = [], posts: THREE.BufferGeometry[] = [], plast: THREE.BufferGeometry[] = [];
    const box = (s: Seg, h: number, th: number, y0 = 0) => { const L = Math.hypot(s.bx - s.ax, s.by - s.ay); const b = new THREE.BoxGeometry(L + th * 0.5, h, th); b.rotateY(Math.atan2(s.by - s.ay, s.bx - s.ax)); b.translate((s.ax + s.bx) / 2, y0 + h / 2, -(s.ay + s.by) / 2); return b; };
    const rod = (s: Seg, r: number, h: number) => { const L = Math.hypot(s.bx - s.ax, s.by - s.ay); const c = new THREE.CylinderGeometry(r, r, L, 8, 1, false); c.rotateZ(Math.PI / 2); c.rotateY(Math.atan2(s.by - s.ay, s.bx - s.ax)); c.translate((s.ax + s.bx) / 2, h, -(s.ay + s.by) / 2); return c; };
    const outer = (s: Seg) => (Math.abs(s.ax - s.bx) < 1e-6 && (Math.abs(s.ax + 0.235) < 1e-6 || Math.abs(s.ax - 0.272) < 1e-6)) || (Math.hypot(s.ax - T.arc.cx, s.ay - T.arc.cy) > T.arc.r - 0.002 && s.ay >= T.arc.cy - 1e-6 && Math.hypot(s.bx - T.arc.cx, s.by - T.arc.cy) > T.arc.r - 0.002);
    for (const s of T.segs) {
      if (s.kind === 'target' || s.kind === 'plunger' || s.kind === 'gate') continue;
      if (s.kind === 'sling') { const m = new THREE.Mesh(box(s, 0.016, 0.006, 0.002), whiteRubber); g.add(m); this.slings.set(s.id, m); continue; }
      if (s.kind === 'flap') { rails.push(rod(s, 0.0018, 0.012)); continue; }
      if (s.kind === 'rubber') { rub.push(box(s, 0.012, s.r * 2, 0.003)); continue; }
      if (outer(s)) { wood.push(box(s, 0.05, 0.012, 0)); rails.push(rod(s, 0.004, 0.052)); }
      else if (s.ay < 0.08 && s.by < 0.08) { dark.push(box(s, 0.02, s.r * 2)); }
      else { dark.push(box(s, 0.022, s.r * 2)); rails.push(rod(s, 0.0026, 0.024)); rails.push(rod(s, 0.0018, 0.012)); }
    }
    // slingshot bodies: white plastic caps over the triangles
    for (const sd of [-1, 1]) {
      const sh = new THREE.Shape(); const pts = [[0.150, 0.37], [0.150, 0.275], [0.108, 0.245]].map(([x, y]) => [sd * x, y]);
      sh.moveTo(pts[0][0], pts[0][1]); sh.lineTo(pts[1][0], pts[1][1]); sh.lineTo(pts[2][0], pts[2][1]); sh.closePath();
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: false }); eg.rotateX(-Math.PI / 2); eg.translate(0, 0.019, 0); plast.push(eg);
    }
    for (const c of T.circles) {
      if (c.kind !== 'post' || c.id === 'upPost') continue;
      const p = new THREE.CylinderGeometry(0.0035, 0.0035, 0.03, 10); p.translate(c.x, 0.015, -c.y); posts.push(p);
      const ring = new THREE.TorusGeometry(c.r - 0.002, 0.0028, 6, 16); ring.rotateX(Math.PI / 2); ring.translate(c.x, 0.009, -c.y); rub.push(ring);
      const cap = new THREE.CylinderGeometry(0.005, 0.0055, 0.004, 12); cap.translate(c.x, 0.031, -c.y); posts.push(cap);
    }
    const add = (geos: THREE.BufferGeometry[], mat: THREE.Material, cast = true) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos.map(q => q.index ? q.toNonIndexed() : q)), mat); m.castShadow = cast && hi; m.receiveShadow = hi; g.add(m); };
    // ---------- pop bumpers ----------
    for (const c of T.circles) {
      if (c.kind !== 'bumper') continue;
      const info = this.props.find(p => p.id === c.id);
      const bg = new THREE.Group(); bg.position.copy(P(c.x, c.y, 0));
      const base = new THREE.CylinderGeometry(c.r * 1.05, c.r * 1.15, 0.006, 28); base.translate(c.x, 0.003, -c.y); dark.push(base);
      const skirt = new THREE.CylinderGeometry(c.r * 1.2, c.r * 1.25, 0.003, 28); skirt.translate(c.x, 0.007, -c.y); rub.push(skirt);
      const ring = new THREE.CylinderGeometry(c.r * 0.98, c.r * 0.98, 0.006, 28, 1, true); ring.translate(c.x, 0.012, -c.y); posts.push(ring);
      const body = new THREE.Group(); bg.add(body);
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf0d9a8, roughness: 0.25, emissive: 0xff9a40, emissiveIntensity: 0 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.86, c.r * 0.92, 0.02, 28), capMat); cap.position.y = 0.025; body.add(cap);
      const lt = new THREE.CanvasTexture(paintBumperCap(info ? info.label : '')); lt.colorSpace = THREE.SRGBColorSpace;
      const topMat = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.2, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: 0.15 });
      const top = new THREE.Mesh(new THREE.CircleGeometry(c.r * 0.86, 28), topMat); top.rotation.x = -Math.PI / 2; top.position.y = 0.0352; body.add(top);
      g.add(bg); bg.traverse(o => { (o as THREE.Mesh).castShadow = hi; });
      this.bumpers.set(c.id, { cap: capMat, top: topMat, body });
    }
    // ---------- stand-up targets ----------
    // one atlas of printed labels (4 x 4 cells of 256 x 128), one merged mesh; brightness per target by vertex colour
    const la = document.createElement('canvas'); la.width = 1024; la.height = 512; const lg = la.getContext('2d')!;
    const lpos: number[] = [], luv: number[] = [], lcol: number[] = [], lidx: number[] = [];
    T.targets.forEach((t, i) => {
      const info = this.props.find(p => p.id === t.id);
      const cx = i % 4, cy = Math.floor(i / 4); lg.drawImage(paintLabel(info ? info.label : t.id, 256, 128), cx * 256, cy * 128);
      const b = new THREE.BoxGeometry(t.w, 0.02, 0.004); b.rotateY(Math.atan2(t.nx, -t.ny)); const bp = P(t.x - t.nx * 0.0012, t.y - t.ny * 0.0012, 0.016); b.translate(bp.x, bp.y, bp.z); dark.push(b);
      const post = new THREE.BoxGeometry(0.004, 0.012, 0.004); const pp = P(t.x - t.nx * 0.005, t.y - t.ny * 0.005, 0.006); post.translate(pp.x, pp.y, pp.z); dark.push(post);
      const rx = -t.ny, ry = t.nx, fx = t.x + t.nx * 0.0012, fy = t.y + t.ny * 0.0012, hw = t.w / 2, b0 = lpos.length / 3;
      const u0 = cx / 4, u1 = (cx + 1) / 4, vt = 1 - cy / 4, vb = 1 - (cy + 1) / 4;
      for (const [s, h, u, vv] of [[-1, 0.006, u0, vb], [1, 0.006, u1, vb], [1, 0.026, u1, vt], [-1, 0.026, u0, vt]] as const) { lpos.push(fx + rx * hw * s, h, -(fy + ry * hw * s)); luv.push(u, vv); lcol.push(0.6, 0.6, 0.6); }
      lidx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      this.targets.set(t.id, { i });
    });
    const lt = new THREE.CanvasTexture(la); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4;
    const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lpos, 3)); lgeo.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2));
    this.labelColors = new THREE.Float32BufferAttribute(lcol, 3); this.labelColors.setUsage(THREE.DynamicDrawUsage); lgeo.setAttribute('color', this.labelColors); lgeo.setIndex(lidx);
    g.add(new THREE.Mesh(lgeo, new THREE.MeshBasicMaterial({ map: lt, vertexColors: true, toneMapped: false })));
    // ---------- inserts: one merged mesh, brightness by vertex colour ----------
    this.buildInserts();
    // ---------- flippers ----------
    const fs = new THREE.Shape(); const f0 = T.flippers[0];
    fs.absarc(0, 0, f0.r0, Math.PI / 2, Math.PI * 1.5, false); fs.lineTo(f0.len, -f0.r1); fs.absarc(f0.len, 0, f0.r1, -Math.PI / 2, Math.PI / 2, false); fs.lineTo(0, f0.r0);
    const fBody = new THREE.ExtrudeGeometry(fs, { depth: 0.012, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 16 }); fBody.rotateX(-Math.PI / 2); fBody.translate(0, 0.004, 0);
    const fBand = new THREE.ExtrudeGeometry(fs, { depth: 0.006, bevelEnabled: false, curveSegments: 16 }); fBand.rotateX(-Math.PI / 2); fBand.scale(1.03, 1, 1.18); fBand.translate(0, 0.007, 0);
    for (const f of T.flippers) {
      const fg = new THREE.Group(); fg.position.copy(P(f.px, f.py, 0));
      const b = new THREE.Mesh(fBody, plastic); b.castShadow = hi; fg.add(b);
      const band = new THREE.Mesh(fBand, rubber); fg.add(band);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 14), brass); cap.position.y = 0.012; fg.add(cap);
      g.add(fg); this.flippers.push(fg);
    }
    // ---------- gallop gate (brass bar that swings open) ----------
    const gs = T.segs.find(s => s.id === 'gallopGate')!;
    this.gate = new THREE.Group(); this.gate.position.copy(P(gs.bx, gs.by, 0.012));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(gs.ax - gs.bx, gs.ay - gs.by), 0.016, 0.004), brass); bar.position.x = Math.hypot(gs.ax - gs.bx, gs.ay - gs.by) / 2; this.gate.add(bar);
    this.gate.rotation.y = Math.atan2(gs.ay - gs.by, gs.ax - gs.bx); this.gate.userData.base = this.gate.rotation.y; g.add(this.gate);
    // ---------- plunger, apron, cabinet ----------
    const L = T.lane;
    this.plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 12), chrome); this.plungerRod.rotation.x = Math.PI / 2; g.add(this.plungerRod);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 14), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 })); tip.rotation.x = Math.PI / 2; tip.position.y = 0.045; this.plungerRod.add(tip);
    const apT = new THREE.CanvasTexture(paintApron()); apT.colorSpace = THREE.SRGBColorSpace;
    const apb = new THREE.BoxGeometry(0.47, 0.012, 0.12); const app = P(0, 0.005, 0.012); apb.translate(app.x, app.y, app.z); dark.push(apb);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.12), new THREE.MeshStandardMaterial({ map: apT, roughness: 0.3, metalness: 0.3 }));
    apron.rotation.x = -Math.PI / 2; apron.position.set(app.x, app.y + 0.0062, app.z); apron.receiveShadow = hi; g.add(apron);
    const sideGeo = new THREE.BoxGeometry(0.035, 0.16, 1.2);
    for (const x of [-0.235 - 0.0175 - 0.006, L.x1 + 0.0175 + 0.006]) wood.push(sideGeo.clone().translate(x, -0.03, -0.52));
    wood.push(new THREE.BoxGeometry(0.6, 0.16, 0.04).translate(0.018, -0.03, -1.09));
    wood.push(new THREE.BoxGeometry(0.6, 0.16, 0.05).translate(0.018, -0.05, 0.095));
    const steelG: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.6, 0.014, 0.03).translate(0.018, 0.035, 0.085)];
    for (const x of [-0.27, 0.306]) steelG.push(new THREE.BoxGeometry(0.008, 0.008, 1.2).translate(x, 0.051, -0.52));
    add(steelG, new THREE.MeshStandardMaterial({ color: 0x9a9690, metalness: 1, roughness: 0.38 }));
    add(wood, walnut); add(rails, brass); add(dark, blackWall); add(rub, rubber); add(posts, chrome); add(plast, plastic);
    // ---------- glass with a faint reflection; rain sheet for the storm ----------
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.04, transparent: true, opacity: 0.06, envMapIntensity: 2.2, depthWrite: false });
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.18), glassMat); this.glass.rotation.x = -Math.PI / 2; this.glass.position.set(0.018, 0.058, -0.52); g.add(this.glass);
    this.rainTex = new THREE.CanvasTexture(paintRain()); this.rainTex.wrapS = this.rainTex.wrapT = THREE.RepeatWrapping; this.rainTex.repeat.set(1, 1.6);
    this.rain = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.18), new THREE.MeshBasicMaterial({ map: this.rainTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, color: 0xcfe0ff }));
    this.rain.rotation.x = -Math.PI / 2; this.rain.position.set(0.018, 0.0585, -0.52); this.rain.renderOrder = 5; g.add(this.rain);
    // ---------- cue arrow + halo ----------
    const ag = new THREE.Shape(); ag.moveTo(0, 0.04); ag.lineTo(0.03, 0); ag.lineTo(0.012, 0); ag.lineTo(0.012, -0.04); ag.lineTo(-0.012, -0.04); ag.lineTo(-0.012, 0); ag.lineTo(-0.03, 0); ag.closePath();
    const agg = new THREE.ShapeGeometry(ag); agg.rotateX(-Math.PI / 2);
    this.cueArrow = new THREE.Mesh(agg, new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0.0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })); this.cueArrow.renderOrder = 4; g.add(this.cueArrow);
    const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hg = hc.getContext('2d')!; const rg = hg.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,220,150,1)'); rg.addColorStop(0.3, 'rgba(255,160,70,0.5)'); rg.addColorStop(1, 'rgba(255,120,40,0)'); hg.fillStyle = rg; hg.fillRect(0, 0, 128, 128);
    this.cueHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); this.cueHalo.scale.set(0.16, 0.16, 1); g.add(this.cueHalo);
    (this as any)._haloTex = this.cueHalo.material.map;
    // ---------- balls ----------
    for (let i = 0; i < 3; i++) {
      const bm = new THREE.Mesh(new THREE.SphereGeometry(T.ballR, 32, 20), chrome); bm.castShadow = hi; bm.visible = false; g.add(bm); this.ballMeshes.push(bm); this.ballQuat.push(new THREE.Quaternion());
      const sm = new THREE.Mesh(new THREE.CircleGeometry(T.ballR * 1.5, 20), new THREE.MeshBasicMaterial({ map: (this as any)._haloTex, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.NormalBlending }));
      sm.material = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, alphaMap: blobTex() });
      sm.rotation.x = -Math.PI / 2; sm.visible = false; g.add(sm); this.shadows.push(sm);
    }
  }

  private buildInserts() {
    const T = this.table; const specs: InsertSpec[] = []; const places: { key: string; x: number; y: number; ang: number; w: number; h: number }[] = [];
    const amber = '#ffb347', red = '#ff5a3c', jade = '#5fe0b4', white = '#fff1d0', blue = '#7fb8ff';
    for (const t of T.targets) { const info = this.props.find(p => p.id === t.id); specs.push({ key: 'arrow:' + t.id, shape: 'arrow', text: '', color: info?.toy ? red : amber }); places.push({ key: 'arrow:' + t.id, x: t.x + t.nx * 0.045, y: t.y + t.ny * 0.045, ang: Math.atan2(-t.ny, -t.nx), w: 0.022, h: 0.03 }); }
    for (const l of T.topLanes) { specs.push({ key: 'lane:' + l.id, shape: 'letter', text: l.id.slice(4), color: white }); places.push({ key: 'lane:' + l.id, x: l.x, y: 0.872, ang: Math.PI / 2, w: 0.018, h: 0.018 }); }
    [2, 3, 4, 5].forEach((m, i) => { specs.push({ key: 'combo:' + m, shape: 'round', text: m + '\u00d7', color: jade }); places.push({ key: 'combo:' + m, x: -0.045 + i * 0.03, y: 0.235, ang: Math.PI / 2, w: 0.02, h: 0.02 }); });
    const toys: [string, string, string][] = [['cow', 'COW', white], ['storm', 'RAIN', blue], ['horse', 'HORSE', amber], ['fire', 'FIRE', red]];
    toys.forEach(([k, txt, col], i) => { specs.push({ key: 'toy:' + k, shape: 'star', text: txt, color: col }); places.push({ key: 'toy:' + k, x: -0.072 + i * 0.048, y: 0.31, ang: Math.PI / 2, w: 0.03, h: 0.03 }); });
    specs.push({ key: 'shoot', shape: 'oval', text: 'SHOOT AGAIN', color: red }); places.push({ key: 'shoot', x: 0, y: 0.125, ang: Math.PI / 2, w: 0.04, h: 0.024 });
    specs.push({ key: 'xball', shape: 'oval', text: 'EXTRA BALL', color: amber }); places.push({ key: 'xball', x: 0, y: 0.19, ang: Math.PI / 2, w: 0.036, h: 0.022 });
    specs.push({ key: 'orbit', shape: 'arrow', text: '', color: jade }); places.push({ key: 'orbit', x: -0.17, y: 0.585, ang: Math.atan2(0.05, -0.04), w: 0.022, h: 0.03 });
    specs.push({ key: 'gallop', shape: 'arrow', text: '', color: amber }); places.push({ key: 'gallop', x: 0.168, y: 0.535, ang: Math.atan2(0.06, 0.04), w: 0.022, h: 0.03 });
    for (const sd of [-1, 1]) { const k = 'kick:' + (sd < 0 ? 'L' : 'R'); specs.push({ key: k, shape: 'oval', text: 'SAVE', color: jade }); places.push({ key: k, x: sd * 0.212, y: 0.235, ang: Math.PI / 2, w: 0.026, h: 0.016 }); }
    specs.push({ key: 'onair', shape: 'oval', text: 'ON AIR', color: red }); places.push({ key: 'onair', x: 0, y: 0.455, ang: Math.PI / 2, w: 0.04, h: 0.024 });
    const atlas = new THREE.CanvasTexture(paintInsertAtlas(specs)); atlas.colorSpace = THREE.SRGBColorSpace;
    const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    const hpos: number[] = [], huv: number[] = [], hcol: number[] = [], hidx: number[] = [];
    places.forEach((p, i) => {
      const u0 = (i % 8) / 8, v0 = 1 - (Math.floor(i / 8) + 1) / 8; const ca = Math.cos(p.ang - Math.PI / 2), sa = Math.sin(p.ang - Math.PI / 2);
      const corner = (lx: number, ly: number, arr: number[], hgt: number) => { const x = p.x + lx * ca - ly * sa, y = p.y + lx * sa + ly * ca; arr.push(x, hgt, -y); };
      const base = pos.length / 3;
      corner(-p.w / 2, -p.h / 2, pos, 0.0006); corner(p.w / 2, -p.h / 2, pos, 0.0006); corner(p.w / 2, p.h / 2, pos, 0.0006); corner(-p.w / 2, p.h / 2, pos, 0.0006);
      uv.push(u0, v0, u0 + 1 / 8, v0, u0 + 1 / 8, v0 + 1 / 8, u0, v0 + 1 / 8);
      for (let k = 0; k < 4; k++) col.push(0.2, 0.2, 0.2);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      const hb = hpos.length / 3; const s = 1.9;
      corner(-p.w * s, -p.w * s, hpos, 0.001); corner(p.w * s, -p.w * s, hpos, 0.001); corner(p.w * s, p.w * s, hpos, 0.001); corner(-p.w * s, p.w * s, hpos, 0.001);
      huv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) hcol.push(0, 0, 0);
      hidx.push(hb, hb + 1, hb + 2, hb, hb + 2, hb + 3);
      this.insertKeys.push(p.key); const c = new THREE.Color(specs[i].color); this.insertBase.push([c.r, c.g, c.b]);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.insertColors = new THREE.Float32BufferAttribute(col, 3); this.insertColors.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('color', this.insertColors); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.renderOrder = 2; this.group.add(m);
    const hgeo = new THREE.BufferGeometry(); hgeo.setAttribute('position', new THREE.Float32BufferAttribute(hpos, 3)); hgeo.setAttribute('uv', new THREE.Float32BufferAttribute(huv, 2));
    this.haloColors = new THREE.Float32BufferAttribute(hcol, 3); this.haloColors.setUsage(THREE.DynamicDrawUsage); hgeo.setAttribute('color', this.haloColors); hgeo.setIndex(hidx);
    const hm = new THREE.Mesh(hgeo, new THREE.MeshBasicMaterial({ map: haloTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    hm.renderOrder = 3; this.group.add(hm);
  }

  setTier(tier: Tier) {
    this.tier = tier;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.pr = tier === 'high' ? Math.min(dpr, 1.5) : tier === 'mid' ? Math.min(dpr, 1) : 0.6;
    if (tier === 'high' && !this.composer) {
      this.composer = new EffectComposer(this.renderer); this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.3, 0.93); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    }
    if (this.glass) this.glass.visible = tier !== 'low';
    if (tier === 'low') this.cheapMaterials();
    this.resize(this.w || innerWidth, this.h || innerHeight, this.bgW);
  }
  /** low tier (software GL, weak iGPUs): Lambert and Phong instead of PBR with an environment, about a third of the fragment cost */
  private cheapMaterials() {
    if (this.cheap) return; this.cheap = true;
    const swap = new Map<THREE.Material, THREE.Material>();
    const conv = (m: THREE.Material): THREE.Material => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      let n = swap.get(m); if (n) return n;
      const base = { map: m.map, color: m.color, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.side, vertexColors: m.vertexColors };
      if (m.metalness > 0.5) n = new THREE.MeshPhongMaterial({ ...base, color: m.color.clone().multiplyScalar(0.55), specular: m.color.clone().lerp(new THREE.Color(0xffffff), 0.4), shininess: 30 + (1 - m.roughness) * 120 });
      else n = new THREE.MeshPhongMaterial({ ...base, specular: new THREE.Color(0x3a3228).multiplyScalar(1 - m.roughness), shininess: 20 + (1 - m.roughness) * 60 });
      swap.set(m, n); return n;
    };
    this.scene.traverse(o => { const me = o as THREE.Mesh; if (!me.isMesh) return; me.material = Array.isArray(me.material) ? me.material.map(conv) : conv(me.material); });
    for (const b of this.bumpers.values()) { b.cap = (swap.get(b.cap as unknown as THREE.Material) ?? b.cap) as any; b.top = (swap.get(b.top as unknown as THREE.Material) ?? b.top) as any; }
    this.hemiBase = 1.25;
  }
  private hemiBase = 0.55;
  setPixelRatio(pr: number) { this.pr = pr; this.resize(this.w, this.h, this.bgW); }

  resize(w: number, h: number, backglassW: number) {
    this.w = w; this.h = h; this.bgW = backglassW;
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h); }
    // fit the whole table into the area left of the backglass
    const wt = Math.max(200, w - backglassW);
    const cam = this.camera;
    this.camBase.set(0.018, 0.64, 0.36); this.lookBase.set(0.018, 0.02, -0.5);
    cam.position.copy(this.camBase); cam.lookAt(this.lookBase); cam.updateMatrixWorld();
    const pts: THREE.Vector3[] = [];
    for (const [x, y] of [[-0.27, -0.06], [0.31, -0.06], [-0.27, 1.08], [0.31, 1.08], [-0.27, 0.5], [0.31, 0.5]]) { const v = P(x, y, 0.06); this.group.localToWorld(v); pts.push(v); }
    this.group.updateMatrixWorld();
    const inv = cam.matrixWorldInverse; let ty = 0, tx = 0;
    for (const p of pts) { const v = p.clone().applyMatrix4(inv); ty = Math.max(ty, Math.abs(v.y / -v.z)); tx = Math.max(tx, Math.abs(v.x / -v.z)); }
    const tanY = Math.max(ty / 0.93, tx / 0.95 / (wt / h));
    cam.fov = 2 * Math.atan(tanY) * 180 / Math.PI;
    const fullW = 2 * w - wt; cam.aspect = fullW / h;
    cam.setViewOffset(fullW, h, w - wt, 0, w, h);
    cam.updateProjectionMatrix();
    if (this.bloom) this.bloom.resolution.set(w * this.pr / 2, h * this.pr / 2);
  }

  /** draw one frame */
  render(v: ViewState, dt: number) {
    const T = this.table;
    // flippers and plunger
    T.flippers.forEach((f, i) => { this.flippers[i].rotation.y = v.flip[i] ?? f.rest; });
    this.plungerRod.position.copy(P((T.lane.x0 + T.lane.x1) / 2, -0.035 - v.plunger * 0.045, 0.013));
    // balls: chrome spheres rolling by their own velocity
    for (let i = 0; i < this.ballMeshes.length; i++) {
      const b = v.balls[i], m = this.ballMeshes[i], s = this.shadows[i];
      if (!b) { m.visible = false; s.visible = false; continue; }
      m.visible = true; s.visible = this.tier !== 'high';
      m.position.copy(P(b.x, b.y, T.ballR));
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 1e-4) { const ax = new THREE.Vector3(-b.vy, 0, -b.vx).normalize(); const q = new THREE.Quaternion().setFromAxisAngle(ax, sp * dt / T.ballR); this.ballQuat[i].premultiply(q); }
      m.quaternion.copy(this.ballQuat[i]);
      s.position.copy(P(b.x + 0.006, b.y + 0.004, 0.0008));
    }
    // bumpers, targets, slings flash on their hit frame
    const now = v.t;
    for (const [id, b] of this.bumpers) {
      const f = v.flash.get(id) ?? 0; const cued = v.cueId === id; const lamp = v.lamps.get('bump:' + id) ?? 0;
      const out = v.lightsOut > 0.5 && !cued ? 0.1 : 1;
      b.cap.emissiveIntensity = (f * 2.4 + (cued ? 0.9 + 0.7 * Math.sin(now * 10) : 0) + lamp * 0.5) * out;
      b.top.emissiveIntensity = (0.12 + f * 0.8 + (cued ? 0.6 : 0)) * out;
      b.body.position.y = -f * 0.004;
    }
    const lc = this.labelColors.array as Float32Array; const dimL = v.lightsOut > 0.5 ? 0.25 : 0.62;
    for (const [id, t] of this.targets) {
      const f = v.flash.get(id) ?? 0; const cued = v.cueId === id;
      const k = dimL + (cued ? 0.7 + 0.6 * Math.sin(now * 9) : 0) + f * 1.1;
      for (let q = 0; q < 4; q++) { const o = (t.i * 4 + q) * 3; lc[o] = k * 1.05; lc[o + 1] = k; lc[o + 2] = k * (cued ? 0.75 : 0.92); }
    }
    this.labelColors.needsUpdate = true;
    for (const [id, m] of this.slings) { const f = v.flash.get(id) ?? 0; m.scale.set(1, 1, 1 + f * 0.6); }
    // inserts
    const c = this.insertColors.array as Float32Array, hc = this.haloColors.array as Float32Array;
    this.insertKeys.forEach((k, i) => {
      let lv = v.lamps.get(k) ?? 0; const isCue = v.cueId && k === 'arrow:' + v.cueId;
      if (isCue) lv = 1.4 + 0.9 * Math.sin(now * 9);
      if (v.lightsOut > 0 && !isCue) lv *= 1 - v.lightsOut * 0.95;
      if (v.attract) lv = Math.max(lv, 0.6 + 0.6 * Math.sin(now * 3 - i * 0.7));
      const base = this.insertBase[i]; const dim = 0.16;
      const k2 = dim + lv * 1.6;
      for (let q = 0; q < 4; q++) { c[(i * 4 + q) * 3] = base[0] * k2; c[(i * 4 + q) * 3 + 1] = base[1] * k2; c[(i * 4 + q) * 3 + 2] = base[2] * k2; const hk = Math.max(0, lv) * 0.55; hc[(i * 4 + q) * 3] = base[0] * hk; hc[(i * 4 + q) * 3 + 1] = base[1] * hk; hc[(i * 4 + q) * 3 + 2] = base[2] * hk; }
    });
    this.insertColors.needsUpdate = true; this.haloColors.needsUpdate = true;
    // cue arrow floats over the playfield and points at the called object
    const am = this.cueArrow.material as THREE.MeshBasicMaterial; const hm = this.cueHalo.material as THREE.SpriteMaterial;
    if (v.cueId) {
      let tx = 0, ty = 0, nx = 0, ny = -1;
      const t = T.targets.find(q => q.id === v.cueId); const bmp = T.circles.find(q => q.id === v.cueId);
      if (t) { tx = t.x; ty = t.y; nx = t.nx; ny = t.ny; } else if (bmp) { tx = bmp.x; ty = bmp.y; nx = 0; ny = -1; }
      const bob = 0.012 * (0.5 + 0.5 * Math.sin(now * 7));
      const d = (bmp ? 0.06 : 0.095) + bob;
      this.cueArrow.position.copy(P(tx + nx * d, ty + ny * d, 0.03));
      this.cueArrow.rotation.set(0, Math.atan2(nx, -ny), 0);
      am.opacity = 0.8 + 0.2 * Math.sin(now * 9); this.cueArrow.visible = this.cueHalo.visible = true;
      this.cueHalo.position.copy(P(tx + nx * 0.01, ty + ny * 0.01, 0.02)); hm.opacity = 0.55 + 0.4 * Math.sin(now * 9);
    } else { am.opacity = 0; hm.opacity = 0; this.cueArrow.visible = this.cueHalo.visible = false; }
    // gate
    this.gate.rotation.y = (this.gate.userData.base as number) + v.gateOpen * 1.3;
    // toys
    this.placeToy(this.cow, v.cow, 'walk'); this.placeToy(this.horse, v.horse, 'rock'); this.placeToy(this.truck, v.truck, 'truck', now);
    // storm: rain on the glass, lightning on the key light
    (this.rain.material as THREE.MeshBasicMaterial).opacity = v.storm * 0.7; this.rain.visible = v.storm > 0.01;
    if (v.storm > 0) this.rainTex.offset.y -= dt * 0.35;
    this.key.intensity = 2.4 * (1 - v.storm * 0.35) + v.lightning * 7;
    this.hemi.intensity = this.hemiBase * (1 - v.storm * 0.3) + v.lightning * 1.5;
    this.scene.environmentIntensity = 0.38 + v.lightning * 0.8;
    // camera: fixed 3/4 view, slight follow on the lowest ball, short shake on big hits
    let fx = 0, fy = 0.4; if (v.balls.length) { const lb = v.balls.reduce((a, b) => (b.y < a.y ? b : a)); fx = lb.x; fy = lb.y; }
    this.follow.x += (fx * 0.06 - this.follow.x) * Math.min(1, dt * 3); this.follow.y += ((fy - 0.45) * 0.05 - this.follow.y) * Math.min(1, dt * 3);
    const sh = v.shake; this.shakeV.set((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0).multiplyScalar(0.006);
    this.camera.position.copy(this.camBase).add(this.shakeV); this.camera.position.x += this.follow.x * 0.5;
    this.look.copy(this.lookBase); this.look.x += this.follow.x; this.look.z -= this.follow.y; this.camera.lookAt(this.look);
    this.updateGuide(v, now); this.updateUpPost(v);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }

  // shot guide (hook for the game): a ring where the ball must be when you flip again, and a faint line to the called target
  private guideObj: { root: THREE.Group; ring: THREE.Mesh; arm: THREE.Group; line: THREE.Mesh; mat: THREE.MeshBasicMaterial } | null = null;
  private updateGuide(v: ViewState, now: number) {
    const gd = v.guide;
    if (!gd || gd.on <= 0) { if (this.guideObj) this.guideObj.root.visible = false; return; }
    if (!this.guideObj) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const root = new THREE.Group(); const ring = new THREE.Mesh(new THREE.RingGeometry(0.010, 0.0135, 28), mat); ring.rotation.x = -Math.PI / 2;
      const arm = new THREE.Group(); const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.003), mat); line.rotation.x = -Math.PI / 2; line.position.x = 0.5; arm.add(line);
      root.add(ring, arm); root.renderOrder = 5; ring.renderOrder = 5; line.renderOrder = 5; this.group.add(root); this.guideObj = { root, ring, arm, line, mat };
    }
    const o = this.guideObj; o.root.visible = true;
    o.ring.position.copy(P(gd.x, gd.y, 0.0025)); o.arm.position.copy(P(gd.x, gd.y, 0.0025));
    const dx = gd.tx - gd.x, dy = gd.ty - gd.y; o.arm.rotation.y = Math.atan2(dy, dx); o.arm.scale.x = Math.hypot(dx, dy);
    o.mat.opacity = Math.min(1, gd.on) * (0.55 + 0.35 * Math.sin(now * 10));
  }

  private upPostObj: THREE.Group | null = null;
  private updateUpPost(v: ViewState) {
    const k = v.upPost ?? 0;
    if (!this.upPostObj) {
      const c = this.table.circles.find(q => q.id === 'upPost'); if (!c) return;
      const g = new THREE.Group(); g.position.copy(P(c.x, c.y, 0));
      const metal = new THREE.MeshStandardMaterial({ color: 0xd8c89a, metalness: 0.9, roughness: 0.3 });
      const rubber = new THREE.MeshStandardMaterial({ color: 0xf1e6c8, roughness: 0.6, emissive: 0xffb347, emissiveIntensity: 0.4 });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.03, 10), metal); rod.position.y = 0.015;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(c.r - 0.002, 0.0028, 6, 16), rubber); ring.rotation.x = Math.PI / 2; ring.position.y = 0.009;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0055, 0.004, 12), metal); cap.position.y = 0.031;
      g.add(rod, ring, cap); this.group.add(g); this.upPostObj = g;
    }
    const g = this.upPostObj; g.visible = k > 0.01; g.position.y = -0.03 * (1 - k);
  }

  private placeToy(t: Toy, s: ViewToy, mode: 'walk' | 'rock' | 'truck', now = 0) {
    t.root.visible = s.on;
    if (!s.on) return;
    t.root.position.copy(P(s.x, s.y, -0.03 * (1 - s.rise)));
    t.root.rotation.y = s.heading;
    if (mode === 'walk') poseWalker(t, s.phase, s.gait); else if (mode === 'rock') poseRocker(t, s.phase, s.gait); else poseTruck(t, s.phase, now);
  }

  info() { const i = this.renderer.info.render; return { calls: i.calls, tris: i.triangles, pr: this.pr, tier: this.tier }; }
  gpuName(): string { const gl = this.renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)); }
}

let _blob: THREE.Texture | null = null;
function blobTex() { if (_blob) return _blob; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); _blob = new THREE.CanvasTexture(c); return _blob; }
let _halo: THREE.Texture | null = null;
function haloTexture() { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); _halo = new THREE.CanvasTexture(c); return _halo; }
