// Hand-designed art drawn into canvases: the lacquered art-deco / western playfield, walnut, tin lithography.
import type { Table } from '../sim/table.ts';
import type { PropInfo } from '../game/props.ts';

export const ART = { X0: -0.248, X1: 0.285, Y0: -0.075, Y1: 1.066 };
export const GOLD = '#d8b25a', CREAM = '#f1e6c8', RED = '#b8321f', JADE = '#2f7a66', INK = '#120d0a', TERRA = '#b4552e';

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function paintPlayfield(T: Table, props: PropInfo[], H = 2048): HTMLCanvasElement {
  const { X0, X1, Y0, Y1 } = ART; const PX = H / (Y1 - Y0); const W = Math.round((X1 - X0) * PX);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const tx = (x: number) => (x - X0) * PX, ty = (y: number) => (Y1 - y) * PX, s = (m: number) => m * PX;
  const R = rng(36);
  // playfield outline (main area + lane) as a clip path
  const outline = () => { g.beginPath(); g.moveTo(tx(-0.235), ty(-0.07)); g.lineTo(tx(-0.235), ty(T.arc.cy)); g.arc(tx(T.arc.cx), ty(T.arc.cy), s(T.arc.r), Math.PI, 0); g.lineTo(tx(0.272), ty(-0.07)); g.closePath(); };
  g.fillStyle = '#050403'; g.fillRect(0, 0, W, H);
  g.save(); outline(); g.clip();
  // base lacquer: deep jade-black
  const bg = g.createRadialGradient(tx(0), ty(0.62), s(0.05), tx(0), ty(0.55), s(0.75));
  bg.addColorStop(0, '#1d4a40'); bg.addColorStop(0.45, '#10302a'); bg.addColorStop(1, '#07110f');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // sunburst behind the bumpers
  const sx = tx(0.008), sy = ty(0.76);
  g.save(); g.translate(sx, sy);
  for (let i = 0; i < 44; i++) { g.rotate(Math.PI * 2 / 44); g.beginPath(); g.moveTo(0, 0); g.lineTo(-s(0.012), -s(1.2)); g.lineTo(s(0.012), -s(1.2)); g.closePath(); g.fillStyle = i % 2 ? 'rgba(216,178,90,0.16)' : 'rgba(241,230,200,0.05)'; g.fill(); }
  g.restore();
  for (const [r, w, a] of [[0.075, 6, 0.85], [0.082, 2, 0.6], [0.16, 3, 0.5], [0.166, 1.5, 0.4], [0.26, 2, 0.25]] as const) { g.strokeStyle = 'rgba(216,178,90,' + a + ')'; g.lineWidth = w; g.beginPath(); g.arc(sx, sy, s(r), 0, Math.PI * 2); g.stroke(); }
  // the mine: timber head frame and a dark adit behind the top lanes
  g.save();
  const mx = tx(-0.015), my = ty(1.0);
  g.fillStyle = '#05080a'; g.beginPath(); g.moveTo(mx - s(0.11), ty(0.885)); g.lineTo(mx - s(0.11), my); g.quadraticCurveTo(mx, my - s(0.07), mx + s(0.11), my); g.lineTo(mx + s(0.11), ty(0.885)); g.closePath(); g.fill();
  g.strokeStyle = '#6b4424'; g.lineWidth = s(0.012); g.beginPath(); g.moveTo(mx - s(0.118), ty(0.875)); g.lineTo(mx - s(0.118), ty(1.0)); g.moveTo(mx + s(0.118), ty(0.875)); g.lineTo(mx + s(0.118), ty(1.0)); g.moveTo(mx - s(0.135), ty(1.0)); g.lineTo(mx + s(0.135), ty(1.0)); g.stroke();
  g.strokeStyle = '#3a2412'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(mx - s(0.135) + i * s(0.054), ty(1.0) - 4); g.lineTo(mx - s(0.135) + i * s(0.054), ty(1.0) + 4); g.stroke(); }
  g.fillStyle = GOLD; g.font = `${Math.round(s(0.019))}px Limelight`; g.textAlign = 'center'; g.fillText('THE LOST MINE', mx, ty(1.012));
  g.restore();
  // mesa skyline band across the middle
  const band = (y0: number, col: string, amp: number, seed: number) => { const r = rng(seed); g.fillStyle = col; g.beginPath(); g.moveTo(0, ty(y0 - 0.2)); let x = 0; g.lineTo(0, ty(y0)); while (x < W) { const w = s(0.03 + r() * 0.07); const h = s(amp * (0.3 + r())); const flat = r() < 0.55; if (flat) { g.lineTo(x + w * 0.2, ty(y0) - h); g.lineTo(x + w * 0.8, ty(y0) - h); g.lineTo(x + w, ty(y0)); } else { g.lineTo(x + w * 0.5, ty(y0) - h * 0.5); g.lineTo(x + w, ty(y0)); } x += w; } g.lineTo(W, ty(y0 - 0.2)); g.closePath(); g.fill(); };
  const sky = g.createLinearGradient(0, ty(0.70), 0, ty(0.56)); sky.addColorStop(0, 'rgba(180,85,46,0)'); sky.addColorStop(1, 'rgba(214,120,60,0.35)'); g.fillStyle = sky; g.fillRect(0, ty(0.70), W, s(0.14));
  band(0.585, '#6e2f19', 0.05, 3); band(0.565, '#8e3d1f', 0.035, 9); band(0.548, '#2a1309', 0.02, 17);
  // saguaro silhouettes
  const cactus = (x: number, y: number, h: number) => { g.fillStyle = '#160b06'; const w = s(0.008); g.fillRect(tx(x) - w / 2, ty(y + h), w, s(h)); g.fillRect(tx(x) - s(0.016), ty(y + h * 0.55), s(0.012), w * 0.8); g.fillRect(tx(x) - s(0.016), ty(y + h * 0.8), w * 0.8, s(h * 0.25)); g.fillRect(tx(x) + s(0.004), ty(y + h * 0.45), s(0.012), w * 0.8); g.fillRect(tx(x) + s(0.012), ty(y + h * 0.7), w * 0.8, s(h * 0.25)); };
  cactus(-0.17, 0.545, 0.05); cactus(0.15, 0.545, 0.04); cactus(-0.06, 0.548, 0.028);
  // lower field: dark jade with a gold ribbon microphone emblem and radio waves
  const low = g.createLinearGradient(0, ty(0.55), 0, ty(0.1)); low.addColorStop(0, '#0b211c'); low.addColorStop(1, '#091614'); g.fillStyle = low; g.fillRect(0, ty(0.548), W, s(0.5));
  g.save(); g.translate(tx(0), ty(0.39));
  for (let k = 1; k <= 4; k++) { g.strokeStyle = 'rgba(216,178,90,' + (0.5 - k * 0.09) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, s(0.03 + k * 0.018), -Math.PI * 0.28, Math.PI * 0.28); g.stroke(); g.beginPath(); g.arc(0, 0, s(0.03 + k * 0.018), Math.PI * 0.72, Math.PI * 1.28); g.stroke(); }
  const grd = g.createLinearGradient(-s(0.025), 0, s(0.025), 0); grd.addColorStop(0, '#7a5a24'); grd.addColorStop(0.5, '#f4d98c'); grd.addColorStop(1, '#7a5a24');
  g.fillStyle = grd; g.beginPath(); g.roundRect(-s(0.022), -s(0.04), s(0.044), s(0.07), s(0.02)); g.fill();
  g.fillStyle = '#16100b'; for (let y = -s(0.032); y < s(0.024); y += s(0.0065)) g.fillRect(-s(0.016), y, s(0.032), s(0.0028));
  g.fillStyle = grd; g.fillRect(-s(0.003), s(0.03), s(0.006), s(0.02)); g.fillRect(-s(0.02), s(0.048), s(0.04), s(0.005));
  g.restore();
  // deco stepped borders along the walls
  g.strokeStyle = 'rgba(216,178,90,0.75)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(tx(-0.226), ty(0.12)); g.lineTo(tx(-0.226), ty(T.arc.cy)); g.arc(tx(T.arc.cx), ty(T.arc.cy), s(T.arc.r - 0.009), Math.PI, Math.PI * 1.32); g.stroke();
  g.beginPath(); g.moveTo(tx(0.226), ty(0.12)); g.lineTo(tx(0.226), ty(0.41)); g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(216,178,90,0.45)';
  g.beginPath(); g.moveTo(tx(-0.221), ty(0.12)); g.lineTo(tx(-0.221), ty(0.40)); g.stroke();
  // inlane / outlane chevrons
  const chevron = (x: number, y: number, ang: number, col: string, sc = 1) => { g.save(); g.translate(tx(x), ty(y)); g.rotate(ang); g.scale(sc, sc); g.fillStyle = col; g.beginPath(); g.moveTo(0, -s(0.011)); g.lineTo(s(0.009), s(0.005)); g.lineTo(0, 0); g.lineTo(-s(0.009), s(0.005)); g.closePath(); g.fill(); g.restore(); };
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { chevron(sd * 0.172, 0.30 - k * 0.022, Math.PI, 'rgba(241,230,200,0.55)'); chevron(sd * 0.213, 0.30 - k * 0.022, Math.PI, 'rgba(184,50,31,0.7)'); }
  // labels: each target's prop name in deco type, set in from its face
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const t of T.targets) {
    const p = props.find(q => q.id === t.id); if (!p) continue;
    const lx = t.x + t.nx * 0.085, ly = t.y + t.ny * 0.085;
    g.save(); g.translate(tx(lx), ty(ly)); g.font = `${Math.round(s(0.0115))}px "Poiret One"`; g.fillStyle = 'rgba(241,230,200,0.85)'; g.fillText(p.label, 0, 0); g.restore();
  }
  // bumper halos
  for (const cc of T.circles) if (cc.kind === 'bumper') { const rg = g.createRadialGradient(tx(cc.x), ty(cc.y), s(cc.r * 0.8), tx(cc.x), ty(cc.y), s(cc.r * 2.0)); rg.addColorStop(0, 'rgba(216,178,90,0.5)'); rg.addColorStop(1, 'rgba(216,178,90,0)'); g.fillStyle = rg; g.beginPath(); g.arc(tx(cc.x), ty(cc.y), s(cc.r * 2.0), 0, Math.PI * 2); g.fill(); }
  // orbit and gallop lane lettering
  g.save(); g.translate(tx(-0.214), ty(0.70)); g.rotate(-Math.PI / 2); g.font = `${Math.round(s(0.011))}px Limelight`; g.fillStyle = 'rgba(216,178,90,0.9)'; g.fillText('SPONSOR ORBIT', 0, 0); g.restore();
  g.save(); g.translate(tx(0.214), ty(0.66)); g.rotate(-Math.PI / 2); g.font = `${Math.round(s(0.011))}px Limelight`; g.fillStyle = 'rgba(216,178,90,0.9)'; g.fillText('GALLOP LANE', 0, 0); g.restore();
  // shooter lane: planked wood
  g.fillStyle = '#2a1a10'; g.fillRect(tx(0.235), 0, s(0.037), H);
  for (let y = 0; y < H; y += s(0.06)) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(tx(0.235), y, s(0.037), 2); }
  g.font = `${Math.round(s(0.012))}px Limelight`; g.fillStyle = 'rgba(216,178,90,0.8)'; g.save(); g.translate(tx(0.2535), ty(0.38)); g.rotate(-Math.PI / 2); g.fillText('SHOOT  FOR  AIR', 0, 0); g.restore();
  // baked warm pools from the studio lamp and a darker rim
  for (const [lx, ly, lr, a] of [[0, 0.72, 0.42, 0.20], [0, 0.30, 0.3, 0.12]] as const) { const lg = g.createRadialGradient(tx(lx), ty(ly), 0, tx(lx), ty(ly), s(lr)); lg.addColorStop(0, 'rgba(255,196,120,' + a + ')'); lg.addColorStop(1, 'rgba(255,196,120,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = lg; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  const vg = g.createLinearGradient(0, 0, W, 0); vg.addColorStop(0, 'rgba(0,0,0,0.5)'); vg.addColorStop(0.1, 'rgba(0,0,0,0)'); vg.addColorStop(0.9, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.restore();
  // lacquer grain and fine wear
  const id = g.getImageData(0, 0, W, H), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
  return c;
}

/** the apron plate in front of the flippers */
export function paintApron(w = 1024, h = 300): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#efe3c3'); bg.addColorStop(1, '#cbb88d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = RED; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = RED; g.font = '84px Limelight'; g.fillText("BUMPER '36", w / 2, h * 0.42);
  g.fillStyle = '#3b2d1d'; g.font = '26px "Poiret One"'; g.fillText('LIVE  ·  WESTERN  RADIO  THEATRE  ·  1936', w / 2, h * 0.72);
  g.font = '20px "Courier Prime"'; g.fillStyle = '#4a3a26';
  g.textAlign = 'left'; g.fillText('SHOOT THE LIT SOUND', 44, h * 0.84);
  g.textAlign = 'right'; g.fillText('THE WRONG ONE COMES TRUE', w - 44, h * 0.84);
  return c;
}

export function paintWalnut(w = 512, h = 1024, seed = 5): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(seed);
  const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#3a2112'); bg.addColorStop(0.5, '#4a2c17'); bg.addColorStop(1, '#341d0f'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.strokeStyle = `rgba(${15 + r() * 50 | 0},${8 + r() * 22 | 0},4,${0.12 + r() * 0.3})`; g.lineWidth = 0.6 + r() * 2.5; g.beginPath(); let x = r() * w; g.moveTo(x, 0); for (let y = 0; y < h; y += 32) { x += Math.sin(y * 0.012 + i) * 3 + (r() - 0.5) * 2; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; const rg = g.createRadialGradient(x, y, 1, x, y, 18 + r() * 20); rg.addColorStop(0, 'rgba(20,10,4,0.5)'); rg.addColorStop(1, 'rgba(20,10,4,0)'); g.fillStyle = rg; g.fillRect(x - 40, y - 40, 80, 80); }
  return c;
}

/** small label cards for stand-up targets and bumper caps */
export function paintLabel(text: string, w = 256, h = 96, bg = CREAM, fg = '#7d2c1c'): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 44; g.font = fs + 'px Limelight'; while (g.measureText(text).width > w - 26 && fs > 18) { fs -= 2; g.font = fs + 'px Limelight'; } g.fillText(text, w / 2, h / 2 + 2);
  return c;
}
export function paintBumperCap(text: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  const rg = g.createRadialGradient(128, 110, 10, 128, 128, 128); rg.addColorStop(0, '#fff3d6'); rg.addColorStop(0.7, '#f0c878'); rg.addColorStop(1, '#b87a2a'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#7d2c1c'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.strokeStyle = 'rgba(125,44,28,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke(); }
  g.fillStyle = '#7d2c1c'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 52; g.font = fs + 'px Limelight'; while (g.measureText(text).width > 150 && fs > 20) { fs -= 2; g.font = fs + 'px Limelight'; } g.fillText(text, 128, 132);
  return c;
}

/** the insert atlas: 8x8 cells of 128 px; each cell a lamp shape with its legend */
export interface InsertSpec { key: string; shape: 'arrow' | 'round' | 'oval' | 'star' | 'letter'; text: string; color: string }
export function paintInsertAtlas(specs: InsertSpec[]): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!;
  specs.forEach((sp, i) => {
    const cx = (i % 8) * 128 + 64, cy = Math.floor(i / 8) * 128 + 64;
    g.save(); g.translate(cx, cy);
    const grd = g.createRadialGradient(0, -8, 4, 0, 0, 62); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, sp.color); grd.addColorStop(1, shade(sp.color, 0.45));
    g.fillStyle = grd; g.strokeStyle = 'rgba(20,10,5,0.9)'; g.lineWidth = 5;
    g.beginPath();
    if (sp.shape === 'arrow') { g.moveTo(0, -60); g.lineTo(40, -6); g.lineTo(16, -6); g.lineTo(16, 58); g.lineTo(-16, 58); g.lineTo(-16, -6); g.lineTo(-40, -6); g.closePath(); }
    else if (sp.shape === 'round' || sp.shape === 'letter') g.arc(0, 0, 54, 0, Math.PI * 2);
    else if (sp.shape === 'oval') g.ellipse(0, 0, 60, 36, 0, 0, Math.PI * 2);
    else { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5; const r = k % 2 ? 26 : 60; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
    g.fill(); g.stroke();
    if (sp.text) { g.fillStyle = 'rgba(30,14,6,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = sp.shape === 'letter' ? 64 : 30; g.font = fs + 'px Limelight'; const maxw = sp.shape === 'arrow' ? 30 : 96; while (g.measureText(sp.text).width > maxw && fs > 12) { fs -= 1; g.font = fs + 'px Limelight'; } if (sp.shape === 'arrow') { g.save(); g.translate(0, 26); g.rotate(-Math.PI / 2); g.fillText(sp.text, 0, 0); g.restore(); } else g.fillText(sp.text, 0, 3); }
    g.restore();
  });
  return c;
}
function shade(hex: string, k: number) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) * k | 0, gg = ((n >> 8) & 255) * k | 0, b = (n & 255) * k | 0; return `rgb(${r},${gg},${b})`; }

/** tin lithograph sheets for the wind-up toys */
export function paintTin(kind: 'cow' | 'horse' | 'truck'): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; const r = rng(kind.length * 7);
  if (kind === 'cow') {
    g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#1b1612'; g.beginPath(); const x = r() * 512, y = r() * 256; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const rr = 24 + r() * 26; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } g.closePath(); g.fill(); }
    g.fillStyle = '#c8432b'; g.fillRect(0, 118, 512, 20); g.fillStyle = GOLD; g.fillRect(0, 122, 512, 4);
  } else if (kind === 'horse') {
    const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#8a4b22'); bg.addColorStop(1, '#5b2e14'); g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(40,18,6,0.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(r() * 512, r() * 256); g.lineTo(r() * 512, r() * 256); g.stroke(); }
    g.fillStyle = '#1e4f8a'; g.fillRect(170, 0, 170, 256); g.fillStyle = GOLD; g.fillRect(170, 0, 6, 256); g.fillRect(334, 0, 6, 256);
    g.fillStyle = '#c8432b'; for (let x = 182; x < 330; x += 22) { g.beginPath(); g.arc(x + 8, 128, 6, 0, Math.PI * 2); g.fill(); }
  } else {
    g.fillStyle = '#b3261e'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = GOLD; g.fillRect(0, 40, 512, 8); g.fillRect(0, 208, 512, 8);
    g.font = '54px Limelight'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FIRE  DEPT', 256, 128);
    g.fillStyle = '#f1e6c8'; g.font = '22px "Poiret One"'; g.fillText('No. 36', 256, 176);
  }
  // tin seams and printed rivets
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(3, 3, 506, 250);
  g.fillStyle = 'rgba(255,255,255,0.4)'; for (let x = 12; x < 512; x += 40) { g.beginPath(); g.arc(x, 10, 2.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x, 246, 2.5, 0, Math.PI * 2); g.fill(); }
  return c;
}

/** rain streaks for the glass */
export function paintRain(w = 512, h = 1024): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(11);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 90; const lg = g.createLinearGradient(x, y, x, y + l); lg.addColorStop(0, 'rgba(220,235,255,0)'); lg.addColorStop(1, 'rgba(220,235,255,0.55)'); g.strokeStyle = lg; g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + l); g.stroke(); g.fillStyle = 'rgba(230,240,255,0.6)'; g.beginPath(); g.arc(x, y + l, 1.6 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(230,240,255,' + (0.2 + r() * 0.4) + ')'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, Math.PI * 2); g.fill(); }
  return c;
}
