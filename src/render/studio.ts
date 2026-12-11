// The studio around the cabinet: a dim 1936 radio studio (velvet curtain, walnut panelling, sconces, an ON AIR lamp,
// a ribbon microphone, the sound man's door). Painted once per resize into a 2D canvas behind the WebGL canvas, in the
// table camera's own perspective, so it costs the GPU nothing per frame and stays sharp at any pixel ratio.
import { paintBackboxArt } from './art.ts';

export type Proj = (x: number, y: number, z: number) => { x: number; y: number; d: number } | null;
/** camera-space projector with near clipping for polygons */
export interface StudioCam { toCam(x: number, y: number, z: number): [number, number, number]; toScreen(cx: number, cy: number, cz: number): [number, number]; }

const FLOOR = -0.86, WX = 0.98, BACK = -2.4, CEIL = 2.4, NEAR = 0.06;
type V3 = [number, number, number];

export interface StudioLayout { onAir: { x: number; y: number; s: number } | null }

export function paintStudio(cv: HTMLCanvasElement, cam: StudioCam, W: number, H: number, dpr: number, tableCenter: [number, number]): StudioLayout {
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const P = (x: number, y: number, z: number) => { const c = cam.toCam(x, y, z); if (c[2] > -NEAR) return null; const s = cam.toScreen(c[0], c[1], c[2]); return { x: s[0], y: s[1], d: -c[2] }; };
  /** clip a world polygon at the near plane and trace it as a screen path */
  const poly = (pts: V3[]) => {
    const cs = pts.map(p => cam.toCam(p[0], p[1], p[2]));
    const out: V3[] = [];
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i], b = cs[(i + 1) % cs.length]; const ina = a[2] <= -NEAR, inb = b[2] <= -NEAR;
      if (ina) out.push(a);
      if (ina !== inb) { const t = (-NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -NEAR]); }
    }
    g.beginPath(); if (out.length < 3) return false;
    out.forEach((c, i) => { const s = cam.toScreen(c[0], c[1], c[2]); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); }); g.closePath(); return true;
  };
  const fillPoly = (pts: V3[], style: string | CanvasGradient) => { if (poly(pts)) { g.fillStyle = style; g.fill(); } };
  const linePts = (a: V3, b: V3, style: string, w: number) => { const pa = P(...a), pb = P(...b); if (!pa || !pb) return; g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); };
  const pxPerM = (x: number, y: number, z: number) => { const a = P(x, y, z), b = P(x, y + 0.1, z); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) * 10 : 0; };

  g.fillStyle = '#0a0605'; g.fillRect(0, 0, W, H);

  // ---------- back wall: velvet curtain ----------
  curtain(g, fillPoly, P, [[-WX, BACK], [WX, BACK]], 0.075, '#5a0f12');
  // ---------- side walls ----------
  for (const sd of [-1, 1]) {
    const x = sd * WX;
    // dado: walnut panels with gold rails up to 1.0 m
    fillPoly([[x, FLOOR, BACK], [x, FLOOR, 1.6], [x, FLOOR + 1.0, 1.6], [x, FLOOR + 1.0, BACK]], '#2a170c');
    for (let z = BACK; z < 1.6; z += 0.5) {
      fillPoly([[x, FLOOR + 0.12, z + 0.05], [x, FLOOR + 0.12, z + 0.45], [x, FLOOR + 0.92, z + 0.45], [x, FLOOR + 0.92, z + 0.05]], sd < 0 ? '#3a2112' : '#3d2313');
      if (poly([[x, FLOOR + 0.12, z + 0.05], [x, FLOOR + 0.12, z + 0.45], [x, FLOOR + 0.92, z + 0.45], [x, FLOOR + 0.92, z + 0.05]])) { g.strokeStyle = 'rgba(216,178,90,0.35)'; g.lineWidth = 1.2; g.stroke(); }
    }
    linePts([x, FLOOR + 1.0, BACK], [x, FLOOR + 1.0, 1.6], 'rgba(226,189,107,0.7)', 2.5);
    linePts([x, FLOOR + 1.04, BACK], [x, FLOOR + 1.04, 1.6], 'rgba(226,189,107,0.35)', 1.2);
    if (sd < 0) curtain(g, fillPoly, P, [[x, BACK], [x, 1.6]], 0.07, '#5e1013', FLOOR + 1.06);
    else {
      // acoustic panels: fluted cream-ochre with deco stepped tops
      fillPoly([[x, FLOOR + 1.06, BACK], [x, FLOOR + 1.06, 1.6], [x, CEIL, 1.6], [x, CEIL, BACK]], '#3b2a1a');
      for (let z = BACK + 0.1; z < 1.5; z += 0.6) {
        fillPoly([[x, FLOOR + 1.12, z], [x, FLOOR + 1.12, z + 0.48], [x, FLOOR + 2.1, z + 0.48], [x, FLOOR + 2.1, z]], '#4a3520');
        for (let k = 1; k < 8; k++) linePts([x, FLOOR + 1.14, z + k * 0.06], [x, FLOOR + 2.08, z + k * 0.06], 'rgba(0,0,0,0.28)', 1);
        fillPoly([[x, FLOOR + 2.1, z + 0.08], [x, FLOOR + 2.1, z + 0.4], [x, FLOOR + 2.18, z + 0.4], [x, FLOOR + 2.18, z + 0.08]], '#5a4226');
      }
    }
    // a gold cornice line
    linePts([x, CEIL - 0.05, BACK], [x, CEIL - 0.05, 1.6], 'rgba(226,189,107,0.5)', 2);
  }
  // ---------- floor: oxblood and black deco tiles ----------
  const T = 0.34;
  for (let i = Math.floor(-WX / T); i < Math.ceil(WX / T); i++) for (let j = Math.floor(BACK / T); j < Math.ceil(1.8 / T); j++) {
    const x0 = Math.max(-WX, i * T), x1 = Math.min(WX, (i + 1) * T), z0 = Math.max(BACK, j * T), z1 = Math.min(1.8, (j + 1) * T);
    fillPoly([[x0, FLOOR, z0], [x1, FLOOR, z0], [x1, FLOOR, z1], [x0, FLOOR, z1]], (i + j) & 1 ? '#2b100c' : '#130b08');
  }
  // brass inlay border around the cabinet spot
  for (const [a, b] of [[[-0.6, -1.5], [0.66, -1.5]], [[0.66, -1.5], [0.66, 0.6]], [[0.66, 0.6], [-0.6, 0.6]], [[-0.6, 0.6], [-0.6, -1.5]]] as [number[], number[]][]) linePts([a[0], FLOOR, a[1]], [b[0], FLOOR, b[1]], 'rgba(226,189,107,0.45)', 2);
  // skirting boards
  for (const sd of [-1, 1]) fillPoly([[sd * WX, FLOOR, BACK], [sd * WX, FLOOR, 1.8], [sd * WX, FLOOR + 0.1, 1.8], [sd * WX, FLOOR + 0.1, BACK]], '#140b06');

  // ---------- cabinet: shadow on the floor, legs, the head with its lit glass ----------
  g.save(); g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 40; fillPoly([[-0.34, FLOOR, -1.2], [0.38, FLOOR, -1.2], [0.38, FLOOR, 0.2], [-0.34, FLOOR, 0.2]], 'rgba(0,0,0,0.7)'); g.restore();
  for (const [lx, lz] of [[-0.31, -1.06], [0.35, -1.06], [-0.31, 0.06], [0.35, 0.06]]) {
    const a = P(lx, -0.14, lz), b = P(lx * 1.06, FLOOR, lz); if (!a || !b) continue; const w = Math.max(2, pxPerM(lx, -0.5, lz) * 0.045);
    const lg = g.createLinearGradient(a.x - w, 0, a.x + w, 0); lg.addColorStop(0, '#2b2a28'); lg.addColorStop(0.45, '#d8d2c4'); lg.addColorStop(1, '#3a3834');
    g.strokeStyle = lg; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // the head (backbox): walnut box standing on the back of the cabinet, lit glass facing the player
  const hz0 = -1.13, hz1 = -1.33, hy0 = 0.16, hy1 = 0.92, hx0 = -0.31, hx1 = 0.35;
  fillPoly([[hx0, hy1, hz0], [hx1, hy1, hz0], [hx1, hy1, hz1], [hx0, hy1, hz1]], '#24140a');
  fillPoly([[hx0, hy0, hz0], [hx1, hy0, hz0], [hx1, hy1, hz0], [hx0, hy1, hz0]], '#3a2112');
  {
    const a = P(hx0 + 0.04, hy1 - 0.04, hz0 + 0.001), b = P(hx1 - 0.04, hy0 + 0.1, hz0 + 0.001);
    if (a && b) { const art = paintBackboxArt(Math.max(64, Math.round((b.x - a.x) * dpr)), Math.max(48, Math.round((b.y - a.y) * dpr))); g.save(); g.shadowColor = 'rgba(255,190,100,0.55)'; g.shadowBlur = 30; g.drawImage(art, a.x, a.y, b.x - a.x, b.y - a.y); g.restore(); }
  }

  // ---------- props in the room ----------
  // sound man's door on a little cart (left, by the curtain)
  effectsDoor(g, P, -0.66, -0.75);
  // ribbon microphone on a floor stand (right)
  ribbonMic(g, P, 0.7, -0.62, 0.32);
  // sconces: deco fans with warm pools of light
  const sconces: V3[] = [[-WX + 0.01, FLOOR + 1.75, -1.6], [-WX + 0.01, FLOOR + 1.75, -0.2], [WX - 0.01, FLOOR + 1.75, -1.6], [WX - 0.01, FLOOR + 1.75, -0.2], [WX - 0.01, FLOOR + 1.75, 1.0], [-WX + 0.01, FLOOR + 1.75, 1.0]];
  for (const s of sconces) sconce(g, P, s);
  // ON AIR lamp on its bracket (left wall, high): the DOM lamp sits on this spot and lights up on the air
  const oa = P(-WX + 0.16, FLOOR + 2.05, -1.05); const oaS = oa ? pxPerM(-WX + 0.16, FLOOR + 2.05, -1.05) : 0;
  if (oa) { const b = P(-WX + 0.01, FLOOR + 2.05, -1.05); if (b) linePts([-WX + 0.01, FLOOR + 2.05, -1.05], [-WX + 0.1, FLOOR + 2.05, -1.05], '#6b5a3a', Math.max(2, oaS * 0.02)); }

  // ---------- light: warm pool over the cabinet, haze, vignette ----------
  const [tcx, tcy] = tableCenter; const R = Math.max(W, H);
  g.globalCompositeOperation = 'lighter';
  let rg = g.createRadialGradient(tcx, tcy, R * 0.05, tcx, tcy, R * 0.75); rg.addColorStop(0, 'rgba(255,170,90,0.16)'); rg.addColorStop(0.5, 'rgba(255,140,60,0.05)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  rg = g.createRadialGradient(tcx, tcy, R * 0.3, tcx, tcy, R * 0.95); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // film grain so the gradients never band
  grain(g, W, H);
  return { onAir: oa ? { x: oa.x, y: oa.y, s: oaS } : null };
}

function curtain(g: CanvasRenderingContext2D, fillPoly: (p: V3[], s: string | CanvasGradient) => void, P: (x: number, y: number, z: number) => { x: number; y: number; d: number } | null, span: [number, number][], fold: number, base: string, y0 = FLOOR) {
  // span: two (x,z) ends along a wall; folds are vertical strips shaded light-dark-light across each strip
  const [a, b] = span; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.ceil(L / fold);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n; const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
    const pa = P(x0, (y0 + CEIL) / 2, z0), pb = P(x1, (y0 + CEIL) / 2, z1);
    let style: string | CanvasGradient = base;
    if (pa && pb && Math.hypot(pb.x - pa.x, pb.y - pa.y) > 0.5) {
      const gr = (g as CanvasRenderingContext2D).createLinearGradient(pa.x, pa.y, pb.x, pb.y);
      gr.addColorStop(0, '#2a0507'); gr.addColorStop(0.35, base); gr.addColorStop(0.55, '#8a2226'); gr.addColorStop(0.8, base); gr.addColorStop(1, '#2a0507'); style = gr;
    }
    fillPoly([[x0, y0, z0], [x1, y0, z1], [x1, CEIL, z1], [x0, CEIL, z0]], style);
  }
  // a gold tasselled tie-back line along the hem
  const pa = P(a[0], y0 + 0.02, a[1]), pb = P(b[0], y0 + 0.02, b[1]);
  if (pa && pb) { g.strokeStyle = 'rgba(226,189,107,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); }
}

function sconce(g: CanvasRenderingContext2D, P: (x: number, y: number, z: number) => { x: number; y: number; d: number } | null, s: V3) {
  const c = P(s[0], s[1], s[2]); if (!c) return; const u = P(s[0], s[1] + 0.1, s[2]); if (!u) return; const k = Math.hypot(u.x - c.x, u.y - c.y) * 10; // px per metre
  g.save(); g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, k * 0.9); rg.addColorStop(0, 'rgba(255,200,120,0.55)'); rg.addColorStop(0.25, 'rgba(255,160,80,0.18)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = rg; g.fillRect(c.x - k, c.y - k, k * 2, k * 2);
  g.restore();
  // the fan: a half disc of frosted glass with gold ribs
  const r = k * 0.11; g.save(); g.translate(c.x, c.y);
  const fg = g.createLinearGradient(0, -r, 0, r * 0.3); fg.addColorStop(0, '#fff4dc'); fg.addColorStop(1, '#e2a75a');
  g.fillStyle = fg; g.beginPath(); g.moveTo(-r, 0); g.arc(0, 0, r, Math.PI, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(150,100,40,0.9)'; g.lineWidth = Math.max(1, r * 0.06); for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
  g.fillStyle = '#8a6a2a'; g.fillRect(-r * 0.25, 0, r * 0.5, r * 0.35);
  g.restore();
}

function ribbonMic(g: CanvasRenderingContext2D, P: (x: number, y: number, z: number) => { x: number; y: number; d: number } | null, x: number, z: number, hy: number) {
  const head = P(x, hy, z), foot = P(x, FLOOR, z), up = P(x, hy + 0.1, z); if (!head || !foot || !up) return;
  const k = Math.hypot(up.x - head.x, up.y - head.y) * 10; // px per metre
  // base: a heavy round foot
  g.fillStyle = '#16120e'; g.beginPath(); g.ellipse(foot.x, foot.y, k * 0.16, k * 0.06, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(216,200,170,0.5)'; g.lineWidth = 1.5; g.stroke();
  // stand: chrome tube
  const sw = Math.max(2, k * 0.018); const sg = g.createLinearGradient(head.x - sw, 0, head.x + sw, 0); sg.addColorStop(0, '#2a2825'); sg.addColorStop(0.5, '#e9e4d8'); sg.addColorStop(1, '#3a3732');
  g.strokeStyle = sg; g.lineWidth = sw; g.beginPath(); g.moveTo(foot.x, foot.y); g.lineTo(head.x, head.y + k * 0.1); g.stroke();
  // yoke and capsule: the 1930s ribbon mic, a rounded lozenge with a ribbed grille and a gold band
  g.save(); g.translate(head.x, head.y);
  const w = k * 0.085, h = k * 0.16;
  g.strokeStyle = '#2a2622'; g.lineWidth = Math.max(2, k * 0.012); g.beginPath(); g.moveTo(-w * 1.15, 0); g.lineTo(-w * 1.15, h * 0.62); g.lineTo(w * 1.15, h * 0.62); g.lineTo(w * 1.15, 0); g.stroke();
  const cg = g.createLinearGradient(-w, 0, w, 0); cg.addColorStop(0, '#3c3a36'); cg.addColorStop(0.35, '#f2ede2'); cg.addColorStop(0.6, '#a9a399'); cg.addColorStop(1, '#2c2a27');
  g.fillStyle = cg; g.beginPath(); g.roundRect(-w, -h / 2, w * 2, h, w * 0.9); g.fill();
  g.fillStyle = 'rgba(20,16,12,0.55)'; for (let yy = -h / 2 + h * 0.12; yy < h / 2 - h * 0.1; yy += h * 0.07) g.fillRect(-w * 0.82, yy, w * 1.64, Math.max(1, h * 0.025));
  g.fillStyle = '#d9b25a'; g.fillRect(-w, -h * 0.03, w * 2, h * 0.07);
  g.restore();
  // a soft highlight from the sconces
  g.save(); g.globalCompositeOperation = 'lighter'; const hg = g.createRadialGradient(head.x - w * 0.3, head.y - h * 0.2, 0, head.x, head.y, k * 0.3); hg.addColorStop(0, 'rgba(255,220,170,0.25)'); hg.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = hg; g.fillRect(head.x - k * 0.3, head.y - k * 0.3, k * 0.6, k * 0.6); g.restore();
}

function effectsDoor(g: CanvasRenderingContext2D, P: (x: number, y: number, z: number) => { x: number; y: number; d: number } | null, x: number, z: number) {
  // a sound-effects door: a half-size door in a frame on a wheeled box, facing the player
  const f0 = P(x - 0.2, FLOOR + 0.12, z), f1 = P(x + 0.2, FLOOR + 1.25, z); if (!f0 || !f1) return;
  const l = Math.min(f0.x, f1.x), r = Math.max(f0.x, f1.x), t = Math.min(f0.y, f1.y), b = Math.max(f0.y, f1.y); const w = r - l, h = b - t;
  g.save();
  g.fillStyle = '#1a0f08'; g.fillRect(l - w * 0.08, b - h * 0.02, w * 1.16, h * 0.12);
  g.fillStyle = '#4a2c17'; g.fillRect(l, t, w, h);
  g.fillStyle = '#6b4424'; g.fillRect(l + w * 0.1, t + h * 0.07, w * 0.8, h * 0.86);
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = Math.max(1, w * 0.02);
  g.strokeRect(l + w * 0.18, t + h * 0.13, w * 0.64, h * 0.3); g.strokeRect(l + w * 0.18, t + h * 0.5, w * 0.64, h * 0.36);
  g.fillStyle = '#e2bd6b'; g.beginPath(); g.arc(l + w * 0.8, t + h * 0.52, Math.max(1.5, w * 0.04), 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0c0705'; for (const wx of [0.08, 0.92]) { g.beginPath(); g.arc(l + w * wx, b + h * 0.1, Math.max(2, w * 0.06), 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(241,230,200,0.75)'; g.font = Math.max(8, Math.round(w * 0.12)) + 'px Limelight'; g.textAlign = 'center'; g.fillText('EFFECTS', l + w / 2, b + h * 0.075);
  g.restore();
}

function grain(g: CanvasRenderingContext2D, W: number, H: number) {
  const n = document.createElement('canvas'); n.width = n.height = 128; const ng = n.getContext('2d')!; const id = ng.createImageData(128, 128);
  let s = 7; for (let i = 0; i < id.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 10; }
  ng.putImageData(id, 0, 0); g.fillStyle = g.createPattern(n, 'repeat')!; g.fillRect(0, 0, W, H);
}
