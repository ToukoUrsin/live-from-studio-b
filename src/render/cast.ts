// The cast beside the table: 2.5D lit cut-outs of the radio players at their microphones, painted once per size in 2D
// canvases and moved only by CSS transforms. Left: the players round a ribbon mic, scripts in hand. Right: the director
// behind the control-room glass and the announcer at his own stand. The one speaking is lit; a wrong sound coming true
// throws every arm up and turns every head to the table. No per-frame painting: state changes toggle classes.

type Hat = 'ranger' | 'cap' | 'fedora' | 'none';
interface Look { coat: string; shirt: string; tie?: string; skin: string; hair: string; legs: string; skirt?: boolean; apron?: string; hat: Hat; hatC?: string; hair2: 'bun' | 'short' | 'slick' | 'grey' | 'wave'; bulk: number; star?: boolean; phones?: boolean; vest?: string }
const LOOKS: Record<string, Look> = {
  jim: { coat: '#6b6a3e', shirt: '#c9c29a', tie: '#3a2a16', skin: '#d9a47e', hair: '#4a3420', legs: '#55522f', hat: 'ranger', hatC: '#8a7248', hair2: 'short', bulk: 1.08, star: true },
  bess: { coat: '#9a5040', shirt: '#efe2c4', skin: '#e6b896', hair: '#6a4028', legs: '#c89a80', skirt: true, apron: '#efe6d0', hat: 'none', hair2: 'bun', bulk: 1.0 },
  jerry: { coat: '#4f6f86', shirt: '#e8e0c8', tie: '#7a2a1a', skin: '#ecb894', hair: '#9a5a2a', legs: '#3c3a34', hat: 'cap', hatC: '#9a7444', hair2: 'short', bulk: 0.95 },
  announcer: { coat: '#24242e', shirt: '#f4efe4', tie: '#101014', skin: '#e2b08e', hair: '#2a1e14', legs: '#202028', hat: 'none', hair2: 'slick', bulk: 1.02 },
  director: { coat: '#e9e2d0', shirt: '#e9e2d0', tie: '#8a2a1a', skin: '#dcaa86', hair: '#8c8a86', legs: '#33302c', hat: 'none', hair2: 'grey', bulk: 1.0, phones: true, vest: '#4a3a2c' },
};
/** who speaks -> the player who reads the part (radio players double) */
const PART: Record<string, string> = { JIM: 'jim', BESS: 'bess', MARY: 'bess', JERRY: 'jerry', THIEF: 'jerry', KYGER: 'jerry', ANNOUNCER: 'announcer', SHERIFF: 'announcer', TOM: 'announcer', DIRECTOR: 'director' };

const FW = 0.6; // a figure's box: 0.6 H wide, H tall (mid-thigh to the hat), the centre line at x 0.3
type Ctx = CanvasRenderingContext2D;
function cv(wu: number, hu: number, H: number, dpr: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(wu * H * dpr)); c.height = Math.max(2, Math.round(hu * H * dpr));
  c.style.width = (wu * H).toFixed(1) + 'px'; c.style.height = (hu * H).toFixed(1) + 'px';
  const g = c.getContext('2d')!; g.scale(H * dpr, H * dpr); g.lineJoin = 'round'; g.lineCap = 'round'; return [c, g];
}
/** light from the table: warm on the side that faces it, dark away from it (side: +1 the table is to the right) */
function shade(g: Ctx, side: number, k = 1) {
  g.save(); g.globalCompositeOperation = 'source-atop';
  const lg = g.createLinearGradient(0.3 - 0.24 * side, 0, 0.3 + 0.24 * side, 0);
  lg.addColorStop(0, 'rgba(8,4,2,' + (0.5 * k).toFixed(2) + ')'); lg.addColorStop(0.55, 'rgba(8,4,2,0)'); lg.addColorStop(1, 'rgba(255,196,128,' + (0.22 * k).toFixed(2) + ')');
  g.fillStyle = lg; g.fillRect(-1, -1, 3, 3);
  const vg = g.createLinearGradient(0, 0, 0, 1); vg.addColorStop(0, 'rgba(255,220,170,0.08)'); vg.addColorStop(0.6, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(6,3,2,0.55)');
  g.fillStyle = vg; g.fillRect(-1, -1, 3, 3); g.restore();
}
function ell(g: Ctx, x: number, y: number, rx: number, ry: number, c: string, rot = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); }
function limb(g: Ctx, pts: [number, number][], w: number, c: string) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }

function paintBody(L: Look, H: number, dpr: number, side: number, light: number, half = false) {
  const [c, g] = cv(FW, 1, H, dpr); const x = 0.3, b = L.bulk;
  if (side < 0) { g.translate(0.6, 0); g.scale(-1, 1); }
  if (!half) {
    if (L.skirt) { ell(g, x - 0.05, 0.97, 0.032, 0.09, L.legs); ell(g, x + 0.05, 0.97, 0.032, 0.09, L.legs); g.fillStyle = L.coat; g.beginPath(); g.moveTo(x - 0.13, 0.58); g.lineTo(x + 0.13, 0.58); g.lineTo(x + 0.18, 0.93); g.quadraticCurveTo(x, 0.96, x - 0.18, 0.93); g.closePath(); g.fill(); }
    else { g.fillStyle = L.legs; g.fillRect(x - 0.12 * b, 0.58, 0.112 * b, 0.43); g.fillRect(x + 0.008, 0.58, 0.112 * b, 0.43); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 0.004, 0.6, 0.012, 0.41); }
  }
  // the coat (or the director's shirt and waistcoat)
  g.fillStyle = L.coat; g.beginPath(); g.moveTo(x - 0.05, 0.235); g.quadraticCurveTo(x - 0.15 * b, 0.24, x - 0.172 * b, 0.3); g.lineTo(x - 0.15 * b, half ? 1.02 : 0.66); g.lineTo(x + 0.15 * b, half ? 1.02 : 0.66); g.lineTo(x + 0.172 * b, 0.3); g.quadraticCurveTo(x + 0.15 * b, 0.24, x + 0.05, 0.235); g.closePath(); g.fill();
  if (L.vest) { g.fillStyle = L.vest; g.beginPath(); g.moveTo(x - 0.1, 0.27); g.lineTo(x - 0.03, 0.27); g.lineTo(x, 0.45); g.lineTo(x + 0.03, 0.27); g.lineTo(x + 0.1, 0.27); g.lineTo(x + 0.12, half ? 1.02 : 0.64); g.lineTo(x - 0.12, half ? 1.02 : 0.64); g.closePath(); g.fill(); g.fillStyle = '#c9a24a'; for (let i = 0; i < 3; i++) ell(g, x + 0.012, 0.5 + i * 0.06, 0.007, 0.007, '#c9a24a'); }
  g.fillStyle = L.shirt; g.beginPath(); g.moveTo(x - 0.05, 0.24); g.lineTo(x + 0.05, 0.24); g.lineTo(x, 0.4); g.closePath(); g.fill();
  if (L.tie) { g.fillStyle = L.tie; g.beginPath(); g.moveTo(x - 0.012, 0.25); g.lineTo(x + 0.012, 0.25); g.lineTo(x + 0.018, 0.37); g.lineTo(x, 0.395); g.lineTo(x - 0.018, 0.37); g.closePath(); g.fill(); }
  if (!L.vest) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.008; g.beginPath(); g.moveTo(x - 0.05, 0.24); g.lineTo(x - 0.008, 0.42); g.moveTo(x + 0.05, 0.24); g.lineTo(x + 0.008, 0.42); g.stroke(); }
  if (L.apron) { g.fillStyle = L.apron; g.beginPath(); g.moveTo(x - 0.075, 0.33); g.lineTo(x + 0.075, 0.33); g.lineTo(x + 0.09, 0.52); g.lineTo(x + 0.13, 0.9); g.quadraticCurveTo(x, 0.93, x - 0.13, 0.9); g.lineTo(x - 0.09, 0.52); g.closePath(); g.fill(); g.strokeStyle = 'rgba(160,60,40,0.5)'; g.lineWidth = 0.008; g.stroke(); }
  if (L.star) { g.fillStyle = '#e0b84c'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 0.009 : 0.022; g.lineTo(x + 0.085 + Math.cos(a) * r, 0.33 + Math.sin(a) * r); } g.closePath(); g.fill(); }
  if (!half && !L.skirt) { g.fillStyle = '#1e140c'; g.fillRect(x - 0.15 * b, 0.585, 0.3 * b, 0.022); g.fillStyle = '#c9a24a'; g.fillRect(x - 0.016, 0.585, 0.032, 0.022); }
  // the neck
  g.fillStyle = L.skin; g.fillRect(x - 0.028, 0.19, 0.056, 0.06); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x - 0.028, 0.225, 0.056, 0.02);
  g.setTransform(H * dpr, 0, 0, H * dpr, 0, 0); shade(g, light); return c;
}
/** arms: 'script' (both hands on the script at the chest) or 'up' (thrown up at a stray noise) */
function paintArms(L: Look, H: number, dpr: number, side: number, light: number, pose: 'script' | 'up') {
  const [c, g] = cv(FW, 1, H, dpr); const x = 0.3, b = L.bulk, sw = 0.068 * b;
  if (side < 0) { g.translate(0.6, 0); g.scale(-1, 1); }
  const hand = (hx: number, hy: number, r = 0.026) => ell(g, hx, hy, r, r * 1.1, L.skin);
  if (pose === 'script') {
    for (const s of [-1, 1]) limb(g, [[x + s * 0.155 * b, 0.3], [x + s * 0.175 * b, 0.49], [x + s * 0.075, 0.47]], sw, L.coat);
    g.save(); g.translate(x + 0.01, 0.455); g.rotate(-0.07); g.fillStyle = '#efe4c8'; g.fillRect(-0.088, -0.1, 0.176, 0.2); g.fillStyle = '#ddd0ae'; g.fillRect(0.0, -0.1, 0.088, 0.2);
    g.fillStyle = 'rgba(70,52,30,0.6)'; for (let i = 0; i < 9; i++) for (const sx of [-0.075, 0.01]) g.fillRect(sx, -0.08 + i * 0.019, 0.06 * (0.6 + ((i * 7) % 5) / 10), 0.005);
    g.fillStyle = '#b3241a'; g.fillRect(-0.075, -0.086, 0.03, 0.006); g.restore();
    hand(x - 0.083, 0.475); hand(x + 0.093, 0.465);
    for (const s of [-1, 1]) limb(g, [[x + s * 0.175 * b, 0.49], [x + s * 0.1, 0.474]], sw * 0.9, L.coat);
  } else {
    for (const s of [-1, 1]) { limb(g, [[x + s * 0.155 * b, 0.3], [x + s * 0.245, 0.19], [x + s * 0.225, 0.055]], sw, L.coat); hand(x + s * 0.225, 0.035, 0.03); g.strokeStyle = L.skin; g.lineWidth = 0.012; for (const a of [-0.5, -0.15, 0.2, 0.55]) { g.beginPath(); g.moveTo(x + s * 0.225, 0.03); g.lineTo(x + s * 0.225 + Math.sin(a) * 0.045, 0.03 - Math.cos(a) * 0.045); g.stroke(); } }
  }
  g.setTransform(H * dpr, 0, 0, H * dpr, 0, 0); shade(g, light); return c;
}
/** the head, drawn facing the table side; a turn is a CSS flip about the neck */
function paintHead(L: Look, H: number, dpr: number, side: number, light: number) {
  const [c, g] = cv(FW, 0.32, H, dpr); const x = 0.3, y = 0.15;
  if (side < 0) { g.translate(0.6, 0); g.scale(-1, 1); }
  ell(g, x - 0.048, y + 0.005, 0.014, 0.022, L.skin);
  if (L.hair2 === 'bun') ell(g, x - 0.07, y - 0.035, 0.036, 0.034, L.hair);
  if (L.hair2 === 'wave') ell(g, x - 0.02, y + 0.02, 0.075, 0.07, L.hair);
  ell(g, x + 0.006, y, 0.064, 0.082, L.skin);
  // hair: a cap over the crown, longer at the back
  g.fillStyle = L.hair; g.beginPath(); g.ellipse(x - 0.004, y - 0.02, 0.068, 0.066, 0, Math.PI * 0.98, Math.PI * 2.02); g.quadraticCurveTo(x + 0.04, y - 0.05, x - 0.02, y - 0.045); g.lineTo(x - 0.055, y + 0.04); g.lineTo(x - 0.07, y + 0.0); g.closePath(); g.fill();
  if (L.hair2 === 'slick') { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 0.006; g.beginPath(); g.arc(x - 0.004, y - 0.02, 0.055, Math.PI * 1.15, Math.PI * 1.6); g.stroke(); }
  // the face, three-quarters to the table: eyes, brows, nose, mouth
  for (const ex of [0.014, 0.046]) { ell(g, x + ex, y - 0.002, 0.0075, 0.0085, '#2a1810'); g.strokeStyle = L.hair2 === 'grey' ? '#bdb9b0' : '#3a2416'; g.lineWidth = 0.007; g.beginPath(); g.moveTo(x + ex - 0.012, y - 0.022); g.lineTo(x + ex + 0.01, y - 0.025); g.stroke(); }
  g.fillStyle = 'rgba(120,50,30,0.35)'; g.beginPath(); g.moveTo(x + 0.06, y + 0.0); g.lineTo(x + 0.078, y + 0.028); g.lineTo(x + 0.058, y + 0.032); g.closePath(); g.fill();
  g.strokeStyle = '#7a3424'; g.lineWidth = 0.008; g.beginPath(); g.moveTo(x + 0.024, y + 0.05); g.quadraticCurveTo(x + 0.04, y + 0.056, x + 0.055, y + 0.048); g.stroke();
  ell(g, x + 0.05, y + 0.03, 0.014, 0.009, 'rgba(220,90,70,0.25)');
  const hc = L.hatC ?? '#333';
  if (L.hat === 'ranger') { ell(g, x, y - 0.06, 0.13, 0.024, hc); g.fillStyle = hc; g.beginPath(); g.moveTo(x - 0.062, y - 0.06); g.lineTo(x - 0.046, y - 0.13); g.lineTo(x, y - 0.115); g.lineTo(x + 0.046, y - 0.13); g.lineTo(x + 0.062, y - 0.06); g.closePath(); g.fill(); g.fillStyle = '#2a1a0c'; g.fillRect(x - 0.06, y - 0.078, 0.12, 0.016); }
  if (L.hat === 'cap') { ell(g, x + 0.002, y - 0.058, 0.074, 0.036, hc); ell(g, x + 0.064, y - 0.05, 0.05, 0.013, hc, 0.08); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.005; g.beginPath(); g.moveTo(x - 0.05, y - 0.06); g.quadraticCurveTo(x, y - 0.1, x + 0.06, y - 0.062); g.stroke(); }
  if (L.hat === 'fedora') { ell(g, x, y - 0.058, 0.11, 0.02, hc); g.fillStyle = hc; g.fillRect(x - 0.058, y - 0.125, 0.116, 0.068); g.fillStyle = '#1a120c'; g.fillRect(x - 0.058, y - 0.078, 0.116, 0.016); }
  if (L.phones) { g.strokeStyle = '#1a1410'; g.lineWidth = 0.012; g.beginPath(); g.ellipse(x - 0.004, y - 0.01, 0.072, 0.09, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); ell(g, x - 0.05, y + 0.006, 0.024, 0.03, '#1a1410'); }
  g.setTransform(H * dpr, 0, 0, H * dpr, 0, 0); shade(g, light, 0.8); return c;
}
/** a 1930s ribbon microphone on a floor stand: a chrome pill with a grille in a yoke; hu: stand height in H */
function paintMic(H: number, dpr: number, hu: number) {
  const [c, g] = cv(0.16, hu, H, dpr); const x = 0.08;
  const chrome = (x0: number, x1: number) => { const lg = g.createLinearGradient(x0, 0, x1, 0); lg.addColorStop(0, '#3a3834'); lg.addColorStop(0.4, '#eee8da'); lg.addColorStop(0.7, '#8a867e'); lg.addColorStop(1, '#2b2a28'); return lg; };
  g.fillStyle = chrome(x - 0.008, x + 0.008); g.fillRect(x - 0.007, 0.12, 0.014, hu);
  g.fillStyle = chrome(x - 0.03, x + 0.03); g.beginPath(); g.roundRect(x - 0.036, 0.0, 0.072, 0.13, 0.03); g.fill();
  g.strokeStyle = 'rgba(30,26,22,0.7)'; g.lineWidth = 0.003; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(x - 0.03, 0.01 + i * 0.0095); g.lineTo(x + 0.03, 0.01 + i * 0.0095); g.stroke(); }
  g.strokeStyle = chrome(x - 0.05, x + 0.05); g.lineWidth = 0.008; g.beginPath(); g.moveTo(x - 0.045, 0.04); g.lineTo(x - 0.045, 0.12); g.lineTo(x + 0.045, 0.12); g.lineTo(x + 0.045, 0.04); g.stroke();
  g.fillStyle = '#b3241a'; g.fillRect(x - 0.022, 0.135, 0.044, 0.022); g.fillStyle = '#f1dcae'; g.font = '0.016px Limelight'; g.textAlign = 'center'; g.fillText('B36', x, 0.151);
  return c;
}
/** the control-room window: walnut frame, gold rule, dark glass (the director stands behind it) */
function paintBooth(H: number, dpr: number, wu: number, hu: number, glass: boolean) {
  const [c, g] = cv(wu, hu, H, dpr);
  if (!glass) { const bg = g.createLinearGradient(0, 0, 0, hu); bg.addColorStop(0, '#2c3a36'); bg.addColorStop(1, '#141a18'); g.fillStyle = bg; g.fillRect(0, 0, wu, hu); ell(g, wu * 0.75, hu * 0.25, wu * 0.08, hu * 0.08, 'rgba(255,214,140,0.5)'); g.fillStyle = '#5a4a36'; g.fillRect(0, hu * 0.78, wu, hu * 0.22); for (let i = 0; i < 8; i++) ell(g, wu * (0.12 + i * 0.1), hu * 0.84, 0.012, 0.012, i % 3 ? '#e0b84c' : '#d2412a'); return c; }
  const f = 0.035; g.fillStyle = '#3a2112'; g.fillRect(0, 0, wu, hu); g.clearRect(f, f, wu - 2 * f, hu - 2 * f);
  g.strokeStyle = '#d8b25a'; g.lineWidth = 0.006; g.strokeRect(f - 0.006, f - 0.006, wu - 2 * f + 0.012, hu - 2 * f + 0.012);
  g.fillStyle = '#3a2112'; g.fillRect(wu / 2 - 0.008, f, 0.016, hu - 2 * f);
  const gl = g.createLinearGradient(0, 0, wu, hu); gl.addColorStop(0, 'rgba(200,230,220,0.0)'); gl.addColorStop(0.42, 'rgba(200,230,220,0.0)'); gl.addColorStop(0.47, 'rgba(220,240,232,0.22)'); gl.addColorStop(0.53, 'rgba(220,240,232,0.06)'); gl.addColorStop(0.58, 'rgba(200,230,220,0.0)');
  g.fillStyle = gl; g.fillRect(f, f, wu - 2 * f, hu - 2 * f); g.fillStyle = 'rgba(40,70,64,0.18)'; g.fillRect(f, f, wu - 2 * f, hu - 2 * f);
  g.fillStyle = '#2a170c'; g.fillRect(-0.01, hu - f * 1.4, wu + 0.02, f * 1.4); g.fillStyle = '#c9a24a'; g.fillRect(0, hu - f * 1.4, wu, 0.005);
  g.fillStyle = '#4a120c'; g.beginPath(); g.roundRect(wu * 0.08, 0.004, wu * 0.3, f * 0.82, 0.006); g.fill(); g.fillStyle = '#ff9a7a'; g.font = (f * 0.55).toFixed(4) + 'px Limelight'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CONTROL', wu * 0.23, f * 0.45);
  return c;
}

interface Fig { id: string; el: HTMLElement; head: HTMLElement; side: number; mouth: HTMLElement; v: string; cv: [HTMLCanvasElement, HTMLCanvasElement][]; lit?: boolean }
/** lit or dim, painted into the figure's own canvases from their masters (u8): a CSS filter on a figure is a pass the compositor
 *  runs on every frame its talking head moves, the title's worst cost on software GL. Dim: darker and a little cooler; lit: a warm sheen */
function tone(pairs: [HTMLCanvasElement, HTMLCanvasElement][], lit: boolean, dark = 0.28) {
  for (const [c, m] of pairs) { const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = lit ? 'rgba(255,226,180,0.12)' : 'rgba(12,10,14,' + dark + ')'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
}
/** a working copy of a painted canvas, kept with its master */
function twin(m: HTMLCanvasElement): [HTMLCanvasElement, HTMLCanvasElement] { const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.style.width = m.style.width; c.style.height = m.style.height; return [c, m]; }
export class Cast {
  private root: HTMLElement; private L: HTMLElement; private R: HTMLElement; private booth: HTMLElement; private sign: HTMLElement;
  private figs: Fig[] = []; private bk: [HTMLCanvasElement, HTMLCanvasElement] | null = null; private bkLit = false; private H = 0; private dpr = 1; private key = ''; private stKey = ''; private startleT = -9; private lastWrong = -1; private lastChaos = ''; private shown = false;
  constructor(parent: HTMLElement) {
    const r = this.root = document.createElement('div'); r.id = 'cast'; r.setAttribute('aria-hidden', 'true');
    this.L = document.createElement('div'); this.L.className = 'cg L'; this.R = document.createElement('div'); this.R.className = 'cg R';
    this.booth = document.createElement('div'); this.booth.className = 'booth'; this.R.append(this.booth);
    this.sign = document.createElement('div'); this.sign.className = 'sign'; this.sign.innerHTML = '<b>APPLAUSE</b>';
    r.append(this.sign, this.L, this.R); parent.append(r);
  }
  private build(H: number) {
    this.H = H; this.dpr = Math.min(2, window.devicePixelRatio || 1); const d = this.dpr;
    this.L.replaceChildren(); this.booth.replaceChildren(); this.R.replaceChildren(this.booth); this.figs = [];
    const fig = (parent: HTMLElement, id: string, x: number, y: number, s: number, side: number, light: number, half = false) => {
      const L = LOOKS[id]; const el = document.createElement('div'); el.className = 'fig'; el.dataset.id = id;
      el.style.width = (FW * H).toFixed(1) + 'px'; el.style.height = H.toFixed(1) + 'px';
      const glow = document.createElement('i'); glow.className = 'glow';
      const pB = twin(paintBody(L, H, d, side, light, half)), pA = twin(paintArms(L, H, d, side, light, 'script')), pU = twin(paintArms(L, H, d, side, light, 'up')), pH = twin(paintHead(L, H, d, side, light));
      const body = pB[0]; body.className = 'body'; const arms = pA[0]; arms.className = 'arms'; const up = pU[0]; up.className = 'up';
      const head = document.createElement('div'); head.className = 'head'; head.append(pH[0]); const cvs = [pB, pA, pU, pH]; tone(cvs, false);
      // the mouth that talks: a dark oval over the painted lips (paintHead's mouth line, 0.34 H across and 0.2 H down the head)
      const mouth = document.createElement('i'); mouth.className = 'mouth'; const mw = 0.034 * H, mh = 0.026 * H, mx = side > 0 ? 0.3395 : 0.2605;
      Object.assign(mouth.style, { position: 'absolute', width: mw.toFixed(1) + 'px', height: mh.toFixed(1) + 'px', left: (mx * H - mw / 2).toFixed(1) + 'px', top: (0.201 * H - mh * 0.4).toFixed(1) + 'px',
        borderRadius: '50% 50% 48% 48%', background: 'radial-gradient(ellipse at 50% 72%, #b44a33 0 26%, #3a0f08 64%)', boxShadow: '0 0 0 .6px rgba(110,40,26,.7)', transform: 'scaleY(.12)', opacity: '0', transition: 'transform .05s linear, opacity .05s linear' });
      head.append(mouth);
      el.append(glow, body, head, up, arms); parent.append(el);
      const f: Fig = { id, el, head, side, mouth, v: '', cv: cvs, lit: false }; this.figs.push(f); el.dataset.face = side > 0 ? 'r' : 'l';
      el.style.transform = 'translate(' + (x * H).toFixed(1) + 'px,' + (y * H).toFixed(1) + 'px) scale(' + s + ')';
      el.style.zIndex = String(Math.round(s * 10));
      return f;
    };
    // left: three players round one ribbon mic (Bess in front, Jim behind her, Jerry across the mic)
    // in depth: Jim further back (higher, smaller), Jerry across the mic, Bess nearest
    fig(this.L, 'jim', 0.0, -0.3, 0.82, 1, 1);
    const mic = paintMic(H, d, 1.4); mic.className = 'mic'; mic.style.transform = 'translate(' + (0.6 * H).toFixed(1) + 'px,' + (-0.1 * H).toFixed(1) + 'px)'; this.L.append(mic);
    fig(this.L, 'jerry', 0.66, -0.17, 0.92, -1, 1);
    fig(this.L, 'bess', 0.2, 0.0, 1.12, 1, 1);
    // right: the director behind the control-room glass; the announcer at his stand
    const bw = 0.95, bh = 0.62; this.booth.style.width = (bw * H).toFixed(1) + 'px'; this.booth.style.height = (bh * H).toFixed(1) + 'px';
    const bkP = this.bk = twin(paintBooth(H, d, bw, bh, false)); const back = bkP[0]; back.className = 'bk'; tone([bkP], false, 0.3); this.bkLit = false; this.booth.append(back);
    const dir = fig(this.booth, 'director', bw / 2 - FW * 0.62 / 2, 0.08, 0.62, -1, -1, true); dir.el.style.zIndex = '1';
    const front = paintBooth(H, d, bw, bh, true); front.className = 'gl'; this.booth.append(front);
    const mic2 = paintMic(H, d, 1.4); mic2.className = 'mic'; mic2.style.transform = 'translate(' + (0.0 * H).toFixed(1) + 'px,' + (-0.08 * H).toFixed(1) + 'px)'; this.R.append(mic2);
    fig(this.R, 'announcer', 0.12, 0.0, 1.12, -1, -1);
  }
  /** sides: the free width left and right of the cabinet (px), top: the band's bottom, w/h: the window */
  layout(w: number, h: number, top: number, sideL: number, sideR: number, rightEdge: number, attract: boolean) {
    // the groups stand at the bottom of the window, cut at the hips (group y 0.8 H on the window's bottom edge)
    // (in play, round 15: they are the show: the group's box to its painted edge (Jerry's shoulder at 1.12 H) plus 4 px, and the
    // announcer up to a fifth taller than the group, both still clear of the playfield's walls)
    const avail = h - top, kw = attract ? 1.24 : 1.13, mg = attract ? 14 : 4;
    const HL = Math.min(avail * 0.78, (sideL - mg) / kw, 900); const HR = Math.min(HL * (attract ? 1.05 : 1.2), avail * 0.78, (sideR - 14) / 0.8, 900);
    const on = HL >= 130 && avail > 300; const showR = on && HR >= 130 && !attract;
    const key = [Math.round(w), Math.round(h), Math.round(top), Math.round(sideL), Math.round(sideR), Math.round(rightEdge), on ? 1 : 0, showR ? 1 : 0].join(',');
    if (key === this.key) return; this.key = key;
    this.shown = on; this.root.style.display = on ? '' : 'none'; if (!on) return;
    const Hp = Math.max(HL, showR ? HR : 0); if (!this.H || Hp / this.H > 1.18 || Hp / this.H < 0.85) this.build(Hp);
    const kl = HL / this.H, xL = Math.max(attract ? 8 : 4, (sideL - (attract ? 1.22 : 1.12) * HL) * 0.45);
    this.L.style.transform = 'translate(' + xL.toFixed(1) + 'px,' + (h - 0.8 * HL).toFixed(1) + 'px) scale(' + kl.toFixed(4) + ')';
    // the APPLAUSE light box high on the left wall, between the band and the players' heads (lit on a clean cue)
    const sw = Math.min(sideL * 0.6, 360), sh = sw * 0.3, sTop = top + Math.max(16, avail * 0.08), headTop = h - 1.12 * HL;
    const sOn = sw >= 120 && sTop + sh <= headTop - 12;
    Object.assign(this.sign.style, { display: sOn ? '' : 'none', left: ((sideL - sw) / 2).toFixed(1) + 'px', top: sTop.toFixed(1) + 'px', width: sw.toFixed(1) + 'px', height: sh.toFixed(1) + 'px', fontSize: (sh * 0.46).toFixed(1) + 'px' });
    this.R.style.display = showR ? '' : 'none';
    if (showR) {
      const kr = HR / this.H, x0 = rightEdge + Math.max(8, (sideR - 0.8 * HR) * 0.55), y0 = h - 0.8 * HR;
      this.R.style.transform = 'translate(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px) scale(' + kr.toFixed(4) + ')';
      // the control-room window high on the wall, under the band; no room for it over the announcer, no window
      // (a tall window over a big announcer shrinks the window, it never drops it on his head)
      const bY = (top + avail * 0.05 - y0) / kr; const sb = Math.min(1, (-bY - 0.06 * this.H) / (0.62 * this.H)); const fits = sb >= 0.55;
      Object.assign(this.booth.style, { display: fits ? '' : 'none', transformOrigin: '0 0', transform: 'translate(' + (-0.1 * this.H).toFixed(1) + 'px,' + bY.toFixed(1) + 'px) scale(' + sb.toFixed(4) + ')' });
    }
  }
  /** per frame: who is lit, and whether a stray noise just threw the arms up (class changes only) */
  update(board: any, now: number) {
    if (!this.shown || !board) { for (const f of this.figs) if (f.v) { f.v = ''; Cast.mouth(f); } return; }
    const ln = board.line; const who = ln && ln.age < ln.len + 0.4 ? PART[String(ln.who).toUpperCase()] ?? '' : '';
    const res = board.result; if (res && res.kind === 'wrong' && res.age < 0.5 && this.lastWrong !== Math.round(now - res.age)) { this.lastWrong = Math.round(now - res.age); this.startleT = now; }
    const ev = board.event; if (ev && ev.kind === 'chaos' && ev.age < 0.5 && this.lastChaos !== ev.title) { this.lastChaos = ev.title; this.startleT = now; }
    if (!ev || ev.kind !== 'chaos') this.lastChaos = '';
    const st = now - this.startleT < 1.9;
    // the speaker's mouth takes each word's syllables in turn (the words' start times from the voice's alignment)
    const vz = who ? Cast.viseme(ln) : '';
    for (const f of this.figs) { const o = f.id === who ? vz : ''; if (o !== f.v) { f.v = o; Cast.mouth(f); } }
    const clap = (res && res.kind === 'hit' && res.age < 2.4) || (ev && ev.kind === 'good' && ev.age < 2.4);
    const key = who + (st ? '!' : '') + (clap ? '+' : '');
    if (key === this.stKey) return; this.stKey = key;
    this.root.classList.toggle('startle', st);
    for (const f of this.figs) { const l = f.id === who; f.el.classList.toggle('lit', l); if (l !== f.lit) { f.lit = l; tone(f.cv, l); } }
    const bl = who === 'director'; this.booth.classList.toggle('lit', bl); if (this.bk && bl !== this.bkLit) { this.bkLit = bl; tone([this.bk], bl, 0.3); }
    this.sign.classList.toggle('on', !!clap);
  }
  /** the mouth's shape: '' shut (the painted lips show), M lips pressed, A wide open, O round, E wide with the teeth showing */
  private static mouth(f: Fig) {
    const s = f.mouth.style, v = f.v;
    s.transform = v === 'A' ? 'scale(1,1.15)' : v === 'O' ? 'scale(.6,.95)' : v === 'E' ? 'scale(1.15,.55)' : v === 'M' ? 'scale(.85,.2)' : 'scaleY(.12)';
    s.opacity = v ? '1' : '0'; s.borderRadius = v === 'O' ? '50%' : v === 'E' ? '40% 40% 50% 50%' : '50% 50% 48% 48%';
    s.background = v === 'E' ? 'linear-gradient(#f1e8d4 0 34%, transparent 34%), radial-gradient(ellipse at 50% 72%, #b44a33 0 26%, #3a0f08 64%)' : v === 'M' ? '#5a1e12' : 'radial-gradient(ellipse at 50% 72%, #b44a33 0 26%, #3a0f08 64%)';
    f.mouth.dataset.v = v; f.mouth.classList.toggle('o', v === 'A' || v === 'O' || v === 'E');
  }
  /** a word's syllables as mouth shapes, from its spelling: each vowel group by its first vowel (a: A, o u: O, e i y: E),
   *  m b p press the lips (M), a leading w rounds them; a silent final e is dropped */
  static sylls(word: string): string[] {
    let w = word.toLowerCase().replace(/[^a-z]/g, ''); if (w.length > 3 && /[^aeiouy]e$/.test(w)) w = w.slice(0, -1);
    const out: string[] = []; let prevV = false;
    for (let i = 0; i < w.length; i++) {
      const c = w[i], vow = 'aeiouy'.includes(c) && !(c === 'y' && i === 0);
      if (vow) { if (!prevV) out.push(c === 'a' ? 'A' : c === 'o' || c === 'u' ? 'O' : 'E'); }
      else if ('mbp'.includes(c)) { if (out[out.length - 1] !== 'M') out.push('M'); }
      else if (c === 'w' && i === 0) out.push('O');
      prevV = vow;
    }
    return out.length ? out : ['E'];
  }
  /** this frame's shape: within a word (from its start to the next word's start, or its own end when known) its syllables
   *  take equal turns, each closing a little at its end so a run of one shape still moves; shut between words */
  static viseme(ln: { words?: number[]; ends?: number[]; age: number; len: number; text?: string } | null): string {
    const W = ln?.words; if (!ln || !W || !W.length) return ''; const a = ln.age; if (a < W[0] || a > ln.len + 0.1) return '';
    let i = W.length - 1; while (i > 0 && W[i] > a) i--;
    const end = ln.ends?.[i] ?? (i + 1 < W.length ? W[i + 1] - 0.05 : Math.min(ln.len, W[i] + 0.45));
    if (a >= end) return '';
    const word = String(ln.text || '').split(/\s+/).filter(Boolean)[i] || 'ah';
    const ts = Cast.sylls(word), u = (a - W[i]) / Math.max(0.06, end - W[i]) * ts.length, j = Math.min(ts.length - 1, Math.floor(u)), fr = u - j;
    return fr > 0.8 && ts[j] !== 'M' && j < ts.length - 1 ? 'M' : ts[j];
  }
  destroy() { this.root.remove(); }
}
