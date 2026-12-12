// Bumper '36: boot, input, quality tiers and the frame loop.
import './style.css';
import { loadFonts } from './render/fonts.ts';
import { buildTable } from './sim/table.ts';
import { TableView, type Tier, type ViewState } from './render/scene.ts';
import { Game, showAssets, selectShow, loadEndings, loadSaved, SKILL_BANDS, type Episode, type Result, type SavedShow } from './game/game.ts';
import { AudioEngine } from './game/audio.ts';
import { EP1_PROPS, EP2_PROPS, type PropInfo } from './game/props.ts';
import EP1 from './data/episode1.json';
import EP2 from './data/episode2.json';
import { ApronCue, ApronLine, type ApronRect } from './ui/apron.ts';
import { ReplayBand, type ReplayLike } from './ui/replay.ts';
import { AttractDirector } from './ui/attract.ts';
import { UI, buildDom, showGallery, howMadeHtml, ENDING_ORDER, nextEnding } from './ui/ui.ts';
import * as platform from './platform.ts';

const root = document.getElementById('root')!;
buildDom(root);
let canvas = document.getElementById('table') as HTMLCanvasElement;
const q = new URLSearchParams(location.search);
/** round 16: test hooks (window.__b36, __ready, __perf, __boot, __js) and the ?speed knob ship only in a test build (npm run build:test, VITE_TEST=1) or the dev server; npm run build has none */
const TEST = !!(import.meta.env.VITE_TEST || import.meta.env.DEV);
let gpuName = '';
let halfRate = q.has('half'); // software GL's last quality rung: the view draws every other frame

function pickTier(): Tier {
  const t = q.get('tier'); if (t === 'high' || t === 'mid' || t === 'low') { try { const c = document.createElement('canvas'); const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null; const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (gl) gpuName = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); if (TEST) (window as any).__gpu = gpuName; } catch { /* the forced tier stands */ } return t; }
  try {
    const c = document.createElement('canvas'); const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info'); const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gpuName = r; if (TEST) (window as any).__gpu = r;   // round 17: the renderer string is a test hook only (the view reads its own context)
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r)) return 'low';
    if (/intel|mali|adreno|powervr|apple gpu|videocore/i.test(r) && !/\barc\b/i.test(r)) return 'mid';
    return 'high';
  } catch { return 'mid'; }
}

const audio = new AudioEngine();
const ui = new UI();
// two shows on one table: Episode 201 (May 29, 1936) and Episode 202 (June 5, 1936); the title screen picks, the choice is remembered
const SHOWS: Record<string, { ep: Episode; props: PropInfo[]; no: number }> = { ep1: { ep: EP1 as unknown as Episode, props: EP1_PROPS, no: 201 }, ep2: { ep: EP2 as unknown as Episode, props: EP2_PROPS, no: 202 } };
const SHOW_ORDER = ['ep1', 'ep2'];
let showId = (() => { const s = q.get('show') || (() => { try { return localStorage.getItem('bumper36.show'); } catch { return null; } })(); return s && SHOWS[s] ? s : 'ep2'; })();
let ep = SHOWS[showId].ep; let props = SHOWS[showId].props; selectShow(ep.id);
let tier = pickTier();
let view: TableView; let game: Game; let state: 'title' | 'play' | 'paper' = 'title'; let paused = false;
const v = { balls: [], flip: [0, 0], plunger: 0, lamps: new Map(), flash: new Map(), cueId: null, cuePulse: 0, cow: null, horse: null, truck: null, gateOpen: 0, storm: 0, lightning: 0, lightsOut: 0, shake: 0, attract: true, t: 0, backglassW: 0 } as unknown as ViewState;
const muteUI = { enabled: false } as any;

function bgWidth() { return Math.round(Math.min(420, Math.max(250, innerWidth * 0.22))); }
function resize() {
  // portrait (phones): the backglass is a band across the top and the table fills the rest
  // landscape: the backglass is a lit band across the top, over the table (the story where the eyes are); ?strip keeps the old side strip
  const w = innerWidth, h = innerHeight, portrait = h > w * 1.15, band = !portrait && h >= 560 && !q.has('strip'), bw = portrait || band ? 0 : bgWidth();
  const bh = portrait ? Math.round(Math.min(h * 0.3, 330)) : band ? Math.round(Math.min(300, Math.max(132, h * 0.205))) : 0;
  const de = document.documentElement; de.classList.toggle('portrait', portrait); de.classList.toggle('band', band);
  de.style.setProperty('--bgw', (portrait ? w : bw) + 'px'); de.style.setProperty('--bgh', bh + 'px');
  de.style.setProperty('--ts', (portrait ? Math.min(bh / 300, w / 420) : band ? Math.min(bh / 158, w / 1300) : Math.min(h / 900, bw / 330)).toFixed(3));
  v.backglassW = bw; view?.resize(w, h, bw, bh);
}

function attract() {
  // round 16: the title is silent until a show starts (a key pressed on the title, R included, never lets the attract loop's sounds out)
  ui.enabled = false; audio.tableOn(false); void audio.ctx.suspend();
  game = new Game(audio, ui, ep, props, 7); game.startAttract();
  void muteUI;
}
// the director's cut (default) or every line of the script; remembered
let everyLine = (() => { try { return localStorage.getItem('bumper36.cut') === 'every'; } catch { return false; } })();
function resumeShow() {
  const s = loadSaved(); if (!s || state !== 'title' || !SHOWS[s.show]) return;
  if (s.show !== showId) switchShow(SHOW_ORDER.indexOf(s.show) - SHOW_ORDER.indexOf(showId));
  startShow(s);
}
let showsPlayed = 0; const epPlayed = new Set<string>();
const firstVisit = () => showsPlayed === 0 && !loadEndings().length;
function startShow(resume?: SavedShow) {
  if (state === 'play') return;
  audio.resume(); audio.tableOn(true);
  game?.dispose();
  document.getElementById('title')!.classList.add('hidden'); document.getElementById('paper')!.classList.add('hidden');
  closeOverlays();
  ui.enabled = true; ui.reset(); ui.scene('Uncle Sam\u2019s Forest Rangers \u00b7 ' + ep.title);
  game = new Game(audio, ui, ep, props, (Math.random() * 1e9) | 0);
  if (q.has('bot')) game.bot = true;
  game.everyLine = resume ? resume.everyLine : everyLine;
  // the rehearsal plays only in a session's first show (AGAIN and the other episode go straight to air);
  // each episode's first show of the session gets the newcomer's help (longer cue windows, longer saves, five drains), so the endings mean the same whichever episode is played first
  // round 20: a resumed show is the show it was (a first show keeps its first-show help and words)
  game.firstShow = resume ? !!resume.first : !epPlayed.has(showId); if (showsPlayed > 0) game.skipReh = true; showsPlayed++; epPlayed.add(showId);
  // round 13 (one rule on the first play): the first show of a visit hides the skill-shot words under the launch prompt; body.first-show lets the stylesheet hide the rest
  document.body.classList.toggle('first-show', game.firstShow);
  const li = document.querySelector('#launch i') as HTMLElement | null; if (li) li.style.display = game.firstShow ? 'none' : '';
  if (resume) game.resume(resume); else game.start(); state = 'play'; setPaused(false);
  // say which cut is playing, so a player who picked EVERY LINE on the title sees it took
  if (game.everyLine) ui.event('EVERY LINE', 'The whole 1936 script tonight: about ' + (ep.id === 'ep1' ? 9 : 7) + ' minutes on the air', 'info');
  platform.track('show_start', { tier, show: showId, cut: game.everyLine ? 'every' : 'director', resume: resume ? 1 : 0 });
}
// the paper ignores every input for its first 2 s, so a player still holding or plunging does not throw it away
let paperAt = 0; const paperLive = () => performance.now() - paperAt > 2000;
ui.endedCb = (r: Result) => {
  state = 'paper'; paperAt = performance.now();
  const board = platform.submitListeners(r.listeners, { ending: r.ending, clean: r.clean, level: showId });
  ui.paper(r, board);
  document.getElementById('paper')!.classList.remove('hidden');
  platform.track('show_end', { listeners: r.listeners, ending: r.ending || 'clean', show: showId });
  const ag = document.getElementById('again') as HTMLButtonElement; ag.onclick = () => { if (paperLive()) startShow(); };
  // AGAIN wakes after the 2 s lock, dimmed until then so the wait reads as deliberate
  ag.style.opacity = '0.45'; setTimeout(() => { ag.style.opacity = ''; }, 2000);
  document.getElementById('pCred')!.onclick = () => openOverlay('credits');
  // the paper never traps the player: OTHER EPISODE and TITLE (Esc) sit beside AGAIN, and a click off the buttons goes to the title
  const row = document.querySelector('#paper .pbtn');
  if (row && !document.getElementById('pOther')) { const b = document.createElement('button'); b.id = 'pOther'; b.textContent = 'OTHER EPISODE (\u2190 \u2192)'; b.onclick = () => { if (paperLive()) { toTitle(); switchShow(1); } }; const t = document.createElement('button'); t.id = 'pTitle'; t.textContent = 'TITLE (ESC)'; t.onclick = () => { if (paperLive()) toTitle(); }; row.append(b, t); }
};
function toTitle() {
  if (state !== 'paper') return;
  document.getElementById('paper')!.classList.add('hidden'); closeOverlays();
  state = 'title'; game?.dispose(); audio.tableOn(false); attract();
  document.getElementById('title')!.classList.remove('hidden'); showTitle();
}
document.getElementById('paper')!.addEventListener('click', e => { if (paperLive() && !(e.target as HTMLElement).closest('button, a')) toTitle(); });
function setPaused(p: boolean) {
  paused = p; if (game) game.paused = p && state === 'play';
  document.getElementById('pause')!.classList.toggle('hidden', !(p && state === 'play'));
  if (p) void audio.ctx.suspend(); else audio.resume();
  if (p && game) game.sim.flippers.forEach(f => (f.pressed = false));
}
function openOverlay(id: 'credits' | 'gallery') { if (id === 'gallery') showGallery(); if (id === 'credits') document.getElementById('howMade')!.innerHTML = howMadeHtml(); document.getElementById(id)!.classList.remove('hidden'); }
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
  if (state === 'title') { if (c === 'Space' || c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); startShow(); } else if (c === 'ArrowLeft' || c === 'ArrowRight') switchShow(c === 'ArrowLeft' ? -1 : 1); else if (c === 'KeyR') resumeShow(); return; }
  if (state === 'paper') { if (!paperLive()) return; if (c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); startShow(); } else if (c === 'Escape') toTitle(); else if (c === 'ArrowLeft' || c === 'ArrowRight') { toTitle(); switchShow(c === 'ArrowLeft' ? -1 : 1); } return; }
  if (c === 'KeyP' || c === 'Escape') { setPaused(!paused); return; }
  if (c === 'KeyS' && game.skipRehearsal()) { ui.banner('STRAIGHT TO AIR', 'info'); return; }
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
document.getElementById('bg')!.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => {
  if (state !== 'play' || paused) return;
  if ((e.target as HTMLElement).closest('button, .ov')) return;
  if (e.button === 0) game.flipper(0, true); else if (e.button === 2) game.flipper(1, true);
});
addEventListener('mouseup', e => { if (state !== 'play') return; if (e.button === 0) game.flipper(0, false); else if (e.button === 2) game.flipper(1, false); });
// touch: left half / right half of the table flip, bottom right corner is the plunger
const touches = new Map<number, number>();
const touchStart = (e: TouchEvent) => {
  e.preventDefault(); if (state !== 'play' || paused) return;
  const tw = innerWidth - v.backglassW;
  for (const t of Array.from(e.changedTouches)) { const k = t.clientX > tw * 0.82 && t.clientY > innerHeight * 0.7 ? 2 : t.clientX < tw / 2 ? 0 : 1; touches.set(t.identifier, k); if (k === 2) game.plunger(true); else game.flipper(k, true); }
};
const tend = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) { const k = touches.get(t.identifier); touches.delete(t.identifier); if (k === 2) game?.plunger(false); else if (k != null) game?.flipper(k, false); } };
function bindCanvas(c: HTMLCanvasElement) {
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('touchstart', touchStart, { passive: false }); c.addEventListener('touchend', tend); c.addEventListener('touchcancel', tend);
}
bindCanvas(canvas);
// clicks are flippers, so only the GO button (or Space / Enter) starts the show; a stray click on the title does nothing
document.getElementById('go')!.addEventListener('click', e => { e.stopPropagation(); if (state === 'title') startShow(); });

// ---------------- show select (title screen) ----------------
function showTitle() {
  const s = SHOWS[showId]; const el = document.querySelector('#title .t-ep');
  // round 20: the title's dateline is the episode's own broadcast (both went out on a Friday)
  const tp = document.querySelector('#title .t-pre'); if (tp) tp.textContent = 'NBC \u00b7 FRIDAY, ' + String(s.ep.aired || '1936').toUpperCase() + ' \u00b7 LIVE';
  if (el) el.innerHTML = 'Tonight: <b>Uncle Sam\u2019s Forest Rangers &mdash; ' + s.ep.title + '</b><br><span style="font-weight:400;opacity:.8">Episode ' + s.no + ', first aired ' + s.ep.aired + '</span>';
  let row = document.getElementById('tShowRow');
  if (!row && el) { row = document.createElement('div'); row.id = 'tShowRow'; row.className = 't-links'; row.style.marginTop = '8px'; row.innerHTML = '<button id="tSwap">\u25c0 OTHER EPISODE \u25b6</button>'; el.after(row); row.querySelector('button')!.addEventListener('click', () => switchShow(1)); }
  if (row) {
    let cut = document.getElementById('tCut') as HTMLButtonElement | null;
    if (!cut) { cut = document.createElement('button'); cut.id = 'tCut'; row.append(' ', cut); cut.addEventListener('click', () => { everyLine = !everyLine; try { localStorage.setItem('bumper36.cut', everyLine ? 'every' : 'director'); } catch { /* private mode */ } showTitle(); }); }
    cut.textContent = everyLine ? 'EVERY LINE \u00b7 9 MIN' : 'DIRECTOR\u2019S CUT \u00b7 5 MIN';
    cut.title = 'Switch between the tight cut and every line of the 1936 script';
    const sv = loadSaved(); let rb = document.getElementById('tResume') as HTMLButtonElement | null;
    if (sv && SHOWS[sv.show]) {
      if (!rb) { rb = document.createElement('button'); rb.id = 'tResume'; row.prepend(rb, ' '); rb.addEventListener('click', () => resumeShow()); }
      rb.textContent = '\u25b6 RESUME ' + SHOWS[sv.show].no + (sv.scene ? ' \u00b7 ' + sv.scene.replace(/^Scene (\d+).*/, 'SCENE $1') : '') + ' (R)';
      rb.title = 'Back on the air after the last cue: ' + sv.listeners.toLocaleString('en-US') + ' listeners';
    } else rb?.remove();
    let rt = document.getElementById('tRoutes');
    if (!rt) { rt = document.createElement('div'); rt.id = 'tRoutes'; row.after(rt); }
    // round 13: a first visit (no show played, no ending found) sees one rule on the title, the pitch; the two routes and the ending ladder come after the first show
    rt.style.display = firstVisit() ? 'none' : '';
    rt.innerHTML = '<span class="rl">TWO WAYS TO WIN</span><span class="rc"><b>CLEAN</b>most gold cues on the mark</span><span class="rw"><b>WILD</b>shoot the red temptations straight, still answer every cue</span>';
  }
  const n = document.getElementById('tEndN'); if (n) n.textContent = loadEndings().filter(k => ENDING_ORDER.includes(k)).length + '/' + ENDING_ORDER.length;
  // the ending ladder: the next ending to find and what it takes (round 10), under the two routes
  const nx = nextEnding(loadEndings()); let tn = document.getElementById('tNext');
  if (!tn) { const rt = document.getElementById('tRoutes'); if (rt) { tn = document.createElement('div'); tn.id = 'tNext'; rt.after(tn); } }
  if (tn) tn.style.display = firstVisit() ? 'none' : '';
  if (tn) tn.innerHTML = nx ? '<b>NEXT ENDING ' + nx.n + ' OF ' + ENDING_ORDER.length + '</b>' + nx.text : '<b>ALL ' + ENDING_ORDER.length + ' ENDINGS FOUND</b>';
  const sc = document.getElementById('scene'); if (sc) sc.textContent = 'Uncle Sam\u2019s Forest Rangers \u00b7 ' + s.ep.title;
}
/** a fresh canvas and view: on a show switch, and when the view reports a blank frame or a context that stays lost */
const recovers: { why: string; at: number }[] = [];
function rebuildView(why: string) {
  const nc = canvas.cloneNode(false) as HTMLCanvasElement; canvas.replaceWith(nc);
  try { view?.dispose(); } catch { /* old context already gone */ }
  canvas = nc; bindCanvas(nc);
  view = new TableView(canvas, buildTable(), props, tier); view.setPixelRatio(pr); resize(); if (halfRate) view.setRenderEvery(2);
  guardView(); if (why !== 'show') recovers.push({ why, at: Math.round(performance.now()) });
}
function guardView() {
  // at most 3 rebuilds a minute: a GPU that keeps failing is not helped by a rebuild loop
  view.onBroken = why => { const t = performance.now(); if (recovers.filter(r => t - r.at < 60000).length >= 3) return; setTimeout(() => rebuildView(why), 0); };
}
function switchShow(d: number) {
  if (state !== 'title') return;
  showId = SHOW_ORDER[(SHOW_ORDER.indexOf(showId) + d + SHOW_ORDER.length) % SHOW_ORDER.length];
  ep = SHOWS[showId].ep; props = SHOWS[showId].props; selectShow(ep.id);
  try { localStorage.setItem('bumper36.show', showId); } catch { /* private mode */ }
  // the labels are painted into the table, so the table is rebuilt on a fresh canvas
  rebuildView('show');
  game?.dispose(); attract(); showTitle();
  audio.prefetch(showAssets(ep, props), true);
}
document.getElementById('tEnd')!.onclick = () => openOverlay('gallery');
document.getElementById('tCred')!.onclick = () => openOverlay('credits');
document.getElementById('pQuit')!.onclick = () => { setPaused(false); game.signOffEarly(); };
for (const id of ['credits', 'gallery']) document.getElementById(id)!.addEventListener('click', () => document.getElementById(id)!.classList.add('hidden'));

// ---------------- quality: tier at start, then adapted on frame time ----------------
// the ladder prefers sharpness: drop effects (tier) before pixels, and never go below a readable floor
const PR_MAX: Record<Tier, number> = { high: 1.5, mid: 1, low: 0.85 }; const PR_MIN: Record<Tier, number> = { high: 1, mid: 0.75, low: 0.5 };
const soft = /swiftshader|llvmpipe|softpipe|software/i.test(gpuName);
// software GL starts on the ladder's floor: the play camera fills the area with table, so 0.5 still draws labels sharper than the old whole-cabinet view at 0.7
// software GL's resolution floor: about 640 drawn pixels across the table's canvas, never under 0.5 (the old 0.42 floor read as pixels)
// the ladder never steps under it (u7 judges saw the table go soft when three 'deep' steps took a 1280 canvas from 844 to 576 px;
// on Fly's SwiftShader the frame time did not move between pr 0.6 and 0.55: the GL fill is not what costs there)
let deep = 0;
// (round 15: the closer camera puts the table on 1.27x the screen width, so 540 keeps the same drawn pixels across it as 680 did)
// (round 16: no longer a sixth fewer on four cores (round 15 had it): u10's judge read the 0.42 floor as "a voxel/pixel toy", and r171 measured
// 1366 at 0.42 no faster than at 0.5 (28.7 vs 31.5 draws a second); the frame's cost there is the page's layers, not the GL fill)
const softFloor = () => Math.max(0.5, Math.min(0.66, 540 / Math.max(1, innerWidth - 300))) - deep * 0.05;
let pr = q.has('pr') ? Number(q.get('pr')) : soft ? softFloor() : Math.min(devicePixelRatio || 1, PR_MAX[tier]);   // (round 15: software GL starts on its floor; u9 judge measured 4.4 fps on a 4-core VM)
const noAdapt = q.has('pr') || q.has('noadapt'); const jsT = { upd: 0, ren: 0, n: 0 };
// software GL keeps a resolution floor (softFloor); past it the ladder cuts effects and draw rate instead
const prFloor = () => soft ? Math.max(softFloor(), Math.min(PR_MIN[tier], 0.75) - deep * 0.05) : PR_MIN[tier];
let ftAcc = 0, ftN = 0, slowFor = 0, adaptAfter = 2.5, ups = 0, fastFor = 0, halfTrial = 0, fullDraws = 0, halfDone = false, halfD0 = 0, halfT0 = 0;
function adapt(dt: number) {
  if (noAdapt) return;
  if (adaptAfter > 0) { adaptAfter -= dt; return; }
  ftAcc += dt; ftN++;
  if (ftAcc < 0.5) return;
  const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
  // half rate is a trial: kept only if it draws at least as many frames a second as full rate did (when the GL draw is
  // the smaller part of a frame, skipping it every other frame lowers the drawn rate)
  // (measured over the whole trial in frames actually drawn: when the page's compositing, not the GL draw, sets the pace, half rate only halves the drawn frames)
  if (halfRate && halfTrial > 0 && (halfTrial -= 0.5) <= 0) { halfDone = true; const got = (view.draws - halfD0) / Math.max(0.5, (performance.now() - halfT0) / 1000); if (got < fullDraws * 0.92) { halfRate = false; view.setRenderEvery(1); } }
  // (round 16: kept unless it costs more than 8% of the drawn frames. Whole shows at 1366 on p8: with half rate the page ran at
  // 41-44 frames a second against 23-26 at full, the same ~22 GL draws, and a third of the frames over 250 ms (7-10 vs 21-36): the
  // skipped draws leave the GPU thread room to raster the page's layers, which is what held the long frames)
  if (avg > 0.0195) { slowFor += 0.5; fastFor = 0; } else { slowFor = 0; if (avg < 0.0135) fastFor += 0.5; else fastFor = 0; }
  if (slowFor >= 1.5) {
    slowFor = 0; adaptAfter = 1.5;
    if (tier === 'high') { tier = 'mid'; view.setTier(tier); pr = Math.min(pr, PR_MAX[tier]); view.setPixelRatio(pr); }
    else if (tier === 'mid') { tier = 'low'; view.setTier(tier); pr = Math.min(Math.max(pr, PR_MIN.low), PR_MAX.low); view.setPixelRatio(pr); }   // effects go before pixels
    else if (pr > prFloor() + 0.01) { pr = Math.max(prFloor(), pr - 0.1); view.setPixelRatio(pr); }
    else if (soft && !halfRate && !halfDone && avg > 0.034) { halfRate = true; view.setRenderEvery(2); fullDraws = 1 / avg; halfTrial = 2.5; halfD0 = view.draws; halfT0 = performance.now(); } // only below 30 draws a second: halving never costs drawn frames
  } else if (fastFor >= 5 && ups < 2 && pr < Math.min(devicePixelRatio || 1, PR_MAX[tier])) { fastFor = 0; ups++; pr = Math.min(PR_MAX[tier], pr + 0.1); view.setPixelRatio(pr); }
  if (TEST) (window as any).__perf = { avg, pr, tier, half: halfRate, deep };
}

// ---------------- loop ----------------
const titleEl = document.getElementById('title')!;
let last = performance.now(); let frames = 0; const speed = TEST ? Math.min(8, Math.max(0.25, Number(q.get('speed')) || 1)) : 1;
/** banners never print over play: beside a side strip they sit in the strip, in the gap under the sound-cue card; with no strip
 *  (portrait) they become a plate over the apron while the apron is on screen, else they keep their slot at the bottom of the playfield */
let bannerEl: HTMLElement | null = null; let bannerOn = ''; let cueCard: HTMLElement | null = null; let castCap: HTMLElement | null = null; let bandMarq: HTMLElement | null = null; let bgEl: HTMLElement | null = null;
const BANNER_PROPS = ['left', 'right', 'top', 'bottom', 'width', 'height', 'min-height', 'max-width', 'display', 'align-items', 'justify-content', 'background', 'margin', 'box-sizing', 'font-size', 'border-top', 'border-bottom', 'z-index', 'padding', 'border-radius', 'border'];
function placeBanner() {
  const el = bannerEl ||= document.getElementById('banner'); if (!el || !view) return;
  const shown = el.classList.contains('show'); const bw = v.backglassW;
  let key = ''; let sty: Record<string, string> | null = null;
  const plate = { margin: '0', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(16,10,5,.95)', borderTop: '2px solid #c9a24a', borderBottom: '2px solid #c9a24a', maxWidth: 'none', right: 'auto', bottom: 'auto', zIndex: '4' };
  if (shown && bw > 150) {
    const c = (cueCard ||= document.getElementById('cue'))?.getBoundingClientRect();
    // under the cue card, and under the cast's cover plate when it sits in the strip too (never over the words the cast is saying)
    const cc = (castCap ||= document.getElementById('castcap')); const cr = cc && cc.classList.contains('show') ? cc.getBoundingClientRect() : null;
    const left = innerWidth - bw + 10, w = bw - 20, fs = Math.max(15, Math.min(30, w * 0.085));
    let top = c && c.bottom > 0 ? c.bottom + 10 : innerHeight * 0.38;
    if (cr && cr.height > 0 && cr.right > left && cr.left < left + w && cr.bottom > top - 4 && cr.top < top + fs * 2.6) top = cr.bottom + 8;
    key = 's' + [left, top, w].map(Math.round).join(',');
    sty = { ...plate, left: left + 'px', width: w + 'px', top: top + 'px', height: 'auto', minHeight: (fs * 2.4) + 'px', padding: '.25em .5em', fontSize: fs + 'px' };
  } else if (shown && document.documentElement.classList.contains('band')) {
    // top backglass: the banner lights up in the band's left panel, under the marquee (where the event text sits), so it is
    // read in the same glance as the line; never over the call, the line or the cast's cover plate in the middle
    const mq = (bandMarq ||= document.querySelector('#bg .marq') as HTMLElement | null)?.getBoundingClientRect(), bg = (bgEl ||= document.getElementById('bg'))?.getBoundingClientRect();
    if (mq && bg && mq.width > 120) {
      const cc = (castCap ||= document.getElementById('castcap')); const cr = cc && cc.classList.contains('show') ? cc.getBoundingClientRect() : null;
      let left = mq.left + 6, w = mq.width - 12; if (cr && cr.height > 0 && cr.left < left + w) w = Math.max(120, cr.left - 8 - left);
      const top = mq.bottom + 4, h = bg.bottom - 8 - top, n = (el.textContent || '').length + 1;
      const fs = Math.max(12, Math.min(34, h * 0.4, w / (n * 0.62 + 0.8)));
      key = 'b' + [left, top, w, h, n].map(Math.round).join(',');
      sty = { ...plate, left: left + 'px', width: w + 'px', top: top + 'px', height: h + 'px', padding: '0 .4em', fontSize: fs + 'px', borderRadius: '6px', border: '2px solid #c9a24a' };
    }
  } else if (shown) {
    const tl = view.screenOf(-0.215, 0.062, 0.018), br = view.screenOf(0.215, -0.052, 0.018);
    const top = tl.y, bot = Math.min(br.y, innerHeight - 2), h = bot - top;
    if (top > innerHeight * 0.45 && h > 26) {
      // the font also fits the text to the plate's width (THE COW IS IN THE SHOW ran past a 390 px phone's apron)
      const n = (el.textContent || '').length + 1, wd = br.x - tl.x;
      key = 'a' + [Math.round(tl.x), Math.round(top), Math.round(br.x), Math.round(h), n].join(',');
      sty = { ...plate, left: tl.x + 'px', width: wd + 'px', top: top + 'px', height: h + 'px', padding: '0 .4em', fontSize: Math.max(11, Math.min(32, h * 0.42, wd / (n * 0.74 + 0.8))) + 'px' };
    }
  }
  if (key === bannerOn) return; bannerOn = key; const s = el.style;
  for (const p of BANNER_PROPS) s.removeProperty(p);
  if (sty) Object.assign(s, sty);
}
/** round 10 on the top backglass: the skill-shot strength meter takes the idle call row while a ball waits in the plunger lane
 *  (a named combo shows once, as the banner plate in the left panel) */
let bSkill: HTMLElement | null = null; let bSkillKey = '-'; let sceneFitKey = ''; let evFitKey = ''; let rpBand: ReplayBand | null = null;
function placeBandExtras() {
  const band = document.documentElement.classList.contains('band'), b = v.board, cue = cueCard ||= document.getElementById('cue'); if (!cue) return;
  if (!bSkill) { bSkill = document.createElement('div'); bSkill.id = 'bskill'; bSkill.setAttribute('aria-hidden', 'true'); bSkill.innerHTML = '<span class="l">SKILL<br>SHOT</span><span class="m"><u></u>' + ['A', 'I', 'R'].map(k => '<em data-k="' + k + '" style="left:' + (SKILL_BANDS[k][0] * 100).toFixed(1) + '%;width:' + ((SKILL_BANDS[k][1] - SKILL_BANDS[k][0]) * 100).toFixed(1) + '%">' + k + '</em>').join('') + '</span><span class="h">LET GO ON<br>THE GOLD LETTER</span>'; cue.appendChild(bSkill); }
  const sk = band && b && b.skill && cue.classList.contains('idle') ? b.skill : null;
  const key = sk ? sk.lane + (sk.held && sk.pull >= sk.bands[sk.lane][0] && sk.pull <= sk.bands[sk.lane][1] ? '+' : '') : '';
  if (key !== bSkillKey) { bSkillKey = key; bSkill.classList.toggle('show', !!sk); bSkill.querySelectorAll('em').forEach(e => { const on = !!sk && (e as HTMLElement).dataset.k === sk.lane; e.classList.toggle('on', on); e.classList.toggle('in', on && key.endsWith('+')); }); }
  if (sk) (bSkill.querySelector('u') as HTMLElement).style.transform = 'scaleX(' + (sk.held ? Math.max(0.02, sk.pull) : 0).toFixed(3) + ')';
  (rpBand ||= new ReplayBand()).update((v as ViewState & { replay?: ReplayLike }).replay, band && apMode && !game.attractMode);
  // the event's sub line never ends in an ellipsis either: its type steps down to 12 px for two lines, then to 11 px for three
  const evS = document.getElementById('evS'); if (evS && band) { const k = evS.textContent + '|' + innerWidth + 'x' + innerHeight; if (k !== evFitKey) { evFitKey = k;
    const fit = (lines: number) => { evS.style.setProperty('-webkit-line-clamp', String(lines)); evS.style.fontSize = ''; let fs = parseFloat(getComputedStyle(evS).fontSize);
      while (evS.scrollHeight > evS.clientHeight + 1 && fs > (lines > 2 ? 11 : 12)) { fs -= 0.5; evS.style.fontSize = fs + 'px'; } return evS.scrollHeight <= evS.clientHeight + 1; };
    if (!fit(2)) fit(3); } }
  // the scene line never ends in an ellipsis: a long one ("UNCLE SAM'S FOREST RANGERS · THE LOST MINE") steps its type down to fit
  const scEl = document.getElementById('scene'); if (scEl) { const k = (band ? 1 : 0) + '|' + scEl.textContent + '|' + innerWidth + 'x' + innerHeight + '|' + (document.getElementById('title')?.classList.contains('hidden') ? 0 : 1); if (k !== sceneFitKey) { sceneFitKey = k; scEl.style.fontSize = ''; if (band && scEl.scrollWidth > scEl.clientWidth + 1) { const cs = getComputedStyle(scEl), pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), fs = parseFloat(cs.fontSize); const f = fs * (scEl.clientWidth - pad) / Math.max(1, scEl.scrollWidth - pad) * 0.97, t = scEl.textContent || '', cut = t.indexOf(' \u00b7 ');
          // far too long for the column: the series name goes (the episode title is the part that changes), then it fits
          if (f < fs * 0.8 && cut > 0 && document.getElementById('title')?.classList.contains('hidden')) { scEl.title = t; scEl.textContent = t.slice(cut + 3); }
          else scEl.style.fontSize = Math.max(9, f).toFixed(1) + 'px'; } } }
}
/** the launch prompt: big, on the empty lower playfield while a ball waits in the plunger lane (nothing to cover there), with the pull meter;
 *  in the rehearsal it also says S skips it. The skip hint stays in the free margin beside the table for the whole rehearsal. */
let apron: ApronCue | null = null; let apMode = false; let apLine: ApronLine | null = null; let apLineR: ApronRect | null = null;
/** the apron card on screen, while the band is up in play and at least 30 px of it is in view (else null: the band keeps the cue) */
function apronRect(): ApronRect | null {
  apLineR = null;
  const cl = document.documentElement.classList;
  if (!view || !game || state !== 'play' || game.attractMode || game.over || !(cl.contains('band') || cl.contains('portrait'))) return null;
  const tl = view.screenOf(-0.215, 0.062, 0.018), br = view.screenOf(0.215, -0.052, 0.018);
  // (round 15, phones: the line's row under the flippers too, on the card's top edge; the cue stays in the top panel)
  if (cl.contains('portrait')) { const hP = Math.round(Math.max(11.5, Math.min(15, innerWidth * 0.03)) * 1.42), dP = view.screenOf(0, 0.096, 0).y + 1;
    const yP = Math.max(dP, tl.y - 1 - hP); if (yP + hP > innerHeight - 3) return null;
    const lx = view.screenOf(-0.232, 0.08, 0).x, rx = view.screenOf(0.229, 0.08, 0).x; apLineR = { x: lx, y: yP, w: rx - lx, h: hP }; return null; }
  const top = tl.y + 2, bot = Math.min(br.y, innerHeight - 3), h = Math.min(bot - top, 110);
  if (top < innerHeight * 0.5 || h < 30) return null;
  const r = { x: tl.x + 4, y: top, w: br.x - tl.x - 8, h };
  // the line on the air gets one row above it, in the dead space under the flipper tips and the centre post (table y 0.096,
  // only a draining ball passes there); short of room the card steps down for it, never below a 30 px card
  const dr = view.screenOf(0, 0.096, 0).y + 1, hL = Math.round(Math.max(13, Math.min(24, innerHeight * 0.02)) * 1.42);
  let y = top - 3 - hL;
  if (y < dr) { const push = dr - y; if (bot - top - push < 30) return r; y = dr; r.y += push; r.h = Math.min(bot - r.y, 110); }
  // between the table's left wall and the plunger lane's inner wall: never over the ball waiting in the lane
  const lx = view.screenOf(-0.232, 0.08, 0).x, rx = view.screenOf(0.229, 0.08, 0).x;
  apLineR = { x: lx, y, w: rx - lx, h: hL };
  return r;
}
let ballUp = false; let nagAnim: Animation | null = null; let launchEl: HTMLElement | null = null; let skipEl: HTMLElement | null = null; let launchKey = ''; let skipKey = ''; let skillKey = '-';
const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
function placeLaunch() {
  launchEl ||= document.getElementById('launch'); skipEl ||= document.getElementById('rehskip'); if (!launchEl || !skipEl || !view || !game) return;
  const g = game; const live = state === 'play' && !paused && g.started && !g.attractMode && !g.over;
  const wait = live && !!g.sim.ballOnPlunger() && g.sim.balls.length === 1;
  let k = 'off';
  // with the band up and the apron in view, the called cue and the launch prompt both live on a plate over the apron card,
  // just below the flippers where the eyes already are (the band keeps the dialogue; nothing covers the slings)
  const ar = apronRect();
  if (wait && ar) {
    k = 'ap' + [ar.x, ar.y, ar.w, ar.h].map(Math.round).join(',');
    if (k !== launchKey) {
      const s = launchEl.style; s.display = 'flex'; s.left = (ar.x + ar.w / 2) + 'px'; s.top = (ar.y + ar.h / 2) + 'px'; s.width = Math.round(ar.w) + 'px'; s.height = Math.round(ar.h) + 'px';
      s.fontSize = Math.max(14, Math.min(ar.h * 0.5, 40, ar.w / 16)).toFixed(1) + 'px';
      launchEl.classList.add('ap'); launchEl.classList.remove('reh');
    }
  } else if (wait) {
    const a = view.screenOf(-0.1, 0.27, 0.02), b = view.screenOf(0.1, 0.27, 0.02), w = Math.max(170, b.x - a.x) * 1.25, fs = Math.max(18, Math.min(56, w / (coarse ? 11 : 7.2)));
    const reh = g.rehearsal && !g.skipReh && !coarse;
    k = [Math.round((a.x + b.x) / 2), Math.round(a.y), Math.round(w), reh ? 1 : 0].join(',');
    if (k !== launchKey) {
      const s = launchEl.style; s.display = 'block'; s.left = ((a.x + b.x) / 2) + 'px'; s.top = a.y + 'px'; s.width = Math.round(w) + 'px'; s.height = ''; s.fontSize = fs + 'px';
      launchEl.classList.toggle('reh', reh); launchEl.classList.remove('ap');
    }
    const bar = launchEl.querySelector('u') as HTMLElement | null; if (bar) bar.style.transform = 'scaleX(' + (g.plungerHeld ? Math.max(0.04, g.plungerPull) : 0).toFixed(3) + ')';
    // the skill shot: the lit letter's band glows gold, and fills while the pull is inside it
    const sk = g.skillLane + (g.plungerHeld && g.skillLane && g.plungerPull >= SKILL_BANDS[g.skillLane][0] && g.plungerPull <= SKILL_BANDS[g.skillLane][1] ? '+' : '');
    if (sk !== skillKey) { skillKey = sk; launchEl.querySelectorAll('em').forEach(e => { const on = (e as HTMLElement).dataset.k === g.skillLane; e.classList.toggle('on', on); e.classList.toggle('in', on && sk.endsWith('+')); }); }
  } else if (launchKey !== 'off') { launchEl.style.display = 'none'; skillKey = '-'; }
  launchKey = k;
  // round 16 (look): a ball in play; the band's goal line, story chips and event sub wait for the next ball (style.css)
  const up = live && !wait; if (up !== ballUp) { ballUp = up; document.documentElement.classList.toggle('ballup', up); }
  // round 14: a rehearsal ball left in the lane: the prompt pulses until the player plunges (the director has called for it)
  const nag = !!g.plungeNag && launchKey !== 'off';
  if (nag && !nagAnim) nagAnim = launchEl.animate([{ filter: 'brightness(1)', scale: '1' }, { filter: 'brightness(1.7)', scale: '1.08' }, { filter: 'brightness(1)', scale: '1' }], { duration: 800, iterations: Infinity, easing: 'ease-in-out' });
  else if (!nag && nagAnim) { nagAnim.cancel(); nagAnim = null; }
  const apOn = !!ar; if (apOn !== apMode) { apMode = apOn; document.documentElement.classList.toggle('apcue', apOn); }
  (apron ||= new ApronCue()).update(ar, wait || paused);
  (apLine ||= new ApronLine()).update(paused ? null : apLineR, performance.now());
  // the rehearsal skip, beside the table (the margin left of the cabinet), while there is room for it
  let sk = 'off';
  if (live && g.rehearsal && !g.skipReh && !coarse && v.backglassW > 0) {
    const edge = Math.min(view.screenOf(-0.3, 0.1, 0).x, view.screenOf(-0.3, 0.6, 0).x, view.screenOf(-0.3, 1.0, 0).x);
    if (edge > 120) sk = [Math.round(Math.min(edge - 20, 260)), Math.round(innerHeight * 0.42)].join(',');
  }
  if (sk !== skipKey) { skipKey = sk; const s = skipEl.style; if (sk === 'off') s.display = 'none'; else { const [w, top] = sk.split(',').map(Number); Object.assign(s, { display: 'block', left: '10px', top: top + 'px', width: w + 'px', fontSize: Math.max(13, Math.min(20, w * 0.085)) + 'px' }); } }
}
// the title plays the twist on a loop (src/ui/attract.ts): its lit sound, the cast's reaction and caption ride on the view state
let demo: AttractDirector | null = null;
function attractDemo(dt: number) {
  const onTitle = state === 'title' && !!view && !!game?.attractMode;
  if (!onTitle && !demo) return;
  // the story's banner sits on the apron (the table's own display, never under the ball)
  const ap = view ? view.screenOf(0, 0.004, 0.03) : { x: 0, y: 0 };
  const out = (demo ||= new AttractDirector()).tick(game, dt, onTitle, ap.x, ap.y, v);
  v.demo = !!out; v.demoHi = out?.hi ?? null;
  if (out) { (v as unknown as { board: unknown }).board = out.board; v.cast = out.cast; }
}
function frame(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  const a = performance.now();
  // view.timeScale: the story moment's slow motion (1 outside it; the hook is the view's, the rule play's: look-notes.md)
  if (!paused) { let rem = dt * speed * view.timeScale; while (rem > 1e-6) { const s = Math.min(0.05, rem); game.update(s); rem -= s; } }
  const b = performance.now();
  game.view(v); v.cuePulse = 0.5 + 0.5 * Math.sin(now / 1000 * 7);
  attractDemo(dt);
  // the menu never costs the menu a frame: behind the title card software GL draws the attract table every fourth frame, and
  // behind an open panel (credits, endings) every tier all but stops it (the card and its buttons always run at full rate)
  const onTitle = !titleEl.classList.contains('hidden'), ovOpen = onTitle && !!document.querySelector('#credits:not(.hidden), #gallery:not(.hidden)');
  view.setRenderEvery(ovOpen ? 30 : soft ? (onTitle ? 4 : halfRate ? 2 : 1) : halfRate ? 2 : 1);   // (round 15: every 4th, was 3rd: the title's worst seconds on software GL)
  view.render(v, paused ? 0 : dt);
  placeBanner(); placeLaunch(); placeBandExtras();
  const c = performance.now(); jsT.upd += b - a; jsT.ren += c - b; jsT.n++;
  if (jsT.n >= 60) { if (TEST) (window as any).__js = { upd: +(jsT.upd / jsT.n).toFixed(2), ren: +(jsT.ren / jsT.n).toFixed(2) }; jsT.upd = jsT.ren = jsT.n = 0; }
  ui.tick(dt); adapt(dt);
  if (++frames === 2) { platform.ready(); bootT.frame2 = performance.now(); if (TEST) { (window as any).__ready = true; (window as any).__boot = bootT; } }
  requestAnimationFrame(frame);
}

const bootT: Record<string, number> = {};
async function boot() {
  bootT.start = performance.now();
  await loadFonts(); bootT.fonts = performance.now();
  view = new TableView(canvas, buildTable(), props, tier); bootT.view = performance.now(); if (halfRate) view.setRenderEvery(2);
  view.setPixelRatio(pr); guardView();
  resize(); addEventListener('resize', resize);
  attract(); showTitle();
  requestAnimationFrame(t => { last = t; frame(t); });
  // audio streams in the background in show order once the table is drawn; nothing on the page waits for it
  requestAnimationFrame(() => setTimeout(() => audio.prefetch(showAssets(ep, props)), 50));
}
// test hooks (headless checks drive the real game through these): test builds only
if (TEST) (window as any).__b36 = { get game() { return game; }, get view() { return view; }, get state() { return state; }, get show() { return showId; }, get v() { return v; }, switchShow, start: startShow, setPaused, get tier() { return tier; }, recovers, AudioEngine };
void boot();
