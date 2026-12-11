// Bumper '36: boot, input, quality tiers and the frame loop.
import './style.css';
import { loadFonts } from './render/fonts.ts';
import { buildTable } from './sim/table.ts';
import { TableView, type Tier, type ViewState } from './render/scene.ts';
import { Game, type Episode, type Result } from './game/game.ts';
import { AudioEngine } from './game/audio.ts';
import { EP2_PROPS } from './game/props.ts';
import EP2 from './data/episode2.json';
import { UI, buildDom, showGallery } from './ui/ui.ts';
import * as platform from './platform.ts';

const root = document.getElementById('root')!;
buildDom(root);
const canvas = document.getElementById('table') as HTMLCanvasElement;
const q = new URLSearchParams(location.search);

function pickTier(): Tier {
  const t = q.get('tier'); if (t === 'high' || t === 'mid' || t === 'low') return t;
  try {
    const c = document.createElement('canvas'); const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info'); const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    (window as any).__gpu = r;
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r)) return 'low';
    if (/intel|mali|adreno|powervr|apple gpu|videocore/i.test(r) && !/\barc\b/i.test(r)) return 'mid';
    return 'high';
  } catch { return 'mid'; }
}

const audio = new AudioEngine();
const ui = new UI();
const ep = EP2 as unknown as Episode;
let tier = pickTier();
let view: TableView; let game: Game; let state: 'title' | 'play' | 'paper' = 'title'; let paused = false;
const v = { balls: [], flip: [0, 0], plunger: 0, lamps: new Map(), flash: new Map(), cueId: null, cuePulse: 0, cow: null, horse: null, truck: null, gateOpen: 0, storm: 0, lightning: 0, lightsOut: 0, shake: 0, attract: true, t: 0, backglassW: 0 } as unknown as ViewState;
const muteUI = { enabled: false } as any;

function bgWidth() { return Math.round(Math.min(420, Math.max(250, innerWidth * 0.22))); }
function resize() {
  // portrait (phones): the backglass is a band across the top and the table fills the rest
  const w = innerWidth, h = innerHeight, portrait = h > w * 1.15, bw = portrait ? 0 : bgWidth(), bh = portrait ? Math.round(Math.min(h * 0.3, 330)) : 0;
  const de = document.documentElement; de.classList.toggle('portrait', portrait);
  de.style.setProperty('--bgw', (portrait ? w : bw) + 'px'); de.style.setProperty('--bgh', bh + 'px');
  de.style.setProperty('--ts', (portrait ? Math.min(bh / 300, w / 420) : Math.min(h / 900, bw / 330)).toFixed(3));
  v.backglassW = bw; view?.resize(w, h, bw, bh);
}

function attract() {
  ui.enabled = false; audio.tableOn(false);
  game = new Game(audio, ui, ep, EP2_PROPS, 7); game.startAttract();
  void muteUI;
}
function startShow() {
  if (state === 'play') return;
  audio.resume(); audio.tableOn(true);
  game?.dispose();
  document.getElementById('title')!.classList.add('hidden'); document.getElementById('paper')!.classList.add('hidden');
  closeOverlays();
  ui.enabled = true; ui.reset();
  game = new Game(audio, ui, ep, EP2_PROPS, (Math.random() * 1e9) | 0);
  if (q.has('bot')) game.bot = true;
  game.start(); state = 'play'; setPaused(false);
  platform.track('show_start', { tier });
}
ui.endedCb = (r: Result) => {
  state = 'paper';
  const board = platform.submitListeners(r.listeners, { ending: r.ending, clean: r.clean });
  ui.paper(r, board);
  document.getElementById('paper')!.classList.remove('hidden');
  platform.track('show_end', { listeners: r.listeners, ending: r.ending || 'clean' });
  document.getElementById('again')!.onclick = () => startShow();
  document.getElementById('pCred')!.onclick = () => openOverlay('credits');
};
function setPaused(p: boolean) {
  paused = p; if (game) game.paused = p && state === 'play';
  document.getElementById('pause')!.classList.toggle('hidden', !(p && state === 'play'));
  if (p) void audio.ctx.suspend(); else audio.resume();
  if (p && game) game.sim.flippers.forEach(f => (f.pressed = false));
}
function openOverlay(id: 'credits' | 'gallery') { if (id === 'gallery') showGallery(); document.getElementById(id)!.classList.remove('hidden'); }
function closeOverlays() { let any = false; for (const id of ['credits', 'gallery']) { const e = document.getElementById(id)!; if (!e.classList.contains('hidden')) { e.classList.add('hidden'); any = true; } } return any; }
platform.bind({ pause: p => { if (state === 'play') setPaused(p); }, mute: m => audio.setMuted(m || userMuted) });
let userMuted = false;

// ---------------- input ----------------
const LEFT = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']); const RIGHT = new Set(['Slash', 'ShiftRight', 'ArrowRight', 'NumpadDivide']);
addEventListener('keydown', e => {
  const c = e.code;
  if (LEFT.has(c) || RIGHT.has(c) || c === 'Space' || c === 'ArrowUp' || c === 'ArrowDown') e.preventDefault();
  if (e.repeat) return;
  if (c === 'Escape' && closeOverlays()) return;
  if (state === 'title') { if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); startShow(); } return; }
  if (state === 'paper') { if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); startShow(); } return; }
  if (c === 'KeyP' || c === 'Escape') { setPaused(!paused); return; }
  if (c === 'KeyN') { userMuted = !userMuted; audio.setMuted(userMuted); ui.banner(userMuted ? 'SOUND OFF' : 'SOUND ON', 'info'); return; }
  if (paused) return;
  if (LEFT.has(c)) game.flipper(0, true);
  else if (RIGHT.has(c)) game.flipper(1, true);
  else if (c === 'Space' || c === 'Enter' || c === 'ArrowDown') game.plunger(true);
  else if (c === 'KeyX') game.nudge(1);
  else if (c === 'KeyC') game.nudge(-1);
  else if (c === 'ArrowUp' || c === 'KeyB') game.nudge(0);
});
addEventListener('keyup', e => {
  if (state !== 'play') return; const c = e.code;
  if (LEFT.has(c)) game.flipper(0, false);
  else if (RIGHT.has(c)) game.flipper(1, false);
  else if (c === 'Space' || c === 'Enter' || c === 'ArrowDown') game.plunger(false);
});
addEventListener('blur', () => { if (state === 'play' && !paused) setPaused(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !paused) setPaused(true); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.getElementById('bg')!.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => {
  if (state !== 'play' || paused) return;
  if ((e.target as HTMLElement).closest('button, .ov')) return;
  if (e.button === 0) game.flipper(0, true); else if (e.button === 2) game.flipper(1, true);
});
addEventListener('mouseup', e => { if (state !== 'play') return; if (e.button === 0) game.flipper(0, false); else if (e.button === 2) game.flipper(1, false); });
// touch: left half / right half of the table flip, bottom right corner is the plunger
const touches = new Map<number, number>();
canvas.addEventListener('touchstart', e => {
  e.preventDefault(); if (state === 'title') { startShow(); return; } if (state !== 'play' || paused) return;
  const tw = innerWidth - v.backglassW;
  for (const t of Array.from(e.changedTouches)) { const k = t.clientX > tw * 0.82 && t.clientY > innerHeight * 0.7 ? 2 : t.clientX < tw / 2 ? 0 : 1; touches.set(t.identifier, k); if (k === 2) game.plunger(true); else game.flipper(k, true); }
}, { passive: false });
const tend = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) { const k = touches.get(t.identifier); touches.delete(t.identifier); if (k === 2) game?.plunger(false); else if (k != null) game?.flipper(k, false); } };
canvas.addEventListener('touchend', tend); canvas.addEventListener('touchcancel', tend);
document.getElementById('title')!.addEventListener('click', e => { if ((e.target as HTMLElement).closest('#tEnd, #tCred')) return; startShow(); });
document.getElementById('tEnd')!.onclick = () => openOverlay('gallery');
document.getElementById('tCred')!.onclick = () => openOverlay('credits');
document.getElementById('pQuit')!.onclick = () => { setPaused(false); game.signOffEarly(); };
for (const id of ['credits', 'gallery']) document.getElementById(id)!.addEventListener('click', () => document.getElementById(id)!.classList.add('hidden'));

// ---------------- quality: tier at start, then adapted on frame time ----------------
// the ladder prefers sharpness: drop effects (tier) before pixels, and never go below a readable floor
const PR_MAX: Record<Tier, number> = { high: 1.5, mid: 1, low: 0.85 }; const PR_MIN: Record<Tier, number> = { high: 1, mid: 0.75, low: 0.5 };
const soft = /swiftshader|llvmpipe|softpipe|software/i.test(String((window as any).__gpu || ''));
let pr = q.has('pr') ? Number(q.get('pr')) : soft ? 0.7 : Math.min(devicePixelRatio || 1, PR_MAX[tier]);
const noAdapt = q.has('pr') || q.has('noadapt'); const jsT = { upd: 0, ren: 0, n: 0 };
let ftAcc = 0, ftN = 0, slowFor = 0, adaptAfter = 2.5, ups = 0, fastFor = 0;
function adapt(dt: number) {
  if (noAdapt) return;
  if (adaptAfter > 0) { adaptAfter -= dt; return; }
  ftAcc += dt; ftN++;
  if (ftAcc < 0.5) return;
  const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
  if (avg > 0.0195) { slowFor += 0.5; fastFor = 0; } else { slowFor = 0; if (avg < 0.0135) fastFor += 0.5; else fastFor = 0; }
  if (slowFor >= 1.5) {
    slowFor = 0; adaptAfter = 1.5;
    if (tier === 'high') { tier = 'mid'; view.setTier(tier); pr = Math.min(pr, PR_MAX[tier]); view.setPixelRatio(pr); }
    else if (pr > PR_MIN[tier] + 0.01) { pr = Math.max(PR_MIN[tier], pr - 0.1); view.setPixelRatio(pr); }
    else if (tier === 'mid') { tier = 'low'; view.setTier(tier); pr = Math.min(Math.max(pr, PR_MIN.low), PR_MAX.low); view.setPixelRatio(pr); }
  } else if (fastFor >= 5 && ups < 2 && pr < Math.min(devicePixelRatio || 1, PR_MAX[tier])) { fastFor = 0; ups++; pr = Math.min(PR_MAX[tier], pr + 0.1); view.setPixelRatio(pr); }
  (window as any).__perf = { avg, pr, tier };
}

// ---------------- loop ----------------
let last = performance.now(); let frames = 0; const speed = Math.min(8, Math.max(0.25, Number(q.get('speed')) || 1));
function frame(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  const a = performance.now();
  if (!paused) { let rem = dt * speed; while (rem > 1e-6) { const s = Math.min(0.05, rem); game.update(s); rem -= s; } }
  const b = performance.now();
  game.view(v); v.cuePulse = 0.5 + 0.5 * Math.sin(now / 1000 * 7);
  view.render(v, paused ? 0 : dt);
  const c = performance.now(); jsT.upd += b - a; jsT.ren += c - b; jsT.n++;
  if (jsT.n >= 60) { (window as any).__js = { upd: +(jsT.upd / jsT.n).toFixed(2), ren: +(jsT.ren / jsT.n).toFixed(2) }; jsT.upd = jsT.ren = jsT.n = 0; }
  ui.tick(dt); adapt(dt);
  if (++frames === 2) { platform.ready(); (window as any).__ready = true; bootT.frame2 = performance.now(); (window as any).__boot = bootT; }
  requestAnimationFrame(frame);
}

const bootT: Record<string, number> = {};
async function boot() {
  bootT.start = performance.now();
  await loadFonts(); bootT.fonts = performance.now();
  view = new TableView(canvas, buildTable(), EP2_PROPS, tier); bootT.view = performance.now();
  view.setPixelRatio(pr);
  resize(); addEventListener('resize', resize);
  attract();
  requestAnimationFrame(t => { last = t; frame(t); });
  // warm the first lines and effects so the show starts without a gap
  for (const f of ['lines/KRL1', 'lines/KRL2', 'sfx/knock', 'sfx/coconuts', 'sfx/door_slam', 'music/theme_open']) void audio.load('audio/' + f + '.mp3');
}
// test hooks (headless checks drive the real game through these)
(window as any).__b36 = { get game() { return game; }, get view() { return view; }, get state() { return state; }, start: startShow, setPaused, get tier() { return tier; } };
void boot();
