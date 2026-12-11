// Hand-designed art drawn into canvases: the lacquered art-deco / western playfield, walnut, tin lithography.
import type { Table } from '../sim/table.ts';
import type { PropInfo } from '../game/props.ts';

export const ART = { X0: -0.248, X1: 0.285, Y0: -0.075, Y1: 1.066 };
export const GOLD = '#d8b25a', CREAM = '#f1e6c8', RED = '#b8321f', JADE = '#2f7a66', INK = '#120d0a', TERRA = '#b4552e';

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** a plaque name in table units (text anchor, alignment, font size), for the screen-space label layer */
export interface PlaqueLabel { id: string; label: string; x: number; y: number; align: 'left' | 'right' | 'center'; size: number; toy: boolean; hits?: number }
/** a plaque's pictogram disc (table metres): the view draws it crisp in screen space over the painted one */
export interface PlaqueIcon { id: string; prop: string; x: number; y: number; r: number; toy: boolean }
/** noText: leave the plaque names off the texture (the view draws them crisp in screen space); the layout is in .plaques */
export function paintPlayfield(T: Table, props: PropInfo[], H = 2048, noText = false, arch = 'THE LOST MINE'): HTMLCanvasElement & { plaques: PlaqueLabel[]; icons: PlaqueIcon[] } {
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
  g.fillStyle = GOLD; g.font = `${Math.round(s(0.019))}px Limelight`; g.textAlign = 'center'; g.fillText(arch, mx, ty(1.012));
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
  // plaques: each target's pictogram on a cream disc and its name in deco type, set in from its face, so the called
  // target is easy to find (the same pictogram is on the backglass cue card)
  g.textBaseline = 'middle';
  type Pl = { bx0: number; bx1: number; by0: number; by1: number; txX: number; txY: number; align: CanvasTextAlign; cx: number; cy: number };
  const PR = 0.0165; const placed: Pl[] = []; const plaques: PlaqueLabel[] = []; const icons: PlaqueIcon[] = []; const placeHits: number[] = [];
  let FS = 0.0128;
  const layout = (t: typeof T.targets[number], label: string, dr: number, lat = 0): Pl => {
    const side = Math.abs(t.nx) > 0.9; const cx = t.x + t.nx * dr - t.ny * lat, cy = t.y + t.ny * dr + t.nx * lat; const tw = g.measureText(label).width;
    if (side) { const dir = t.nx > 0 ? 1 : -1; const txX = tx(cx) + dir * s(PR + 0.006), e0 = tx(cx) - dir * s(PR + 0.004), e1 = txX + dir * (tw + s(0.006)); return { cx, cy, txX, txY: ty(cy), align: dir > 0 ? 'left' : 'right', bx0: Math.min(e0, e1), bx1: Math.max(e0, e1), by0: ty(cy) - s(PR + 0.004), by1: ty(cy) + s(PR + 0.004) }; }
    const txX = tx(cx), txY = ty(cy) + s(PR + 0.011 - (0.0128 - FS) / 2);
    return { cx, cy, txX, txY, align: 'center', bx0: Math.min(tx(cx) - s(PR + 0.004), txX - tw / 2 - s(0.005)), bx1: Math.max(tx(cx) + s(PR + 0.004), txX + tw / 2 + s(0.005)), by0: ty(cy) - s(PR + 0.004), by1: txY + s(0.009) };
  };
  const hit = (a: Pl, b: Pl) => { const m = s(0.003); return a.bx0 < b.bx1 + m && b.bx0 < a.bx1 + m && a.by0 < b.by1 + m && b.by0 < a.by1 + m; };
  const ovl = (a: Pl, b: Pl) => { const m = s(0.003); return Math.max(0, Math.min(a.bx1, b.bx1 + m) - Math.max(a.bx0, b.bx0 - m)) * Math.max(0, Math.min(a.by1, b.by1 + m) - Math.max(a.by0, b.by0 - m)); };
  // the props standing on the playfield (stand-up targets, bumpers), with the height the play camera sees above them:
  // a plaque (and its screen-space name) never sits under one
  const props3d: (Pl & { id: string })[] = [];
  // (a target's card, its back block and the gold V rubber some wear: half its width plus 12 mm across, 40 mm of projected height)
  for (const q of T.targets) { const hx = Math.abs(q.ny) * (q.w / 2 + 0.012) + Math.abs(q.nx) * 0.006 + 0.003, hy = Math.abs(q.nx) * (q.w / 2 + 0.008) + Math.abs(q.ny) * 0.006 + 0.003; props3d.push({ id: q.id, bx0: tx(q.x - hx), bx1: tx(q.x + hx), by0: ty(q.y + hy + 0.04), by1: ty(q.y - hy), txX: 0, txY: 0, align: 'center', cx: q.x, cy: q.y }); }
  props3d.push({ id: 'cow', bx0: tx(-0.08), bx1: tx(0.055), by0: ty(0.665), by1: ty(0.585), txX: 0, txY: 0, align: 'center', cx: 0, cy: 0.62 });   // the tin cow's lane (game.ts COW_LANE_*)
  for (const q of T.circles) if (q.kind === 'bumper') props3d.push({ id: q.id, bx0: tx(q.x - q.r * 1.2), bx1: tx(q.x + q.r * 1.2), by0: ty(q.y + q.r * 1.2 + 0.035), by1: ty(q.y - q.r * 1.2), txX: 0, txY: 0, align: 'center', cx: q.x, cy: q.y });
  // wall banks first (fixed, close to their faces), then the free-standing targets slide along their normal until clear
  const order = [...T.targets].sort((a, b) => (Math.abs(b.nx) > 0.9 ? 1 : 0) - (Math.abs(a.nx) > 0.9 ? 1 : 0));
  for (const t of order) {
    const p = props.find(q => q.id === t.id); if (!p) continue;
    const side = Math.abs(t.nx) > 0.9; let L: Pl | null = null; let best: Pl | null = null, bestN = 1e9, bestFS = 0.0128;
    // a crowded spot first tries a smaller name before it lets a plaque touch another; a prop standing on a plaque is worst of all
    const cands: [number, number][] = side ? [[0.052, 0], [0.06, 0], [0.07, 0]] : [0.07, 0.08, 0.09, 0.06, 0.1, 0.11, 0.05, 0.12].flatMap(dr => [0, -0.015, 0.015, -0.03, 0.03, -0.045, 0.045].map(l => [dr, l] as [number, number]));
    for (const fs of [0.0128, 0.0116, 0.0106]) { FS = fs; g.font = Math.round(s(fs)) + 'px Limelight';
      for (const [dr, lat] of cands) { const c = layout(t, p.label, dr, lat); let n = 0; for (const q of placed) n += ovl(c, q); for (const q of props3d) if (q.id !== t.id) n += 4 * ovl(c, q); if (n === 0) { L = c; break; } if (n < bestN * 0.8) { bestN = n; best = c; bestFS = fs; } }
      if (L) break; }
    // still no room (a free-standing target hemmed in by a bank and another target): the plaque keeps its pictogram and drops
    // the name (the target's own card and the backglass cue carry it) rather than sit under a prop or on another plaque
    let bare = false;
    if (!L && !side) for (const [dr, lat] of cands) { const c = layout(t, '', dr, lat); const ic: Pl = { ...c, by1: c.by0 + s(2 * PR + 0.008) }; if (!placed.some(q => hit(ic, q)) && !props3d.some(q => q.id !== t.id && hit(ic, q))) { L = ic; bare = true; break; } }
    if (!L) { L = best!; FS = bestFS; g.font = Math.round(s(FS)) + 'px Limelight'; } placed.push(L); placeHits.push(L === best ? Math.round(bestN / (s(0.01) * s(0.01)) * 100) / 100 : 0);
    const { bx0, bx1, by0, by1, txX, txY, align, cx, cy } = L;
    // (with the names in screen space the view draws the plate there too, crisp at any pixel ratio: u7 'soft plates')
    if (!noText) { g.fillStyle = 'rgba(8,5,3,0.78)'; g.strokeStyle = 'rgba(216,178,90,0.8)'; g.lineWidth = s(0.0016); g.beginPath(); g.roundRect(bx0, by0, bx1 - bx0, by1 - by0, s(0.008)); g.fill(); g.stroke(); }
    const dg = g.createRadialGradient(tx(cx) - s(PR * 0.3), ty(cy) - s(PR * 0.3), 0, tx(cx), ty(cy), s(PR)); dg.addColorStop(0, '#fff8e6'); dg.addColorStop(1, p.toy ? '#e8b4a0' : '#e6d3a6');
    g.fillStyle = dg; g.beginPath(); g.arc(tx(cx), ty(cy), s(PR), 0, Math.PI * 2); g.fill(); g.strokeStyle = p.toy ? '#b8321f' : '#8a6a2a'; g.lineWidth = s(0.002); g.stroke();
    drawIcon(g, p.prop, tx(cx), ty(cy), s(PR * 1.45), p.toy ? '#a3241a' : '#3a1d0e');
    icons.push({ id: t.id, prop: p.prop, x: cx, y: cy, r: PR, toy: !!p.toy });
    if (bare) continue;
    if (!noText) { g.textAlign = align; g.fillStyle = p.toy ? '#ff9a7a' : '#f6e7c4'; g.fillText(p.label, txX, txY + s(0.0008)); }
    plaques.push({ id: t.id, label: p.label, x: txX / PX + X0, y: Y1 - txY / PX, align: align as PlaqueLabel['align'], size: Math.round(s(FS)) / PX, toy: !!p.toy, hits: placeHits[placeHits.length - 1] });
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
  return Object.assign(c, { plaques, icons });
}

/** the apron plate in front of the flippers */
export function paintApron(w = 1024, h = 300): HTMLCanvasElement {
  // a pressed-steel apron in cream enamel: bevelled rim, screws, a gold sunburst behind the title, and the two typed cards
  // every real apron carries (how to play, tonight's broadcast)
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(36);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f3e8cb'); bg.addColorStop(0.55, '#e4d3aa'); bg.addColorStop(1, '#bfa978'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // the lamp's soft hot spot on the enamel
  const hs = g.createRadialGradient(w * 0.5, h * 0.25, 0, w * 0.5, h * 0.25, w * 0.45); hs.addColorStop(0, 'rgba(255,248,226,0.55)'); hs.addColorStop(1, 'rgba(255,248,226,0)'); g.fillStyle = hs; g.fillRect(0, 0, w, h);
  // sunburst behind the title
  g.save(); g.translate(w / 2, h * 0.47); for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); g.fillStyle = i % 2 ? 'rgba(216,178,90,0.30)' : 'rgba(216,178,90,0.10)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-h * 0.07, -h * 0.75); g.lineTo(h * 0.07, -h * 0.75); g.closePath(); g.fill(); } g.restore();
  // pressed rim: dark outer line, light bevel on top, shade on the bottom
  g.lineWidth = 10; g.strokeStyle = '#6d5a3a'; g.strokeRect(5, 5, w - 10, h - 10);
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,250,235,0.9)'; g.beginPath(); g.moveTo(12, h - 12); g.lineTo(12, 12); g.lineTo(w - 12, 12); g.stroke();
  g.strokeStyle = 'rgba(60,40,20,0.5)'; g.beginPath(); g.moveTo(w - 12, 12); g.lineTo(w - 12, h - 12); g.lineTo(12, h - 12); g.stroke();
  g.strokeStyle = RED; g.lineWidth = 4; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 1.5; g.strokeRect(31, 31, w - 62, h - 62);
  // the two cards: typed on cream stock, slightly shadowed, held by brass corners
  const card = (x: number, title: string, lines: string[]) => {
    const cw = w * 0.2, ch = h * 0.58, y = h * 0.21;
    g.save(); g.shadowColor = 'rgba(40,25,10,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = '#fbf5e4'; g.fillRect(x, y, cw, ch); g.restore();
    g.strokeStyle = 'rgba(120,90,50,0.6)'; g.lineWidth = 1; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
    g.fillStyle = RED; g.font = '19px Limelight'; g.textAlign = 'center'; g.fillText(title, x + cw / 2, y + 24);
    g.fillStyle = '#2b2118'; g.font = '13px "Courier Prime"'; lines.forEach((l, i) => g.fillText(l, x + cw / 2, y + 50 + i * 19));
    for (const [px, py] of [[x, y], [x + cw, y], [x, y + ch], [x + cw, y + ch]]) { g.fillStyle = '#b08a3c'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (px > x ? -14 : 14), py); g.lineTo(px, py + (py > y ? -14 : 14)); g.closePath(); g.fill(); }
  };
  card(w * 0.055, 'HOW TO PLAY', ['SHOOT THE LIT SOUND', 'WRONG ONE COMES TRUE', '3 CLEAN CUES', 'LIGHT MULTIBALL', '5 BALLS A SHOW']);
  card(w * 0.745, 'TONIGHT', ['LIVE FROM STUDIO B', 'WESTERN RADIO', 'THEATRE', 'SATURDAY 1936', 'STAY TUNED']);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the title: gold keyline, red face, dark drop
  let tfs = 86; g.font = tfs + 'px Limelight'; while (tfs > 50 && g.measureText("BUMPER '36").width > w * 0.45) { tfs -= 2; g.font = tfs + 'px Limelight'; } g.lineJoin = 'round';
  g.fillStyle = 'rgba(60,20,10,0.45)'; g.fillText("BUMPER '36", w / 2 + 3, h * 0.43 + 4);
  g.strokeStyle = GOLD; g.lineWidth = 7; g.strokeText("BUMPER '36", w / 2, h * 0.43);
  const tg = g.createLinearGradient(0, h * 0.3, 0, h * 0.56); tg.addColorStop(0, '#d8442a'); tg.addColorStop(1, '#9a2414'); g.fillStyle = tg; g.fillText("BUMPER '36", w / 2, h * 0.43);
  g.fillStyle = '#3b2d1d'; g.font = '24px "Poiret One"'; g.fillText('LIVE  \u00b7  WESTERN  RADIO  THEATRE  \u00b7  1936', w / 2, h * 0.7);
  g.strokeStyle = 'rgba(184,50,31,0.7)'; g.lineWidth = 2; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 + sd * 70, h * 0.8); g.lineTo(w / 2 + sd * 190, h * 0.8); g.stroke(); g.fillStyle = RED; g.beginPath(); g.arc(w / 2 + sd * 200, h * 0.8, 4, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = GOLD; g.font = '22px Limelight'; g.fillText('\u2605', w / 2, h * 0.8);
  // screws, wear and enamel grain
  for (const [sx, sy] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18], [w * 0.5, h - 16]]) { const sg = g.createRadialGradient(sx - 2, sy - 2, 0, sx, sy, 7); sg.addColorStop(0, '#fffaf0'); sg.addColorStop(0.6, '#a49a88'); sg.addColorStop(1, '#4a4236'); g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(40,30,20,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx - 5, sy - 2); g.lineTo(sx + 5, sy + 2); g.stroke(); }
  for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(90,70,40,' + (0.05 + r() * 0.1) + ')'; g.lineWidth = 0.6 + r(); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 6); g.stroke(); }
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
  return c;
}

/** the flipper's top: cream plastic with a shaded rim, a gold pinstripe set in from the edge and a red deco stripe
 *  (texture space: x -0.0125..0.0875 m along the bat, y -0.015..0.015 m across it; see TableView, flipper UVs) */
export function paintFlipperTop(len: number, r0: number, r1: number, w = 512, h = 154): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const X = (x: number) => (x + 0.0125) / 0.1 * w, Y = (y: number) => (0.015 - y) / 0.03 * h, S = w / 0.1;
  const bat = (k: number) => { g.beginPath(); g.arc(X(0), Y(0), (r0 - k) * S, Math.PI / 2, Math.PI * 1.5, false); g.lineTo(X(len), Y(0) - (r1 - k) * S); g.arc(X(len), Y(0), (r1 - k) * S, -Math.PI / 2, Math.PI / 2, false); g.closePath(); };
  g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h);
  const lg = g.createLinearGradient(0, Y(r0), 0, Y(-r0)); lg.addColorStop(0, '#fbf4e2'); lg.addColorStop(0.45, '#f1e6c8'); lg.addColorStop(1, '#cdbb92'); bat(0); g.fillStyle = lg; g.fill();
  g.strokeStyle = 'rgba(120,95,55,0.55)'; g.lineWidth = S * 0.0016; bat(0.0012); g.stroke();
  g.strokeStyle = GOLD; g.lineWidth = S * 0.0009; bat(0.0032); g.stroke();
  // a red deco stripe tapering toward the tip, and three gold chevrons pointing out along the bat
  g.fillStyle = RED; g.beginPath(); g.moveTo(X(0.012), Y(0.0042)); g.lineTo(X(len - 0.01), Y(0.0016)); g.lineTo(X(len - 0.01), Y(-0.0016)); g.lineTo(X(0.012), Y(-0.0042)); g.closePath(); g.fill();
  g.fillStyle = GOLD; for (let k = 0; k < 3; k++) { const x = 0.03 + k * 0.012; g.beginPath(); g.moveTo(X(x), Y(0.0028)); g.lineTo(X(x + 0.005), Y(0)); g.lineTo(X(x), Y(-0.0028)); g.lineTo(X(x + 0.002), Y(0)); g.closePath(); g.fill(); }
  return c;
}

export function paintWalnut(w = 512, h = 1024, seed = 5): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(seed);
  const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#3a2112'); bg.addColorStop(0.5, '#4a2c17'); bg.addColorStop(1, '#341d0f'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.strokeStyle = `rgba(${15 + r() * 50 | 0},${8 + r() * 22 | 0},4,${0.12 + r() * 0.3})`; g.lineWidth = 0.6 + r() * 2.5; g.beginPath(); let x = r() * w; g.moveTo(x, 0); for (let y = 0; y < h; y += 32) { x += Math.sin(y * 0.012 + i) * 3 + (r() - 0.5) * 2; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; const rg = g.createRadialGradient(x, y, 1, x, y, 18 + r() * 20); rg.addColorStop(0, 'rgba(20,10,4,0.5)'); rg.addColorStop(1, 'rgba(20,10,4,0)'); g.fillStyle = rg; g.fillRect(x - 40, y - 40, 80, 80); }
  // figure: soft light and dark flames across the grain, the way book-matched walnut catches light as it turns
  for (let y = 0; y < h; y += 6) { const f = Math.sin(y * 0.045) * 0.5 + Math.sin(y * 0.013 + 1.7) * 0.5; g.fillStyle = f > 0 ? 'rgba(150,92,46,' + (f * 0.14).toFixed(3) + ')' : 'rgba(12,6,2,' + (-f * 0.16).toFixed(3) + ')'; g.fillRect(0, y, w, 6); }
  // lacquer: a long soft highlight down each board, where the room lamps reflect in the finish
  const lq = g.createLinearGradient(0, 0, w, 0); lq.addColorStop(0, 'rgba(255,214,170,0)'); lq.addColorStop(0.22, 'rgba(255,214,170,0.05)'); lq.addColorStop(0.32, 'rgba(255,224,190,0.2)'); lq.addColorStop(0.4, 'rgba(255,214,170,0.05)'); lq.addColorStop(0.6, 'rgba(255,214,170,0)'); lq.addColorStop(1, 'rgba(255,214,170,0.03)');
  g.fillStyle = lq; g.fillRect(0, 0, w, h);
  return c;
}

/** small label cards for stand-up targets and bumper caps */
export function paintLabel(text: string, w = 256, h = 96, bg = CREAM, fg = '#7d2c1c', prop = ''): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(5, 5, w - 10, h - 10);
  if (prop) { drawIcon(g, prop, w / 2, h / 2, h * 0.78, fg); return c; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 44; g.font = fs + 'px Limelight'; while (g.measureText(text).width > w - 26 && fs > 18) { fs -= 2; g.font = fs + 'px Limelight'; } g.fillText(text, w / 2, h / 2 + 2);
  return c;
}
export function paintBumperCap(text: string, prop = ''): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  const rg = g.createRadialGradient(128, 110, 10, 128, 128, 128); rg.addColorStop(0, '#fff3d6'); rg.addColorStop(0.7, '#f0c878'); rg.addColorStop(1, '#b87a2a'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#7d2c1c'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.strokeStyle = 'rgba(125,44,28,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke(); }
  g.fillStyle = '#7d2c1c'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 46; g.font = fs + 'px Limelight'; while (g.measureText(text).width > 150 && fs > 20) { fs -= 2; g.font = fs + 'px Limelight'; }
  if (prop) { drawIcon(g, prop, 128, 96, 86, '#7d2c1c'); g.fillText(text, 128, 172); } else g.fillText(text, 128, 132);
  return c;
}

/** the insert atlas: 8x8 cells of 128 px; each cell a lamp shape with its legend */
export interface InsertSpec { key: string; shape: 'arrow' | 'round' | 'oval' | 'star' | 'letter' | 'footL' | 'footR'; text: string; color: string }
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
    else if (sp.shape === 'footL' || sp.shape === 'footR') { const m = sp.shape === 'footL' ? -1 : 1; g.ellipse(m * 4, -2, 42, 26, 0, 0, Math.PI * 2); g.moveTo(m * -2 + 30, 36); g.ellipse(m * -2, 36, 30, 24, 0, 0, Math.PI * 2); for (const [tx, ty, tr] of [[-24, -44, 12], [-3, -50, 10], [15, -46, 8.5], [29, -39, 7.5], [40, -28, 6.5]]) { g.moveTo(m * tx + tr, ty); g.arc(m * tx, ty, tr, 0, Math.PI * 2); } }
    else { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5; const r = k % 2 ? 26 : 60; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
    g.fill(); g.stroke();
    // the lamp under moulded glass (u7 F): a shadow inside the rim and a bright sliver where the room light catches the dome, clipped to the shape
    g.save(); g.clip(); g.filter = 'blur(5px)'; g.lineWidth = 16; g.strokeStyle = 'rgba(25,10,0,0.42)'; g.stroke();
    g.filter = 'blur(3px)'; g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(-16, -30, 24, 8, -0.55, 0, Math.PI * 2); g.fill(); g.restore();
    if (sp.text) { g.fillStyle = 'rgba(30,14,6,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = sp.shape === 'letter' ? 64 : 30; g.font = fs + 'px Limelight'; const maxw = sp.shape === 'arrow' ? 30 : 96; while (g.measureText(sp.text).width > maxw && fs > 12) { fs -= 1; g.font = fs + 'px Limelight'; } if (sp.shape === 'arrow') { g.save(); g.translate(0, 26); g.rotate(-Math.PI / 2); g.fillText(sp.text, 0, 0); g.restore(); } else g.fillText(sp.text, 0, 3); }
    g.restore();
  });
  return c;
}
function shade(hex: string, k: number) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) * k | 0, gg = ((n >> 8) & 255) * k | 0, b = (n & 255) * k | 0; return `rgb(${r},${gg},${b})`; }

/** tin lithograph sheets for the wind-up toys */
export function paintTin(kind: 'cow' | 'horse' | 'truck' | 'cowhead' | 'horsehead'): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!; const r = rng(kind.length * 7 + 3);
  const W = 256, H = 128;
  if (kind === 'cow' || kind === 'cowhead') {
    g.fillStyle = '#f6efe0'; g.fillRect(0, 0, W, H);
    const blots = kind === 'cow' ? 5 : 2;
    for (let i = 0; i < blots; i++) { g.fillStyle = '#17120e'; g.beginPath(); const x = kind === 'cow' ? 20 + i * 52 + r() * 10 : 40 + i * 150, y = kind === 'cow' ? 20 + r() * 60 : 40; for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; const rr = 22 + r() * 16; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.75); } g.closePath(); g.fill(); }
  } else if (kind === 'horse' || kind === 'horsehead') {
    const bg = g.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, '#5e2e12'); bg.addColorStop(0.5, '#b0632c'); bg.addColorStop(1, '#5e2e12');   // the toys' bodies wrap u round the barrel: lighter on the back (u = 0.5) g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(40,18,6,0.25)'; g.lineWidth = 2; g.beginPath(); const x = r() * W; g.moveTo(x, 0); g.quadraticCurveTo(x + 20, H / 2, x - 10, H); g.stroke(); }
    if (kind === 'horse') { g.fillStyle = '#1e4f8a'; g.fillRect(0, 44, W, 40); g.fillStyle = GOLD; g.fillRect(0, 44, W, 4); g.fillRect(0, 80, W, 4); g.fillStyle = '#f1e6c8'; for (let x = 11; x < W; x += 22) { g.beginPath(); g.arc(x, 64, 4.5, 0, Math.PI * 2); g.fill(); } }   // the blanket: a band round the middle of the barrel
    else { g.fillStyle = '#f3ead6'; g.beginPath(); g.ellipse(W / 2, H * 0.64, 13, 36, 0, 0, Math.PI * 2); g.fill(); }   // the blaze down the face (top of the head, toward the nose)
  } else {
    g.fillStyle = '#c42a1f'; g.fillRect(0, 0, W, H);
    g.fillStyle = GOLD; g.fillRect(0, 16, W, 5); g.fillRect(0, 107, W, 5);
    g.font = '34px Limelight'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9a8'; g.fillText('FIRE  DEPT', W / 2, 58);
    g.fillStyle = '#f1e6c8'; g.font = '18px Limelight'; g.fillText('No. 36', W / 2, 88);
  }
  // tin seams and printed rivets
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(2, 2, W - 4, H - 4);
  g.fillStyle = 'rgba(255,255,255,0.45)'; for (let x = 8; x < W; x += 24) { g.beginPath(); g.arc(x, 6, 1.6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x, H - 6, 1.6, 0, Math.PI * 2); g.fill(); }
  return c;
}

/** rain streaks for the glass */
export function paintRain(w = 512, h = 1024): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(11);
  g.clearRect(0, 0, w, h);
  // short, thin, motion-blurred streaks: faded at both ends and no bead at the foot (a bead read as a pin head on the table)
  for (let i = 0; i < 210; i++) { const x = r() * w, y = r() * h, l = 22 + r() * 46, a = 0.4 + r() * 0.35; const lg = g.createLinearGradient(x, y, x, y + l); lg.addColorStop(0, 'rgba(220,235,255,0)'); lg.addColorStop(0.6, 'rgba(220,235,255,' + a.toFixed(2) + ')'); lg.addColorStop(1, 'rgba(220,235,255,0)'); g.strokeStyle = lg; g.lineWidth = 1.3 + r() * 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y + l); g.stroke(); }
  return c;
}

/** beaded drops sitting on the cabinet glass: each a small lens, bright on its upper rim, dark below (alpha carries coverage) */
export function paintDrops(w = 512, h = 1024): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(23);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) {
    const x = r() * w, y = r() * h, rad = 1.4 + Math.pow(r(), 2.4) * 5, sq = 0.8 + r() * 0.35;
    g.save(); g.translate(x, y); g.scale(1, sq);
    const body = g.createRadialGradient(0, rad * 0.25, rad * 0.1, 0, 0, rad);
    body.addColorStop(0, 'rgba(150,175,210,0.10)'); body.addColorStop(0.75, 'rgba(120,150,190,0.22)'); body.addColorStop(1, 'rgba(20,30,45,0.55)');
    g.fillStyle = body; g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(245,250,255,0.9)'; g.beginPath(); g.ellipse(-rad * 0.32, -rad * 0.38, rad * 0.32, rad * 0.2, -0.6, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  return c;
}


// ---------------- sound icons: one pictogram per prop, on the targets, the playfield plaques and the backglass cue ----------------
/** draws the prop's pictogram centred at (cx, cy) inside a box of size px */
export function drawIcon(g: CanvasRenderingContext2D, prop: string, cx: number, cy: number, size: number, col: string) {
  const u = size / 2; g.save(); g.translate(cx, cy); g.scale(u, u); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 0.13; g.lineCap = 'round'; g.lineJoin = 'round';
  const gear = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const rr = i % 2 ? r : r * 1.28; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, r * 0.42, 0, Math.PI * 2); g.fill(); g.restore(); };
  const door = (open: boolean) => { g.lineWidth = 0.12; g.strokeRect(-0.55, -0.85, 1.1, 1.7); if (open) { g.beginPath(); g.moveTo(-0.55, -0.85); g.lineTo(0.2, -0.65); g.lineTo(0.2, 0.95); g.lineTo(-0.55, 0.85); g.closePath(); g.fill(); } else { g.fillRect(-0.55, -0.85, 1.1, 1.7); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0.32, 0.05, 0.1, 0, Math.PI * 2); g.fill(); g.restore(); } };
  const bell = (x: number, y: number, s: number) => { g.beginPath(); g.moveTo(x - 0.62 * s, y + 0.5 * s); g.quadraticCurveTo(x - 0.5 * s, y - 0.75 * s, x, y - 0.75 * s); g.quadraticCurveTo(x + 0.5 * s, y - 0.75 * s, x + 0.62 * s, y + 0.5 * s); g.closePath(); g.fill(); g.beginPath(); g.arc(x, y + 0.62 * s, 0.16 * s, 0, Math.PI * 2); g.fill(); };
  const waves = (x: number, y: number, dir: number, n = 2) => { for (let k = 1; k <= n; k++) { g.beginPath(); g.arc(x, y, 0.22 + k * 0.2, dir - 0.6, dir + 0.6); g.stroke(); } };
  switch (prop) {
    case 'motor': gear(0, 0, 0.62); break;
    case 'motor_up': gear(-0.25, 0.15, 0.5); g.beginPath(); g.moveTo(0.62, -0.95); g.lineTo(0.95, -0.45); g.lineTo(0.75, -0.45); g.lineTo(0.75, 0.3); g.lineTo(0.5, 0.3); g.lineTo(0.5, -0.45); g.lineTo(0.3, -0.45); g.closePath(); g.fill(); break;
    case 'motor_stop': gear(-0.2, 0, 0.5); g.lineWidth = 0.2; g.beginPath(); g.moveTo(-0.95, 0.85); g.lineTo(0.75, -0.85); g.stroke(); break;
    case 'door_open': door(true); break;
    case 'door_slam': g.save(); g.translate(-0.2, 0); g.scale(0.8, 0.9); door(false); g.restore(); g.lineWidth = 0.12; for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0.45 + Math.cos(a) * 0.15, Math.sin(a) * 0.6); g.lineTo(0.45 + Math.cos(a) * 0.5, Math.sin(a) * 1.1); g.stroke(); } break;
    case 'knock': case 'phone':
      if (prop === 'phone') { g.fillRect(-0.12, -0.5, 0.24, 1.2); g.beginPath(); g.ellipse(0, 0.85, 0.55, 0.15, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, -0.62, 0.3, 0.22, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 0.1; g.beginPath(); g.moveTo(0.12, -0.2); g.quadraticCurveTo(0.7, -0.3, 0.6, 0.3); g.stroke(); g.fillRect(0.45, 0.3, 0.3, 0.12); break; }
      // a door knocker: ring hanging from a plate, with knock marks
      g.beginPath(); g.ellipse(-0.15, -0.55, 0.32, 0.22, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 0.16; g.beginPath(); g.arc(-0.15, 0.1, 0.48, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 0.11; for (const [x, y] of [[0.62, -0.25], [0.78, 0.15], [0.62, 0.55]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.25, y); g.stroke(); } break;
    case 'horn': g.beginPath(); g.ellipse(-0.62, 0.0, 0.3, 0.38, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-0.4, -0.08, 0.6, 0.16); g.beginPath(); g.moveTo(0.15, -0.12); g.lineTo(0.75, -0.55); g.lineTo(0.75, 0.55); g.lineTo(0.15, 0.12); g.closePath(); g.fill(); waves(0.6, 0, 0, 1); break;
    case 'siren': g.beginPath(); g.moveTo(-0.6, 0.55); g.lineTo(-0.45, -0.25); g.quadraticCurveTo(0, -0.75, 0.45, -0.25); g.lineTo(0.6, 0.55); g.closePath(); g.fill(); g.fillRect(-0.75, 0.55, 1.5, 0.22); waves(0, -0.1, -Math.PI / 2 - 0.9, 1); waves(0, -0.1, -Math.PI / 2 + 0.9, 1); break;
    case 'thunder': g.beginPath(); g.arc(-0.3, -0.45, 0.35, Math.PI, Math.PI * 1.9); g.arc(0.2, -0.5, 0.42, Math.PI * 1.2, 0); g.lineTo(0.62, -0.2); g.lineTo(-0.65, -0.2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0.1, -0.1); g.lineTo(-0.35, 0.45); g.lineTo(0.0, 0.45); g.lineTo(-0.25, 1.0); g.lineTo(0.45, 0.25); g.lineTo(0.08, 0.25); g.lineTo(0.35, -0.1); g.closePath(); g.fill(); break;
    case 'squeal': case 'gunshot':
      if (prop === 'gunshot') { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const r = i % 2 ? 0.45 : 0.95; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); break; }
      g.lineWidth = 0.18; g.beginPath(); g.arc(0.25, 0, 0.55, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0.25, 0, 0.16, 0, Math.PI * 2); g.fill(); g.lineWidth = 0.11; for (const y of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(-0.95, y + 0.25); g.lineTo(-0.45, y + 0.25); g.stroke(); } break;
    case 'cowbell': case 'bell': bell(0, -0.05, 1.2); if (prop === 'cowbell') { g.lineWidth = 0.12; g.beginPath(); g.arc(0, -0.92, 0.18, Math.PI, 0); g.stroke(); } break;
    case 'coconuts': g.lineWidth = 0.3; g.beginPath(); g.arc(0, -0.05, 0.62, Math.PI * 0.72, Math.PI * 2.28); g.stroke(); break;
    case 'bird': g.beginPath(); g.moveTo(-0.95, -0.3); g.quadraticCurveTo(-0.45, -0.75, 0, -0.05); g.quadraticCurveTo(0.45, -0.75, 0.95, -0.3); g.quadraticCurveTo(0.45, -0.35, 0, 0.35); g.quadraticCurveTo(-0.45, -0.35, -0.95, -0.3); g.fill(); break;
    case 'wind': g.lineWidth = 0.14; g.beginPath(); g.moveTo(-0.9, -0.35); g.lineTo(0.35, -0.35); g.arc(0.35, -0.6, 0.25, Math.PI / 2, -Math.PI * 0.9, true); g.stroke(); g.beginPath(); g.moveTo(-0.9, 0.05); g.lineTo(0.55, 0.05); g.stroke(); g.beginPath(); g.moveTo(-0.9, 0.45); g.lineTo(0.2, 0.45); g.arc(0.2, 0.7, 0.25, -Math.PI / 2, Math.PI * 0.9, false); g.stroke(); break;
    case 'cellophane': g.beginPath(); g.moveTo(0, -0.95); g.bezierCurveTo(0.7, -0.2, 0.75, 0.25, 0.5, 0.7); g.quadraticCurveTo(0, 1.05, -0.5, 0.7); g.bezierCurveTo(-0.75, 0.3, -0.5, -0.1, -0.2, -0.3); g.quadraticCurveTo(-0.1, 0.0, 0.05, 0.1); g.quadraticCurveTo(0.1, -0.4, 0, -0.95); g.fill(); break;
    case 'gears': gear(-0.32, -0.25, 0.42); gear(0.42, 0.38, 0.34); break;
    case 'punch': g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const r = i % 2 ? 0.5 : 0.98; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); break;
    default: g.beginPath(); g.arc(0, 0, 0.6, 0, Math.PI * 2); g.fill();
  }
  if (prop === 'coconuts') { // horseshoe with nail holes
    g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) { const a = Math.PI * 0.85 + i * Math.PI * 1.3 / 5; g.beginPath(); g.arc(Math.cos(a) * 0.62, -0.05 + Math.sin(a) * 0.62, 0.06, 0, Math.PI * 2); g.fill(); } g.restore();
  }
  g.restore();
}

/** a printed plaque on the playfield: a cream disc with the prop's pictogram, its name in deco type beside it */
export function plaqueSize() { return { w: 0.074, h: 0.03 }; }

/** the baked look for the unlit tiers: the playfield as the fixed camera sees it under the studio lamp (lacquer sheen
 *  painted in, since the view never moves) */
export function bakePlayfield(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0); const W = c.width, H = c.height;
  const { X0, X1, Y0, Y1 } = ART; const PX = H / (Y1 - Y0); const tx = (x: number) => (x - X0) * PX, ty = (y: number) => (Y1 - y) * PX;
  g.globalCompositeOperation = 'screen';
  // the lamp's reflection in the lacquer: a broad soft oval up the middle and a tighter hot core
  for (const [x, y, rx, ry, a] of [[0.02, 0.66, 0.26, 0.42, 0.10], [0.03, 0.74, 0.08, 0.16, 0.08]] as const) {
    g.save(); g.translate(tx(x), ty(y)); g.scale(rx / ry, 1); const rg = g.createRadialGradient(0, 0, 0, 0, 0, ry * PX); rg.addColorStop(0, 'rgba(255,232,196,' + a + ')'); rg.addColorStop(1, 'rgba(255,232,196,0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, ry * PX, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  // the far corners and the lane edges fall off into shadow
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0.18)'); vg.addColorStop(0.25, 'rgba(0,0,0,0)'); vg.addColorStop(0.85, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}

/** the glass: what it reflects of the studio from the player's seat (additive, black = clear) */
export function paintSheen(w = 256, h = 512): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  // a tall window of the control booth, reflected as a cool diagonal band
  g.save(); g.translate(w * 0.72, h * 0.28); g.rotate(-0.35); const bg = g.createLinearGradient(-w * 0.12, 0, w * 0.12, 0); bg.addColorStop(0, 'rgba(120,140,160,0)'); bg.addColorStop(0.5, 'rgba(120,140,160,0.13)'); bg.addColorStop(1, 'rgba(120,140,160,0)'); g.fillStyle = bg; g.fillRect(-w * 0.12, -h * 0.25, w * 0.24, h * 0.5); g.restore();
  g.save(); g.translate(w * 0.83, h * 0.2); g.rotate(-0.35); const b2 = g.createLinearGradient(-w * 0.03, 0, w * 0.03, 0); b2.addColorStop(0, 'rgba(160,180,200,0)'); b2.addColorStop(0.5, 'rgba(160,180,200,0.12)'); b2.addColorStop(1, 'rgba(160,180,200,0)'); g.fillStyle = b2; g.fillRect(-w * 0.03, -h * 0.2, w * 0.06, h * 0.4); g.restore();
  // a warm sconce reflection near the left rail
  const rg = g.createRadialGradient(w * 0.12, h * 0.16, 0, w * 0.12, h * 0.16, w * 0.22); rg.addColorStop(0, 'rgba(255,190,120,0.16)'); rg.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
  // dust and smudges
  const r = rng(77); for (let i = 0; i < 220; i++) { g.fillStyle = 'rgba(255,240,220,' + (0.03 + r() * 0.05) + ')'; g.fillRect(r() * w, r() * h, 1, 1); }
  return c;
}

/** matcaps for the unlit tiers: a sphere lit by the studio (warm lamp overhead, a sconce on the left, the jade playfield below) */
export function paintMatcap(kind: 'chrome' | 'brass' | 'steel' | 'tin' | 'dark' | 'lacquer' | 'plastic', S = 256): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; const id = g.createImageData(S, S); const d = id.data;
  const L1 = norm(-0.25, 0.85, 0.45), L2 = norm(-0.85, 0.25, 0.45), L3 = norm(0.7, 0.35, 0.6);
  const tint = kind === 'brass' ? [1.0, 0.76, 0.4] : kind === 'steel' ? [0.78, 0.78, 0.8] : kind === 'dark' ? [0.35, 0.33, 0.32] : [1, 1, 1];
  const sharp = kind === 'chrome' ? 1 : kind === 'brass' ? 0.6 : kind === 'tin' ? 0.35 : 0.3;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = (x + 0.5) / S * 2 - 1, ny = 1 - (y + 0.5) / S * 2; const q = nx * nx + ny * ny; const i = (y * S + x) * 4;
    if (q > 1) { d[i + 3] = 255; continue; }
    const nz = Math.sqrt(1 - q);
    // lacquered walnut and moulded plastic (u7 F): only the soft diffuse shape is painted here (top-left key, darker toward the
    // silhouette); their gloss is added on top in the shader (scene.ts gloss) so a highlight can be lighter than the wood under it
    if (kind === 'lacquer' || kind === 'plastic') {
      const ld = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]); const v = kind === 'lacquer' ? 0.6 + 0.4 * ld : 0.42 + 0.62 * ld;
      const rim = 1 - 0.25 * Math.pow(1 - nz, 2); const o = Math.min(1, v * rim);
      d[i] = d[i + 1] = d[i + 2] = Math.pow(o, 1 / 2.2) * 255; d[i + 3] = 255; continue;
    }
    const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1; // reflection of the view ray
    let e = 0;
    if (ry < -0.05) { e = 0.09 + 0.05 * Math.min(1, -ry); } else e = 0.1 + 0.14 * Math.exp(-ry * 6) + 0.05 * ry;
    const s1 = Math.max(0, rx * L1[0] + ry * L1[1] + rz * L1[2]), s2 = Math.max(0, rx * L2[0] + ry * L2[1] + rz * L2[2]), s3 = Math.max(0, rx * L3[0] + ry * L3[1] + rz * L3[2]);
    const p1 = 12 + 140 * sharp, p2 = 8 + 60 * sharp;
    let col = [e, e * 0.95, e * 0.85];
    if (ry < -0.05) col = [e * 0.6, e * 1.3, e * 1.1];                                                  // jade below
    const sp = Math.pow(s1, p1) * (1.6 + 2 * sharp) + Math.pow(s1, 6) * 0.25, sc = Math.pow(s2, p2) * 0.9, sw = Math.pow(s3, p2) * 0.5;
    // polished metal (u7 F): the studio's two long softboxes as bright bands in the reflection, over a darker room, so a rail or
    // a post shows a hard light streak down its length instead of an even grey
    if (kind === 'chrome' || kind === 'brass' || kind === 'steel') {
      const band = (lo: number, hi: number, s: number) => Math.min(1, Math.max(0, (ry - lo + s) / s)) * Math.min(1, Math.max(0, (hi + s - ry) / s));
      const k = kind === 'steel' ? 0.5 : 1; col = col.map(c => c * (1 - 0.35 * k));
      const sb = (band(0.3, 0.5, 0.05) * 1.25 + band(0.68, 0.76, 0.04) * 0.7) * k * (0.6 + 0.4 * Math.max(0, rz));
      col = [col[0] + sb, col[1] + sb * 0.97, col[2] + sb * 0.9];
    }
    const diff = kind === 'tin' || kind === 'steel' || kind === 'dark' ? 0.55 * Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]) + 0.2 : 0;
    const r = (col[0] + diff + sp) * tint[0] + sc * 1.0 + sw * 0.55, gg = (col[1] + diff + sp) * tint[1] + sc * 0.78 + sw * 0.62, b = (col[2] + diff + sp) * tint[2] + sc * 0.5 + sw * 0.75;
    d[i] = Math.min(255, Math.pow(r, 1 / 2.2) * 255); d[i + 1] = Math.min(255, Math.pow(gg, 1 / 2.2) * 255); d[i + 2] = Math.min(255, Math.pow(b, 1 / 2.2) * 255); d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0); return c;
}
function norm(x: number, y: number, z: number) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

/** the lit glass in the cabinet head, as the studio painting shows it */
export function paintBackboxArt(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1c3b33'); bg.addColorStop(0.6, '#0e211c'); bg.addColorStop(1, '#3a1a0c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h * 1.05); for (let i = 0; i < 30; i++) { g.rotate(Math.PI / 30); g.fillStyle = i % 2 ? 'rgba(255,190,90,0.18)' : 'rgba(255,230,180,0.05)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-h * 0.05, -h * 1.6); g.lineTo(h * 0.05, -h * 1.6); g.closePath(); g.fill(); } g.restore();
  g.strokeStyle = GOLD; g.lineWidth = Math.max(1, h * 0.025); g.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
  g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = h * 0.34; g.font = fs + 'px Limelight'; while (g.measureText("BUMPER '36").width > w * 0.84 && fs > 6) { fs -= 1; g.font = fs + 'px Limelight'; }
  g.shadowColor = 'rgba(255,160,60,0.9)'; g.shadowBlur = h * 0.08; g.fillStyle = '#ffd98a'; g.fillText("BUMPER '36", w / 2, h * 0.42);
  g.shadowBlur = 0; g.fillStyle = '#ff6a48'; g.font = Math.round(fs * 0.34) + 'px Limelight'; g.fillText('LIVE  ·  ON  THE  AIR', w / 2, h * 0.74);
  return c;
}


/** the backglass painting behind the HUD: a backlit 1936 desert night. A deco sun cut by bands sits behind the glass with
 *  rays fanning out of it, mesas and saguaros in silhouette, a radio mast sending rings into the sky, and bulbs behind
 *  the glass leaving warm hot spots. The lower third fades dark so the script reads over it. Painted once per size. */
/** the glass's deco frame, its corner fans and the sheen across it, painted over the backglass art (CSS px, scaled by k).
 *  They were ::before/::after layers over the HUD: in the text's layer every lit word re-rastered them, in their own layers
 *  they were two more full-height composites per frame */
export function paintGlassFrame(c: HTMLCanvasElement, k: number, ts: number, band = false) {
  const g = c.getContext('2d')!; const W = c.width / k, H = c.height / k; g.save(); g.setTransform(k, 0, 0, k, 0, 0);
  const gold = (a: number) => 'rgba(226,189,107,' + a + ')';
  // the sheen: two soft diagonal bands (CSS linear-gradient at 112deg)
  const a = 112 * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), L = Math.abs(W * dx) + Math.abs(H * dy), cx = W / 2, cy = H / 2;
  const sh = g.createLinearGradient(cx - dx * L / 2, cy - dy * L / 2, cx + dx * L / 2, cy + dy * L / 2); const t = 'rgba(255,250,235,0)';
  for (const [o, col] of [[0, t], [0.34, t], [0.4, 'rgba(255,250,235,.07)'], [0.47, 'rgba(255,250,235,.025)'], [0.53, t], [0.7, t], [0.74, 'rgba(255,250,235,.04)'], [0.78, t], [1, t]] as [number, string][]) sh.addColorStop(o, col);
  if (!band) { g.fillStyle = sh; g.fillRect(0, 0, W, H); }
  // the frame: a gold line inset from the edge, a dark band and a thin gold rule inside it, warm glow both sides
  const rr = (x: number, r: number) => { g.beginPath(); g.roundRect(x, x, W - 2 * x, H - 2 * x, Math.max(0, r)); };
  const e = 5 * ts;
  g.save(); rr(e + 1, 6); g.shadowColor = 'rgba(255,196,110,.3)'; g.shadowBlur = 18 * k; g.strokeStyle = 'rgba(255,196,110,.12)'; g.lineWidth = 2; g.stroke(); g.restore();
  rr(e + 2 + 4.5 * ts + 0.5, 4 - 4.5 * ts); g.strokeStyle = gold(0.4); g.lineWidth = ts + 1; g.stroke();
  rr(e + 2 + 2 * ts, 4 - 2 * ts); g.strokeStyle = 'rgba(6,8,7,.55)'; g.lineWidth = 4 * ts; g.stroke();
  rr(e + 1, 6); g.strokeStyle = gold(0.8); g.lineWidth = 2; g.stroke();
  // the corner fans: two quarter rings round each corner, in a 60 px square (the portrait band has neither fans nor sheen)
  if (!band) for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    g.save(); g.beginPath(); g.rect(x ? W - 60 : 0, y ? H - 60 : 0, 60, 60); g.clip();
    g.beginPath(); g.arc(x, y, 27 * ts, 0, Math.PI * 2); g.strokeStyle = gold(0.75); g.lineWidth = 2 * ts; g.stroke();
    g.beginPath(); g.arc(x, y, 36.5 * ts, 0, Math.PI * 2); g.strokeStyle = gold(0.4); g.lineWidth = ts; g.stroke(); g.restore();
  }
  g.restore();
}
export function paintBackglass(c: HTMLCanvasElement, w: number, h: number) {
  c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); w = c.width; h = c.height;
  const g = c.getContext('2d')!; const r = rng(36); const portrait = w > h * 1.3;
  if (w > h * 3.2) { paintWideGlass(g, w, h, r); return; }
  const hz = portrait ? h * 0.78 : h * 0.6, cx = portrait ? w * 0.72 : w * 0.5, R = portrait ? Math.min(w * 0.12, h * 0.42) : Math.min(w * 0.3, h * 0.15);
  // night sky: jade at the top warming to amber at the horizon (the bulbs sit low behind the glass)
  const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#0b1a17'); sky.addColorStop(0.45, '#123a33'); sky.addColorStop(0.8, '#5a3a1c'); sky.addColorStop(1, '#a8571f');
  g.fillStyle = sky; g.fillRect(0, 0, w, hz);
  // stars
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * hz * 0.7, s = 0.5 + r() * 1.3; g.fillStyle = 'rgba(255,240,200,' + (0.25 + r() * 0.5).toFixed(2) + ')'; g.fillRect(x, y, s, s); }
  // rays fanning out of the sun
  g.save(); g.translate(cx, hz); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const a = -Math.PI + (i + 0.5) * Math.PI / 26; const L = Math.hypot(w, h) * 1.1, sp = 0.035;
    const rg = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); rg.addColorStop(0, 'rgba(255,196,110,' + (i % 2 ? 0.2 : 0.1) + ')'); rg.addColorStop(0.7, 'rgba(255,180,90,0)');
    g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - sp) * L, Math.sin(a - sp) * L); g.lineTo(Math.cos(a + sp) * L, Math.sin(a + sp) * L); g.closePath(); g.fill(); }
  // the glow of the sun through the glass
  const gl = g.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 3.2); gl.addColorStop(0, 'rgba(255,190,100,0.55)'); gl.addColorStop(0.4, 'rgba(255,140,60,0.18)'); gl.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gl; g.fillRect(-R * 3.5, -R * 3.5, R * 7, R * 3.5); g.restore();
  // the deco sun: a gold disc cut by bands that thin toward the top
  g.save(); g.beginPath(); g.rect(0, 0, w, hz); g.clip();
  const sg = g.createLinearGradient(0, hz - R, 0, hz); sg.addColorStop(0, '#ffe7a0'); sg.addColorStop(0.55, '#ffb257'); sg.addColorStop(1, '#ff7a3a');
  g.fillStyle = sg; g.shadowColor = 'rgba(255,170,80,0.9)'; g.shadowBlur = R * 0.5; g.beginPath(); g.arc(cx, hz, R, Math.PI, 0); g.fill(); g.shadowBlur = 0;
  g.beginPath(); g.arc(cx, hz, R + 1, Math.PI, 0); g.clip();
  g.fillStyle = '#7a3a18'; for (let i = 0; i < 6; i++) { const y = hz - R * (0.08 + i * 0.13), t = R * (0.06 - i * 0.008); if (t > 0.5) g.fillRect(cx - R, y - t / 2, R * 2, t); }
  g.restore();
  // mesas, far (dusky rose) and near (dark)
  const mesa = (pts: number[][], col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (const [x, y] of pts) g.lineTo(x * w, hz - y * h); g.lineTo(w, h); g.closePath(); g.fill(); };
  mesa([[0, 0.05], [0.08, 0.05], [0.12, 0.11], [0.3, 0.11], [0.34, 0.03], [0.62, 0.03], [0.66, 0.08], [0.8, 0.08], [0.83, 0.02], [1, 0.02]], '#5b2a1e');
  mesa([[0, 0.0], [0.18, -0.01], [0.22, 0.045], [0.36, 0.045], [0.4, -0.02], [0.7, -0.02], [0.74, 0.03], [0.92, 0.03], [0.95, -0.01], [1, -0.01]], '#2a120c');
  // a gold rim where the sunlight catches the far mesa tops
  g.strokeStyle = 'rgba(255,200,110,0.55)'; g.lineWidth = Math.max(1, h * 0.002); g.beginPath(); g.moveTo(0.12 * w, hz - 0.11 * h); g.lineTo(0.3 * w, hz - 0.11 * h); g.moveTo(0.66 * w, hz - 0.08 * h); g.lineTo(0.8 * w, hz - 0.08 * h); g.stroke();
  // saguaros
  const cactus = (x: number, s: number) => { const b = hz + h * 0.02; g.fillStyle = '#160906'; const W = s * 0.16; g.fillRect(x - W / 2, b - s, W, s); g.beginPath(); g.arc(x, b - s, W / 2, Math.PI, 0); g.fill();
    g.fillRect(x - s * 0.36, b - s * 0.62, W, s * 0.3); g.fillRect(x - s * 0.36, b - s * 0.42, s * 0.36, W); g.fillRect(x + s * 0.2, b - s * 0.8, W, s * 0.36); g.fillRect(x, b - s * 0.5, s * 0.36, W); };
  cactus(w * 0.12, h * 0.07); cactus(w * 0.86, h * 0.055);
  // the radio mast on the near mesa, sending rings into the sky
  const mx = w * 0.29, mb = hz - 0.045 * h, mh = h * 0.16; g.strokeStyle = '#1a0b07'; g.lineWidth = Math.max(1.5, w * 0.006);
  g.beginPath(); g.moveTo(mx - mh * 0.12, mb); g.lineTo(mx, mb - mh); g.lineTo(mx + mh * 0.12, mb); g.stroke();
  g.lineWidth = Math.max(1, w * 0.003); g.beginPath(); for (let i = 1; i < 6; i++) { const y = mb - mh * i / 6, hw = mh * 0.12 * (1 - i / 6); g.moveTo(mx - hw, y); g.lineTo(mx + hw, y - mh / 6); g.moveTo(mx + hw, y); g.lineTo(mx - hw, y - mh / 6); } g.stroke();
  g.fillStyle = '#ff5a3c'; g.shadowColor = '#ff5a3c'; g.shadowBlur = 10; g.beginPath(); g.arc(mx, mb - mh, Math.max(2, w * 0.008), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
  g.lineWidth = Math.max(1, w * 0.004);
  for (let i = 1; i <= 4; i++) { g.strokeStyle = 'rgba(255,214,140,' + (0.6 - i * 0.12).toFixed(2) + ')'; g.beginPath(); g.arc(mx, mb - mh, mh * 0.14 * i, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); }
  // the floor of the desert falls into shadow so the script reads over it
  const fade = g.createLinearGradient(0, hz, 0, h); fade.addColorStop(0, 'rgba(10,6,4,0.2)'); fade.addColorStop(0.25, 'rgba(10,8,6,0.85)'); fade.addColorStop(1, 'rgba(8,10,9,0.97)');
  g.fillStyle = fade; g.fillRect(0, hz, w, h - hz);
  // deco linework on the dark floor: gold lines running to the sun's vanishing point
  g.strokeStyle = 'rgba(226,189,107,0.12)'; g.lineWidth = 1; g.beginPath(); for (let i = -6; i <= 6; i++) { g.moveTo(cx + i * w * 0.02, hz + h * 0.03); g.lineTo(cx + i * w * 0.35, h); } g.stroke();
  // bulbs behind the glass: uneven warm hot spots, as a real backglass is lit
  g.globalCompositeOperation = 'lighter';
  for (const [bx, by, br, ba] of [[0.2, 0.18, 0.5, 0.09], [0.8, 0.26, 0.45, 0.08], [0.5, 0.5, 0.6, 0.1], [0.15, 0.62, 0.4, 0.05], [0.85, 0.7, 0.4, 0.05]]) {
    const x = bx * w, y = by * h, rr = br * w; const b = g.createRadialGradient(x, y, 0, x, y, rr); b.addColorStop(0, 'rgba(255,200,130,' + ba + ')'); b.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = b; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  g.globalCompositeOperation = 'source-over';
  // the paint's edge: a dark vignette where the glass meets the frame
  const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.45, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}


/** the wet table under the storm, painted in the rain quad's uv (x from -0.262, y from -0.07, 0.56 x 1.18 table units):
 *  each lamp smears into a column of amber glints running down toward the player, the way lights reflect on a wet
 *  street, and the key light leaves a broad cool sheen upper left. Added on top of the table (black adds nothing). */
export function paintWet(w = 256, h = 512): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; const r = rng(7);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  const X = (x: number) => (x + 0.262) / 0.56 * w, Y = (y: number) => (1 - (y + 0.07) / 1.18) * h, U = w / 0.56;
  // the key light on the water film
  g.save(); g.translate(X(-0.08), Y(0.66)); g.scale(1, 1.5); const k = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.3);
  k.addColorStop(0, 'rgba(150,180,235,0.2)'); k.addColorStop(0.5, 'rgba(120,150,210,0.08)'); k.addColorStop(1, 'rgba(120,150,210,0)'); g.fillStyle = k; g.fillRect(-w, -w, w * 2, w * 2); g.restore();
  // lamps: the three pop bumpers and the two sling lamps
  const lamps: [number, number, number, string][] = [[-0.06, 0.8, 1, '255,186,104'], [0.075, 0.8, 1, '255,186,104'], [0.008, 0.71, 1, '255,186,104'], [-0.13, 0.31, 0.75, '255,150,90'], [0.13, 0.31, 0.75, '255,150,90']];
  for (const [lx, ly, s, col] of lamps) {
    // the quad lies on the glass, 0.0585 above the playfield: seen from the player's side a glass point sits over the playfield
    // about 0.055 further up the table, so each streak starts 0.08 below its lamp to begin just under the bumper's skirt
    const x = X(lx), y0 = Y(ly - 0.08), len = 0.24 * U * s, w0 = 0.015 * U;
    // soft body of the reflection
    g.save(); g.translate(x, y0 + len * 0.35); g.scale(1, len / (w0 * 2.2)); const b = g.createRadialGradient(0, 0, 0, 0, 0, w0 * 2.2);
    b.addColorStop(0, 'rgba(' + col + ',' + (0.42 * s).toFixed(2) + ')'); b.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = b; g.fillRect(-w0 * 3, -w0 * 3, w0 * 6, w0 * 6); g.restore();
    // glints: short horizontal dashes, brightest near the lamp, spreading as they run down
    for (let d = 0; d < len; d += 2 + r() * 2.5) {
      const f = Math.exp(-d / (len * 0.55)), hw = w0 * (0.5 + r() * 0.9) * (1 + d / len), a = (0.5 + r() * 0.5) * f * s;
      g.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')'; g.beginPath(); g.ellipse(x + (r() - 0.5) * w0 * 0.5, y0 + d, hw, 0.9 + r() * 0.8, 0, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

/** the landscape band (a backglass across the top of the screen, w/h > 3.2): a wide deco night over the desert. The sun
 *  sets in the middle behind the script plate (a dark glass panel with a gold rule where the call and the line read), its
 *  rays fan out over both wings; mesas, saguaros and the radio mast run along the bottom; bulbs and chasing lamps light the
 *  edges as on a real backglass. Plate geometry matches the band's grid (24.5% | 51% | 24.5%). */
function paintWideGlass(g: CanvasRenderingContext2D, w: number, h: number, r: () => number) {
  const hz = h * 0.9, cx = w / 2, R = h * 0.62;
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#08120f'); sky.addColorStop(0.5, '#10302a'); sky.addColorStop(0.8, '#4a2c16'); sky.addColorStop(1, '#93471b');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * hz * 0.75, s = 0.6 + r() * 1.4 * (h / 160); g.fillStyle = 'rgba(255,240,200,' + (0.2 + r() * 0.5).toFixed(2) + ')'; g.fillRect(x, y, s, s); }
  // rays from the sun, long and flat across both wings
  g.save(); g.translate(cx, hz); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) { const a = -Math.PI + (i + 0.5) * Math.PI / 34, L = w * 0.62, sp = 0.024;
    const rg = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); rg.addColorStop(0, 'rgba(255,196,110,' + (i % 2 ? 0.24 : 0.1) + ')'); rg.addColorStop(0.85, 'rgba(255,180,90,0)');
    g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - sp) * L, Math.sin(a - sp) * L); g.lineTo(Math.cos(a + sp) * L, Math.sin(a + sp) * L); g.closePath(); g.fill(); }
  const gl = g.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 2.6); gl.addColorStop(0, 'rgba(255,190,100,0.6)'); gl.addColorStop(0.4, 'rgba(255,140,60,0.2)'); gl.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gl; g.fillRect(-R * 3, -R * 3, R * 6, R * 3); g.restore();
  // the banded deco sun
  g.save(); g.beginPath(); g.rect(0, 0, w, hz); g.clip();
  const sg = g.createLinearGradient(0, hz - R, 0, hz); sg.addColorStop(0, '#ffe7a0'); sg.addColorStop(0.55, '#ffb257'); sg.addColorStop(1, '#ff7a3a');
  g.fillStyle = sg; g.shadowColor = 'rgba(255,170,80,0.9)'; g.shadowBlur = R * 0.4; g.beginPath(); g.arc(cx, hz, R, Math.PI, 0); g.fill(); g.shadowBlur = 0;
  g.beginPath(); g.arc(cx, hz, R + 1, Math.PI, 0); g.clip(); g.fillStyle = '#7a3a18';
  for (let i = 0; i < 6; i++) { const y = hz - R * (0.08 + i * 0.13), t = R * (0.06 - i * 0.008); if (t > 0.5) g.fillRect(cx - R, y - t / 2, R * 2, t); }
  g.restore();
  // mesas along the bottom: far (dusky rose), near (dark)
  const mesa = (pts: number[][], col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (const [x, y] of pts) g.lineTo(x * w, hz - y * h); g.lineTo(w, h); g.closePath(); g.fill(); };
  mesa([[0, 0.16], [0.05, 0.16], [0.07, 0.3], [0.15, 0.3], [0.17, 0.1], [0.3, 0.1], [0.32, 0.2], [0.4, 0.2], [0.42, 0.05], [0.6, 0.05], [0.62, 0.22], [0.7, 0.22], [0.72, 0.08], [0.84, 0.08], [0.86, 0.26], [0.95, 0.26], [0.97, 0.12], [1, 0.12]], '#5b2a1e');
  mesa([[0, 0.02], [0.1, 0.02], [0.12, 0.12], [0.2, 0.12], [0.22, -0.02], [0.78, -0.02], [0.8, 0.1], [0.9, 0.1], [0.92, 0.0], [1, 0.0]], '#241009');
  g.strokeStyle = 'rgba(255,200,110,0.5)'; g.lineWidth = Math.max(1, h * 0.006); g.beginPath();
  for (const [a, b, y] of [[0.07, 0.15, 0.3], [0.32, 0.4, 0.2], [0.62, 0.7, 0.22], [0.86, 0.95, 0.26]]) { g.moveTo(a * w, hz - y * h); g.lineTo(b * w, hz - y * h); } g.stroke();
  const cactus = (x: number, s: number) => { const b = hz + h * 0.05; g.fillStyle = '#140805'; const W = s * 0.16; g.fillRect(x - W / 2, b - s, W, s); g.beginPath(); g.arc(x, b - s, W / 2, Math.PI, 0); g.fill();
    g.fillRect(x - s * 0.36, b - s * 0.62, W, s * 0.3); g.fillRect(x - s * 0.36, b - s * 0.42, s * 0.36, W); g.fillRect(x + s * 0.2, b - s * 0.8, W, s * 0.36); g.fillRect(x, b - s * 0.5, s * 0.36, W); };
  cactus(w * 0.03, h * 0.3); cactus(w * 0.205, h * 0.22); cactus(w * 0.81, h * 0.26); cactus(w * 0.975, h * 0.2);
  // the radio mast on the right wing's mesa, its rings going out over the listeners meter
  const mx = w * 0.905, mb = hz - 0.26 * h, mh = h * 0.5; g.strokeStyle = '#1a0b07'; g.lineWidth = Math.max(1.5, h * 0.012);
  g.beginPath(); g.moveTo(mx - mh * 0.12, mb); g.lineTo(mx, mb - mh); g.lineTo(mx + mh * 0.12, mb); g.stroke();
  g.lineWidth = Math.max(1, h * 0.006); g.beginPath(); for (let i = 1; i < 6; i++) { const y = mb - mh * i / 6, hw = mh * 0.12 * (1 - i / 6); g.moveTo(mx - hw, y); g.lineTo(mx + hw, y - mh / 6); g.moveTo(mx + hw, y); g.lineTo(mx - hw, y - mh / 6); } g.stroke();
  g.fillStyle = '#ff5a3c'; g.shadowColor = '#ff5a3c'; g.shadowBlur = h * 0.06; g.beginPath(); g.arc(mx, mb - mh, Math.max(2, h * 0.018), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
  for (let i = 1; i <= 3; i++) { g.strokeStyle = 'rgba(255,214,140,' + (0.45 - i * 0.1).toFixed(2) + ')'; g.lineWidth = Math.max(1, h * 0.008); g.beginPath(); g.arc(mx, mb - mh, mh * 0.16 * i, -Math.PI * 0.9, -Math.PI * 0.1); g.stroke(); }
  // the wings darken toward the text (marquee left, meter right) so the lettering reads over the paint
  for (const [x0, x1] of [[0, 0.245], [0.755, 1]]) { const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(6,10,9,0.55)'); d.addColorStop(0.7, 'rgba(6,10,9,0.25)'); d.addColorStop(1, 'rgba(6,10,9,0.1)'); g.fillStyle = d; g.fillRect(x0 * w, 0, (x1 - x0) * w, h); }
  // the script plate: dark glass with a gold double rule, the sun's glow showing through at its foot
  const px = w * 0.245 + h * 0.07, pw = w * 0.51 - h * 0.14, py = h * 0.06, ph = h * 0.88, rad = h * 0.06;
  const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, 'rgba(7,9,8,0.9)'); pg.addColorStop(0.75, 'rgba(9,9,8,0.86)'); pg.addColorStop(1, 'rgba(30,14,6,0.8)');
  g.fillStyle = pg; g.beginPath(); g.roundRect(px, py, pw, ph, rad); g.fill();
  g.strokeStyle = 'rgba(226,189,107,0.85)'; g.lineWidth = Math.max(1, h * 0.01); g.stroke();
  g.strokeStyle = 'rgba(226,189,107,0.3)'; g.lineWidth = Math.max(1, h * 0.005); g.beginPath(); g.roundRect(px + h * 0.025, py + h * 0.025, pw - h * 0.05, ph - h * 0.05, rad * 0.7); g.stroke();
  // deco fans at the plate's ends, and a row of bulbs along the bottom edge, every other one lit
  for (const sx of [px, px + pw]) { g.save(); g.translate(sx, py + ph / 2); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32 + (sx === px ? Math.PI : 0);
    g.strokeStyle = 'rgba(226,189,107,' + (0.55 - Math.abs(i - 2) * 0.12).toFixed(2) + ')'; g.lineWidth = Math.max(1, h * 0.008); g.beginPath(); g.moveTo(Math.cos(a) * h * 0.05, Math.sin(a) * h * 0.05); g.lineTo(Math.cos(a) * h * 0.16, Math.sin(a) * h * 0.16); g.stroke(); } g.restore(); }
  const n = Math.round(w / (h * 0.09)), br = h * 0.016;
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n, y = h - h * 0.035; if (x > px && x < px + pw) continue; const lit = i % 2 === 0;
    const b = g.createRadialGradient(x, y, 0, x, y, br * (lit ? 3.2 : 1.6)); b.addColorStop(0, lit ? 'rgba(255,236,180,0.95)' : 'rgba(120,80,40,0.7)'); b.addColorStop(0.35, lit ? 'rgba(255,190,100,0.5)' : 'rgba(80,50,25,0.3)'); b.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = b; g.fillRect(x - br * 3.2, y - br * 3.2, br * 6.4, br * 6.4); }
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0.25)'); v.addColorStop(0.15, 'rgba(0,0,0,0)'); v.addColorStop(0.9, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}
