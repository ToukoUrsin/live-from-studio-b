// The studio around the cabinet: a dim 1936 radio studio (velvet curtain, walnut panelling, sconces, an ON AIR lamp,
// the sound man's door). Painted once per resize into a 2D canvas behind the WebGL canvas, in the
// table camera's own perspective, so it costs the GPU nothing per frame and stays sharp at any pixel ratio.
import { paintBackboxArt } from './art.ts';

export type Proj = (x: number, y: number, z: number) => { x: number; y: number; d: number } | null;
/** camera-space projector with near clipping for polygons */
export interface StudioCam { toCam(x: number, y: number, z: number): [number, number, number]; toScreen(cx: number, cy: number, cz: number): [number, number]; }

const FLOOR = -0.86, WX = 0.98, BACK = -2.4, CEIL = 2.4, NEAR = 0.06;
type V3 = [number, number, number];

export interface StudioLayout { onAir: { x: number; y: number; s: number } | null; lamps: { x: number; y: number; r: number; sy: number; kind: string }[] }

export function paintStudio(cv: HTMLCanvasElement, cam: StudioCam, W: number, H: number, dpr: number, tableCenter: [number, number], tableHalf = 0): StudioLayout {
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
    fillPoly([[x, FLOOR, BACK], [x, FLOOR, 3.2], [x, FLOOR + 1.0, 3.2], [x, FLOOR + 1.0, BACK]], '#2a170c');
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
  // ---------- floor: waxed walnut boards running toward the player (they converge, so the floor reads as a plane) ----------
  const lamps: StudioLayout['lamps'] = [];   // where the practical lamps sit on screen (the view lights them for the finale)
  const ZF = 3.2; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const BW = 0.11; const tones = ['#2b170c', '#321b0e', '#27140a', '#2e190d', '#241209'];
  for (let x = -WX; x < WX - 1e-6; x += BW) {
    let z = BACK - rnd() * 1.2; const x1 = Math.min(WX, x + BW);
    while (z < ZF) { const L = 0.9 + rnd() * 0.9; const z1 = Math.min(ZF, z + L); fillPoly([[x, FLOOR, Math.max(BACK, z)], [x1, FLOOR, Math.max(BACK, z)], [x1, FLOOR, z1], [x, FLOOR, z1]], tones[Math.floor(rnd() * tones.length)]); if (z > BACK) linePts([x, FLOOR, z], [x1, FLOOR, z], 'rgba(0,0,0,0.55)', 1.2); z = z1; }
    // grain: a few long streaks per board, lighter and darker, and a waxed bevel catching the light on the board's edge
    for (let k = 0; k < 3; k++) { const gx = x + BW * (0.18 + 0.3 * k + rnd() * 0.12); linePts([gx, FLOOR, BACK], [gx + (rnd() - 0.5) * 0.02, FLOOR, ZF], rnd() < 0.5 ? 'rgba(120,70,35,0.16)' : 'rgba(0,0,0,0.16)', 1); }
    linePts([x + 0.004, FLOOR, BACK], [x + 0.004, FLOOR, ZF], 'rgba(255,200,140,0.07)', 1);
    linePts([x, FLOOR, BACK], [x, FLOOR, ZF], 'rgba(0,0,0,0.6)', 1.3);
  }
  // the wax: each sconce's light lies on the boards as a long soft streak toward the player
  for (const sd of [-1, 1]) for (const sz of [-1.6, -0.2, 1.0]) {
    const c = P(sd * (WX - 0.22), FLOOR, sz + 0.25), e = P(sd * (WX - 0.08), FLOOR, sz + 0.25), f = P(sd * (WX - 0.22), FLOOR, sz + 1.1); if (!c || !e || !f) continue;
    const rx = Math.max(4, Math.abs(e.x - c.x)), ry = Math.max(6, Math.hypot(f.x - c.x, f.y - c.y)); lamps.push({ x: c.x, y: c.y + ry * 0.35, r: rx * 2.2, sy: Math.min(2.5, ry / rx * 0.6), kind: 'pool' }); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(c.x, c.y); g.rotate(Math.atan2(f.y - c.y, f.x - c.x) - Math.PI / 2); g.scale(1, ry / rx);
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, rx); sg.addColorStop(0, 'rgba(255,190,120,0.16)'); sg.addColorStop(0.5, 'rgba(255,160,90,0.05)'); sg.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = sg; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
  }
  // the rug under the cabinet: a jade field, an oxblood band with a gold step pattern, gold rules, fringed ends
  const RX0 = -0.6, RX1 = 0.66, RZ0 = -1.5, RZ1 = 0.66, RB = 0.085;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10; fillPoly([[RX0, FLOOR, RZ0], [RX1, FLOOR, RZ0], [RX1, FLOOR, RZ1], [RX0, FLOOR, RZ1]], '#4a1210'); g.restore();
  fillPoly([[RX0 + RB, FLOOR, RZ0 + RB], [RX1 - RB, FLOOR, RZ0 + RB], [RX1 - RB, FLOOR, RZ1 - RB], [RX0 + RB, FLOOR, RZ1 - RB]], '#123a33');
  const ruleRect = (i: number, style: string, w: number) => { const q: [number, number][] = [[RX0 + i, RZ0 + i], [RX1 - i, RZ0 + i], [RX1 - i, RZ1 - i], [RX0 + i, RZ1 - i]]; for (let k = 0; k < 4; k++) linePts([q[k][0], FLOOR, q[k][1]], [q[(k + 1) % 4][0], FLOOR, q[(k + 1) % 4][1]], style, w); };
  ruleRect(0.012, 'rgba(226,189,107,0.85)', 2); ruleRect(RB - 0.008, 'rgba(226,189,107,0.85)', 2); ruleRect(RB + 0.03, 'rgba(226,189,107,0.35)', 1.2);
  // stepped deco motif along the long sides of the band (the ones the player sees beside the cabinet)
  for (const [bx0, bx1] of [[RX0 + 0.02, RX0 + RB - 0.02], [RX1 - RB + 0.02, RX1 - 0.02]]) {
    for (let z = RZ0 + RB; z < RZ1 - RB - 0.1; z += 0.16) {
      const xm = (bx0 + bx1) / 2, hw = (bx1 - bx0) / 2;
      fillPoly([[xm - hw, FLOOR, z + 0.08], [xm, FLOOR, z], [xm + hw, FLOOR, z + 0.08], [xm, FLOOR, z + 0.16]], 'rgba(226,189,107,0.55)');
      fillPoly([[xm - hw * 0.45, FLOOR, z + 0.08], [xm, FLOOR, z + 0.04], [xm + hw * 0.45, FLOOR, z + 0.08], [xm, FLOOR, z + 0.12]], '#123a33');
    }
  }
  for (const zf of [RZ0, RZ1]) for (let x = RX0 + 0.01; x < RX1; x += 0.018) linePts([x, FLOOR, zf], [x, FLOOR, zf + (zf === RZ0 ? -0.04 : 0.04)], 'rgba(220,200,160,0.5)', 1);
  // skirting boards
  for (const sd of [-1, 1]) fillPoly([[sd * WX, FLOOR, BACK], [sd * WX, FLOOR, ZF], [sd * WX, FLOOR + 0.1, ZF], [sd * WX, FLOOR + 0.1, BACK]], '#140b06');
  // the studio's work on the floor: a mic cable snaking to the cabinet, the sound man's coconut shells and gravel tray
  cable(g, P, [[0.95, -0.3], [0.78, -0.1], [0.6, -0.35], [0.5, -0.05], [0.42, 0.2], [0.33, 0.12]]);
  coconuts(g, P, -0.46, 0.34); gravelTray(g, P, 0.47, -0.55);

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
    if (a && b) { const art = paintBackboxArt(Math.max(64, Math.round((b.x - a.x) * dpr)), Math.max(48, Math.round((b.y - a.y) * dpr))); g.save(); g.shadowColor = 'rgba(255,190,100,0.55)'; g.shadowBlur = 30; g.drawImage(art, a.x, a.y, b.x - a.x, b.y - a.y); g.restore(); lamps.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: (b.x - a.x) * 0.75, sy: Math.max(0.4, (b.y - a.y) / (b.x - a.x)), kind: 'glass' }); }
  }

  // ---------- props in the room ----------
  // sound man's door on a little cart (left, by the curtain)
  effectsDoor(g, P, -0.66, -0.75);
  onAirSet(g, P, linePts, fillPoly);
  // sconces: deco fans with warm pools of light
  const sconces: V3[] = [[-WX + 0.01, FLOOR + 1.75, -1.6], [-WX + 0.01, FLOOR + 1.75, -0.2], [WX - 0.01, FLOOR + 1.75, -1.6], [WX - 0.01, FLOOR + 1.75, -0.2], [WX - 0.01, FLOOR + 1.75, 1.0], [-WX + 0.01, FLOOR + 1.75, 1.0]];
  for (const s of sconces) { sconce(g, P, s); const c = P(s[0], s[1], s[2]), u = P(s[0], s[1] + 0.1, s[2]); if (c && u) lamps.push({ x: c.x, y: c.y, r: Math.hypot(u.x - c.x, u.y - c.y) * 10 * 0.75, sy: 1, kind: 'sconce' }); }
  // ON AIR lamp on its bracket (left wall, high): the DOM lamp sits on this spot and lights up on the air
  const oa = P(-WX + 0.16, FLOOR + 2.05, -1.05); const oaS = oa ? pxPerM(-WX + 0.16, FLOOR + 2.05, -1.05) : 0;
  if (oa) { const b = P(-WX + 0.01, FLOOR + 2.05, -1.05); if (b) linePts([-WX + 0.01, FLOOR + 2.05, -1.05], [-WX + 0.1, FLOOR + 2.05, -1.05], '#6b5a3a', Math.max(2, oaS * 0.02)); }

  // the overhead studio lamp: a warm pool on the floor around the cabinet, in the floor's perspective
  { const c = P(0.03, FLOOR, -0.35), ex = P(1.0, FLOOR, -0.35), ez = P(0.03, FLOOR, 0.75);
    if (c && ex && ez) { const rx = Math.abs(ex.x - c.x), ry = Math.max(8, Math.abs(ez.y - c.y)); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(c.x, c.y); g.scale(1, ry / rx);
      const pg = g.createRadialGradient(0, 0, 0, 0, 0, rx); pg.addColorStop(0, 'rgba(255,190,110,0.24)'); pg.addColorStop(0.5, 'rgba(255,160,80,0.09)'); pg.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = pg; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); } }
  // ---------- light: warm pool over the cabinet, haze, vignette ----------
  const [tcx, tcy] = tableCenter; const R = Math.max(W, H);
  g.globalCompositeOperation = 'lighter';
  let rg = g.createRadialGradient(tcx, tcy, R * 0.05, tcx, tcy, R * 0.75); rg.addColorStop(0, 'rgba(255,170,90,0.16)'); rg.addColorStop(0.5, 'rgba(255,140,60,0.05)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  rg = g.createRadialGradient(tcx, tcy, R * 0.3, tcx, tcy, R * 0.95); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // the stage light: the cabinet stands in the lamp's pool and the studio falls off into dimness around it (a tall pool,
  // the cabinet's shape), so the edges of the frame read as a room at night, not as empty wall
  g.save(); g.translate(tcx, tcy); g.scale(1, 1.35); rg = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.36); rg.addColorStop(0, 'rgba(6,3,2,0)'); rg.addColorStop(0.5, 'rgba(6,3,2,0.34)'); rg.addColorStop(1, 'rgba(6,3,2,0.66)');
  g.fillStyle = rg; g.fillRect(-W * 2, -H * 2, W * 4, H * 4); g.restore();
  // film grain so the gradients never band
  grain(g, W, H);
  // the table stands in a pool of light: past the cabinet the room falls off to dark, more on wide screens where there is more
  // room (a 3440 px ultrawide showed 60% empty brown floor). Painted once per layout: no per-frame cost
  if (tableHalf > 0) {
    // (r0 at the cabinet's edge: the earlier 1.25x started the fall-off past the frame once the view zoomed in, and showed nothing)
    const k = 0.5 + 0.36 * Math.min(1, Math.max(0, (W / H - 1.6) / 0.8)), cx = tableCenter[0], r0 = tableHalf * 1.02, r1 = Math.max(r0 + 60, tableHalf * 2.1);
    for (const sd of [-1, 1]) { const x0 = cx + sd * r0, x1 = cx + sd * r1; const lg = g.createLinearGradient(x0, 0, x1, 0); lg.addColorStop(0, 'rgba(7,4,2,0)'); lg.addColorStop(0.5, 'rgba(7,4,2,' + (k * 0.62).toFixed(3) + ')'); lg.addColorStop(1, 'rgba(7,4,2,' + k.toFixed(3) + ')'); g.fillStyle = lg; if (sd < 0) g.fillRect(0, 0, Math.max(0, x0), H); else g.fillRect(x0, 0, Math.max(0, W - x0), H); }
  }
  return { onAir: oa ? { x: oa.x, y: oa.y, s: oaS } : null, lamps };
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

type Pj = (x: number, y: number, z: number) => { x: number; y: number; d: number } | null;
function cable(g: CanvasRenderingContext2D, P: Pj, pts: [number, number][]) {
  const s = pts.map(([x, z]) => P(x, FLOOR + 0.004, z)); if (s.some(q => !q)) return; const q = s as { x: number; y: number; d: number }[];
  const w = Math.max(2, 600 / q[0].d * 0.012);
  for (const [style, lw] of [['rgba(0,0,0,0.5)', w * 1.8], ['#0d0b0a', w], ['rgba(255,230,190,0.22)', w * 0.3]] as [string, number][]) {
    g.strokeStyle = style; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(q[0].x, q[0].y);
    for (let i = 1; i < q.length - 1; i++) { const mx = (q[i].x + q[i + 1].x) / 2, my = (q[i].y + q[i + 1].y) / 2; g.quadraticCurveTo(q[i].x, q[i].y, mx, my); }
    g.lineTo(q[q.length - 1].x, q[q.length - 1].y); g.stroke();
  }
}
function coconuts(g: CanvasRenderingContext2D, P: Pj, x: number, z: number) {
  // two coconut half-shells on a small board: the sound of hooves
  const b = [P(x - 0.09, FLOOR + 0.01, z - 0.05), P(x + 0.09, FLOOR + 0.01, z - 0.05), P(x + 0.09, FLOOR + 0.01, z + 0.05), P(x - 0.09, FLOOR + 0.01, z + 0.05)]; if (b.some(q => !q)) return;
  g.fillStyle = '#5a3a1e'; g.beginPath(); b.forEach((q, i) => i ? g.lineTo(q!.x, q!.y) : g.moveTo(q!.x, q!.y)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.stroke();
  for (const dx of [-0.04, 0.04]) { const c = P(x + dx, FLOOR + 0.03, z), e = P(x + dx + 0.035, FLOOR + 0.03, z); if (!c || !e) continue; const r = Math.hypot(e.x - c.x, e.y - c.y);
    const gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r); gr.addColorStop(0, '#9a6a3a'); gr.addColorStop(0.6, '#5b3416'); gr.addColorStop(1, '#2a160a');
    g.fillStyle = gr; g.beginPath(); g.ellipse(c.x, c.y, r, r * 0.8, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(30,15,5,0.8)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(c.x, c.y, r * Math.abs(k) / 2.4, r * 0.8, 0, 0, Math.PI * 2); g.stroke(); } }
}
function gravelTray(g: CanvasRenderingContext2D, P: Pj, x: number, z: number) {
  // the footsteps tray: a shallow box of gravel
  const c = [P(x - 0.1, FLOOR + 0.03, z - 0.14), P(x + 0.1, FLOOR + 0.03, z - 0.14), P(x + 0.1, FLOOR + 0.03, z + 0.14), P(x - 0.1, FLOOR + 0.03, z + 0.14)]; if (c.some(q => !q)) return; const q = c as { x: number; y: number }[];
  g.fillStyle = '#3d2614'; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill();
  const inset = (p: { x: number; y: number }, k: number) => { const cx = (q[0].x + q[2].x) / 2, cy = (q[0].y + q[2].y) / 2; return { x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }; };
  const iq = q.map(p => inset(p, 0.82)); g.fillStyle = '#4b4740'; g.beginPath(); iq.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill();
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 260; i++) { const u = r(), v = r(); const a = iq[0], b = iq[1], cc = iq[2], d = iq[3]; const px = (a.x * (1 - u) + b.x * u) * (1 - v) + (d.x * (1 - u) + cc.x * u) * v, py = (a.y * (1 - u) + b.y * u) * (1 - v) + (d.y * (1 - u) + cc.y * u) * v; const t = r(); g.fillStyle = t < 0.4 ? '#6e675b' : t < 0.75 ? '#2c2925' : '#8d8576'; g.fillRect(px, py, 1.6, 1.3); }
  g.strokeStyle = 'rgba(226,189,107,0.25)'; g.lineWidth = 1; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.stroke();
}

/** the studio's set dressing beside the cabinet (round 8): an RCA-style ribbon microphone on its floor stand with the
 *  actor's script on a music stand (left), the thunder sheet on its frame (right), an APPLAUSE sign on the right wall and
 *  the studio clock over the curtain. Painted in the camera's perspective; on wide screens they fill the room. */
type PFn = (x: number, y: number, z: number) => { x: number; y: number; d: number } | null;
function onAirSet(g: CanvasRenderingContext2D, P: PFn, linePts: (a: V3, b: V3, s: string, w: number) => void, fillPoly: (p: V3[], s: string | CanvasGradient) => void) {
  const ppm = (x: number, y: number, z: number) => { const a = P(x, y, z), b = P(x, y + 0.1, z); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) * 10 : 0; };
  const chrome = (a: { x: number; y: number }, b: { x: number; y: number }, w: number) => { const lg = g.createLinearGradient(a.x - w, 0, a.x + w, 0); lg.addColorStop(0, '#2b2a28'); lg.addColorStop(0.45, '#e8e2d4'); lg.addColorStop(1, '#3a3834'); g.strokeStyle = lg; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };
  // ---- the actor's music stand with the script ----
  { const x = -0.5, z = 0.22, top = FLOOR + 1.05; const base = P(x, FLOOR, z), head = P(x, top, z); const k = ppm(x, top, z);
    if (base && head && k > 0) {
      g.save(); g.strokeStyle = '#141110'; g.lineWidth = Math.max(1.5, k * 0.015); g.beginPath(); for (const a of [-0.6, 0.6, 0]) { g.moveTo(base.x, base.y - k * 0.12); g.lineTo(base.x + Math.sin(a) * k * 0.16, base.y + (a ? 0 : k * 0.03)); } g.stroke();
      chrome(base, head, Math.max(1.5, k * 0.016));
      const w = k * 0.3, h = k * 0.22; g.translate(head.x, head.y); g.transform(1, 0, -0.12, 0.85, 0, 0);
      g.fillStyle = '#1a1512'; g.fillRect(-w / 2 - k * 0.01, -h, w + k * 0.02, h + k * 0.02);
      g.fillStyle = '#efe3c4'; g.fillRect(-w / 2 + k * 0.01, -h + k * 0.012, w / 2 - k * 0.015, h - k * 0.02); g.fillStyle = '#e6d8b4'; g.fillRect(k * 0.005, -h + k * 0.012, w / 2 - k * 0.015, h - k * 0.02);
      g.fillStyle = 'rgba(40,30,20,0.55)'; for (let i = 0; i < 9; i++) { for (const sx of [-w / 2 + k * 0.025, k * 0.02]) g.fillRect(sx, -h + k * 0.03 + i * h * 0.095, (w / 2 - k * 0.05) * (0.55 + ((i * 7) % 5) / 10), Math.max(0.6, k * 0.004)); }
      g.fillStyle = '#b3241a'; g.fillRect(-w / 2 + k * 0.025, -h + k * 0.03, w * 0.12, Math.max(1, k * 0.006));
      g.restore();
    } }
  // ---- the thunder sheet: a tall steel sheet hung in a wooden frame ----
  { const x0 = 0.56, x1 = 0.9, z = -0.75, y0 = FLOOR, y1 = FLOOR + 1.75;
    for (const x of [x0, x1]) linePts([x, y0, z], [x, y1, z], '#3a2112', Math.max(2, ppm(x, y1, z) * 0.04));
    linePts([x0 - 0.02, y1, z], [x1 + 0.02, y1, z], '#4a2c17', Math.max(2, ppm(x0, y1, z) * 0.05));
    const a = P(x0 + 0.04, y1 - 0.06, z), b = P(x1 - 0.04, y0 + 0.4, z);
    if (a && b) { const sg = g.createLinearGradient(a.x, a.y, b.x, b.y); sg.addColorStop(0, '#8e9294'); sg.addColorStop(0.3, '#d9dcd8'); sg.addColorStop(0.55, '#6d7173'); sg.addColorStop(0.8, '#b9bcb8'); sg.addColorStop(1, '#55595b');
      g.save(); g.fillStyle = sg; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, a.y); g.quadraticCurveTo(b.x + (b.x - a.x) * 0.05, (a.y + b.y) / 2, b.x, b.y); g.lineTo(a.x, b.y); g.quadraticCurveTo(a.x - (b.x - a.x) * 0.05, (a.y + b.y) / 2, a.x, a.y); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#2b1a0e'; for (const fx of [0.2, 0.8]) { g.fillRect(a.x + (b.x - a.x) * fx - 1, a.y - (a.y - P(x0, y1, z)!.y), 2, a.y - P(x0, y1, z)!.y); }
      g.fillStyle = 'rgba(241,230,200,0.7)'; g.font = Math.max(7, Math.round((b.x - a.x) * 0.11)) + 'px Limelight'; g.textAlign = 'center'; g.fillText('THUNDER', (a.x + b.x) / 2, b.y + (b.x - a.x) * 0.16); g.restore(); } }
  // ---- APPLAUSE sign on the right wall ----
  { const X = WX - 0.012, y0 = FLOOR + 1.88, y1 = FLOOR + 2.12, z0 = -0.95, z1 = -0.25;
    g.save(); g.shadowColor = 'rgba(255,80,50,0.8)'; g.shadowBlur = 18; fillPoly([[X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0]], '#2a0b08'); g.restore();
    fillPoly([[X - 0.002, y0 + 0.025, z0 + 0.025], [X - 0.002, y0 + 0.025, z1 - 0.025], [X - 0.002, y1 - 0.025, z1 - 0.025], [X - 0.002, y1 - 0.025, z0 + 0.025]], '#4a120c');
    const o = P(X - 0.003, y0 + 0.06, z0 + 0.05), ex = P(X - 0.003, y0 + 0.06, z1 - 0.05), ey = P(X - 0.003, y1 - 0.06, z0 + 0.05);
    if (o && ex && ey) { const D = g.getTransform().a; g.save(); g.setTransform(D * (ex.x - o.x), D * (ex.y - o.y), D * (ey.x - o.x), D * (ey.y - o.y), D * o.x, D * o.y); g.font = '10px Limelight'; g.textBaseline = 'alphabetic';
      const m = g.measureText('APPLAUSE').width; g.scale(1 / m, -1 / 7.2);   /* the word fills the box: width 1, cap height (7.2 of 10 px) 1 */ g.fillStyle = '#ff7a5c'; g.shadowColor = '#ff4a2a'; g.shadowBlur = 6; g.fillText('APPLAUSE', 0, 0); g.restore(); } }
  // ---- the studio clock over the curtain ----
  { const c = P(-0.42, FLOOR + 2.1, BACK + 0.02); const k = ppm(-0.42, FLOOR + 2.1, BACK + 0.02);
    if (c && k > 0) { const r = k * 0.2; g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = r * 0.3;
      g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#f3e8cc'; g.beginPath(); g.arc(c.x, c.y, r * 0.86, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1a0e'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(c.x + Math.cos(a) * r * 0.72 - r * 0.03, c.y + Math.sin(a) * r * 0.72 - r * 0.03, r * 0.06, r * 0.06); }
      g.strokeStyle = '#1a1008'; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, r * 0.07); g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(-Math.PI / 2 + 0.52) * r * 0.45, c.y + Math.sin(-Math.PI / 2 + 0.52) * r * 0.45); g.stroke();
      g.lineWidth = Math.max(1, r * 0.045); g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(-Math.PI / 2 - 0.05) * r * 0.66, c.y + Math.sin(-Math.PI / 2 - 0.05) * r * 0.66); g.stroke();
      g.strokeStyle = '#b3241a'; g.lineWidth = Math.max(0.8, r * 0.025); g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(2.2) * r * 0.7, c.y + Math.sin(2.2) * r * 0.7); g.stroke();
      g.restore(); } }
}
