// Headless show runs: the real Game (rules, script, saves, kickbacks, bot) on a stubbed audio engine and UI,
// stepped at 60 Hz of game time, as fast as node goes. Line lengths come from the mp3 files on disk.
// node tools/show-sim.mjs [shows=20] [skill=aim|dumb|chaos|mixed|both|all] [episode=2|1|both]  (aim: clean-seeking, chaos: takes every lit temptation, dumb: late beginner, track: on-time flipping, curious: track that aims at a lit red on a third of the cues, flail: random flailing)
import { register } from 'node:module';
import fs from 'node:fs';
register(new URL('./json-loader.mjs', import.meta.url));
const { TABLE_OPTS } = await import('../src/sim/table.ts');
const { DEFAULT_PARAMS } = await import('../src/sim/physics.ts');
// a tuning variant: node tools/show-sim.mjs 6 aim 2 inf '{"table":{"sepX":0.198},"sim":{"slingKick":0.8},"game":{"saveStart":15}}'
const HEAT = { all: {}, quiet: {}, cross: {}, crossQuiet: {}, shows: 0 };
const TRACES = [];
// a variant: 'every' (every line), b64:<base64 JSON> (quotes do not survive drun), or plain JSON
const A6 = process.argv[6] || ''; const VAR = A6 === 'every' ? { game: { everyLine: true } } : A6.startsWith('b64:') ? JSON.parse(Buffer.from(A6.slice(4), 'base64').toString()) : JSON.parse(A6 || '{}'); Object.assign(TABLE_OPTS, VAR.table || {}); Object.assign(DEFAULT_PARAMS, VAR.sim || {});
const { Game } = await import('../src/game/game.ts');
const { checkPaper } = await import('./paper-check.mjs');
const { EP2_PROPS, EP1_PROPS } = await import('../src/game/props.ts');
/** SEED0 (env): first seed, for a fresh set of shows to check a rule on (runs file gets a -s<SEED0> suffix) */
const SEED0 = +(process.env.SEED0 || 1000);
const SHOWS = +(process.argv[2] || 20); const SKILL = process.argv[3] || 'both'; const EPS = process.argv[4] || '2'; const INF = process.argv[5] === 'inf';
globalThis.localStorage = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); } };

// mp3 duration by frame scan (MPEG-1/2 layer III)
const durCache = new Map();
function mp3Dur(path) {
  if (durCache.has(path)) return durCache.get(path);
  let d = null;
  try {
    const b = fs.readFileSync(path); let i = 0;
    if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127));
    const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
    let t = 0, n = 0;
    while (i + 4 < b.length) {
      if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
      const ver = (b[i + 1] >> 3) & 3, br = (b[i + 2] >> 4) & 15, sr = (b[i + 2] >> 2) & 3, pad = (b[i + 2] >> 1) & 1;
      if (ver === 1 || br === 0 || br === 15 || sr === 3) { i++; continue; }
      const rate = SR[ver][sr], kbps = (ver === 3 ? BR1 : BR2)[br], spf = ver === 3 ? 1152 : 576;
      const len = Math.floor((spf / 8) * kbps * 1000 / rate) + pad; if (len < 4) { i++; continue; }
      t += spf / rate; n++; i += len;
    }
    d = n ? t : null;
  } catch { d = null; }
  durCache.set(path, d); return d;
}
const noop = () => {};
// first audible sample of every line (tools/voice-proof.mjs decodes them in Chromium): [from 0, from the speech start]
const ONSETS = fs.existsSync('test-out/voice-proof.json') ? JSON.parse(fs.readFileSync('test-out/voice-proof.json', 'utf8')).onsets : null;
function mkAudio() {
  // the audio clock is the game clock here (the stub plays nothing); a voice line's first sample is its start plus the decoded onset
  const a = { voiceIv: [], musicIv: [], ctx: { currentTime: 0 }, muted: false, played: [], missing: [], get speaking() { const n = this.now; return this.voiceIv.some(x => x[0] <= n && n < x[1]); }, _v: 0, _g: null, get now() { return this._g ? this._g.gt : 0; } };
  a.load = async url => mp3Dur('public/' + url) == null ? null : {};
  a.play = async (url, bus, o = {}) => {
    const d = mp3Dur('public/' + url); if (d == null) { a.missing.push(url); return null; }
    const id = url.split('/').pop().replace(/\.mp3$/, ''); a.played.push(id + '.mp3');
    // a line played in pieces (segs: [start, length]) is on the air for the pieces' length, not the file's
    const len = o.segs ? o.segs.reduce((s, x) => s + x[1], 0) : d - (o.offset || 0);
    if (bus === 'voice') { a._v++; a.voiceIv.push([a.now, a.now + len]); }
    if (bus === 'music') a.musicIv.push([a.now, a.now + (o.loop ? 1e9 : len)]);
    const at = a.now, on = ONSETS?.[id]; const first = at + (bus === 'voice' && on ? (o.offset ? on[1] : on[0]) ?? 0 : 0);
    return { src: {}, gain: {}, dur: d - (o.offset || 0), ended: Promise.resolve(), at, first };
  };
  return new Proxy(a, { get(t, k) { return k in t ? t[k] : noop; } });
}
function mkUI(log, plog = []) {
  const u = { endedR: null };
  u.ended = r => { u.endedR = r; };
  // plog: what the player saw and heard, for the paper check (tools/paper-check.mjs)
  u.event = () => {}; u.banner = t => { log.push(t); plog.push({ k: 'banner', text: t }); };
  u.score = (lis, d, why) => plog.push({ k: 'score', lis, d, why }); u.line = (who, text, file, kind) => plog.push({ k: 'line', who, kind }); u.onAir = on => plog.push({ k: 'onair', on }); u.cue = c => plog.push({ k: 'cue', label: c ? c.label : null });
  return new Proxy(u, { get(t, k) { return k in t ? t[k] : noop; } });
}
async function runShow(seed, skill, epNo) {
  const ep = JSON.parse(fs.readFileSync('src/data/episode' + epNo + '.json', 'utf8'));
  const props = epNo === 1 ? EP1_PROPS : EP2_PROPS;
  const log = []; const plog = []; const audio = mkAudio(); const ui = mkUI(log, plog);
  const g = new Game(audio, ui, ep, props, seed); audio._g = g; g.bot = true; g.botSkill = skill === 'dumb' ? 'dumb' : skill === 'track' ? 'track' : skill === 'flail' ? 'flail' : skill === 'curious' ? 'curious' : skill === 'human' || skill === 'weak' ? 'human' : skill === 'judge' ? 'judge' : 'aim'; if (skill === 'human') g.botJitter = 0.1; if (skill === 'weak') { g.botJitter = 0.15; g.humLate = 0.05; g.humMiss = 0.15; } g.firstShow = true; g.botChaos = skill === 'chaos' || skill === 'curious' ? 1 : skill === 'human' || skill === 'weak' ? 0.33 : skill === 'mixed' ? 0.25 : 0;
  if (INF) g.ballsTotal = 99; Object.assign(g, VAR.game || {});
  // round 20: the game puts an event on screen only when no banner says it; the paper check reads every event the game sent
  g.onEvLog = (t, s) => { log.push(t); plog.push({ k: 'event', title: t, sub: s }); };
  const lisBy = {}; const addL = g.addListeners.bind(g); g.addListeners = (n, why) => { const before = g.listeners; addL(n, why); const d = g.listeners - before; if (d) { const k = (why || 'playfield').replace(/ \(.*$/, '').replace(/^ON CUE: .*/, 'ON CUE').replace(/^JACKPOT.*/, 'JACKPOT'); const kk = g.wizard ? 'CLOSING' : g.live ? k : 'pre'; lisBy[kk] = (lisBy[kk] || 0) + d; } };
  // a drain while tilted costs the drain but shows no dead-air notice: log it as the player sees it (the tilt, then the ball gone)
  const origOnDrain = g.onDrain.bind(g); g.onDrain = () => { if (g.tilted && g.live && !g.closing && !g.over && !g.sim.balls.length) plog.push({ k: 'tilt', drain: true }); origOnDrain(); };
  // comes-true on the air: a red put on the air (endCue 'wrong') or a multiball start; the bot's aimed shots at a lit red and what became of them
  const ctLog = []; const wrongAt = [];
  const oEnd = g.endCue.bind(g); g.endCue = (o, p, v) => { const c = g.active; if (c && !c.done && o === 'wrong' && g.live && !g.closing && !c.st.demo) { wrongAt.push([g.gt, p]); if (!ctLog.length || g.gt - ctLog[ctLog.length - 1] > 1) ctLog.push(g.gt); } oEnd(o, p, v); };
  const oMb = g.startMultiball.bind(g); g.startMultiball = (...x) => { if (g.live && !g.closing && (!ctLog.length || g.gt - ctLog[ctLog.length - 1] > 1)) ctLog.push(g.gt); return oMb(...x); };

  // round 14: moments a person would call unfair or confusing (tools/show-sim.mjs human): logged for every bot, read per show
  const OD = []; const od = (k, x = {}) => { if (g.live && !g.closing && !g.over) OD.push({ k, t: +g.gt.toFixed(1), ...x }); };
  const lastAim = () => g.botAims.length ? g.botAims[g.botAims.length - 1] : null;
  { const oDr = g.onDrain; g.onDrain = () => { const d0 = g.drains, su = g.saveUntil, inPlay = g.gt - g.launchAt, mb = g.multiball, cue = g.active && !g.active.done; oDr(); if (g.drains > d0) { if (inPlay < 6) od('drainSoonAfterLaunch', { inPlay: +inPlay.toFixed(1) }); if (g.gt - su >= 0 && g.gt - su < 2.5) od('drainJustAfterSaveEnded', { late: +(g.gt - su).toFixed(1) }); const a = lastAim(); if (a && g.gt - a[0] < 2.5) od('drainRightAfterAimedFlip', {}); if (cue) od('drainDuringCue', {}); } }; }
  { const oR = g.rattle.bind(g); g.rattle = (info, say) => { const a = lastAim(); if (g.live && a && a[2] && g.gt - a[0] < 3 && a[1] === info.prop) od('aimedAtRedOnlyRattled', { prop: info.prop, dt: +(g.gt - a[0]).toFixed(2), clean: g.shotClean ? 1 : 0, since: +(g.gt - g.flipShotT).toFixed(2), spd: +(+g.flipSpd).toFixed(2), held: +(+g.flipHeld).toFixed(2), bounced: g.bounced ? 1 : 0, touched: g.touched ? 1 : 0 }); else if (g.live) od('strayRattle', { prop: info.prop }); return oR(info, say); }; }
  { const oE = g.endCue; g.endCue = (o, p, v) => { const c = g.active; if (c && !c.done && g.live && !c.st.demo) { const a = lastAim(); if (o === 'wrong' && a && g.gt - a[0] < 3 && !a[2]) od('aimedAtCueSetOffRed', { prop: p, tgt: c.objId, dt: +(g.gt - a[0]).toFixed(2), way: g.objOfProp(p) ? (g.inTheWay(g.objOfProp(p).id, c.objId) ? 1 : 0) : -1, armed: c.armed.join(',') }); if (o === 'miss') { c._missT = g.gt; g._lastMiss = { t: g.gt, id: c.objId }; } } return oE(o, p, v); }; }
  { const oO = g.onObject.bind(g); g.onObject = (id, via) => { const m = g._lastMiss; if (m && m.id === id && g.gt - m.t < 1.5) { od('hitJustAfterClockRanOut', { id, late: +(g.gt - m.t).toFixed(2) }); g._lastMiss = null; } return oO(id, via); }; }
  const ST = { first: -1, toys: [], at: [], reh: [] }; { const oC = g.comeTrue.bind(g); g.comeTrue = (toy, label) => { if (!g.live && !g.attractMode && toy !== 'fire' && !g.flags.has(toy)) ST.reh.push(toy); if (g.live && !g.attractMode && toy !== 'fire' && !g.flags.has(toy)) { if (ST.first < 0) ST.first = +(g.gt - g.airT0).toFixed(1); ST.toys.push(toy); ST.at.push(+(g.gt - g.airT0).toFixed(1)); } return oC(toy, label); }; }
  { const oB = g.bnShow.bind(g); const bt = []; g.bnShow = (text, kind) => { bt.push([g.gt, text]); while (bt.length && g.gt - bt[0][0] > 10) bt.shift(); if (bt.length >= 5) { od('bannerFlood', { text, all: bt.map(([t, x]) => (t - bt[0][0]).toFixed(1) + ' ' + x).join(' | ') }); bt.length = 0; } if (/ RATTLES /.test(text) && g.live) od('rattleBanner', {}); return oB(text, kind); }; }
  // silence on the air: the longest stretch with no voice (and no music bridge) while live, and the longest while a cue waits for a shot
  const sil = { run: 0, max: 0, cueRun: 0, cueMax: 0, voiceOnlyRun: 0, voiceOnlyMax: 0, maxAt: 0 };
  g.start();
  const drains = { centre: 0, outL: 0, outR: 0, saved: 0 }; let lastOut = { L: -9, R: -9 }; const ring = [];
  const origStep = g.sim.step.bind(g.sim); let sc = 0;
  g.sim.step = dt => { origStep(dt); if (process.env.BOTLOG && sc % 120 === 0 && g.gt < +process.env.BOTLOG) { const b = g.sim.balls[0]; console.log('BL', g.gt.toFixed(2), g.bs.mode, g.bs.side, b ? [b.x, b.y, b.vx, b.vy].map(v => v.toFixed(3)).join(',') : '-', g.sim.flippers.map(f => f.pressed ? 1 : 0).join(''), g.active ? g.active.objId : ''); } if ((++sc & 7) === 0 && g.sim.balls.length === 1) { const b = g.sim.balls[0]; ring.push([+b.x.toFixed(4), +b.y.toFixed(4), g.sim.flippers[0].pressed ? 1 : 0, g.sim.flippers[1].pressed ? 1 : 0]); if (ring.length > 160) ring.shift(); } };
  const origDrain = g.sim.drainEvents.bind(g.sim);
  // fun audit (first FUN s of the show, game time): a second is eventful if a scoring hit, a lane or orbit, a live cue or a cast line happens in it
  const FUN = +(process.env.FUN || 180); const busy = new Uint8Array(FUN + 1); const act = new Uint8Array(FUN + 1); const stateAt = new Array(FUN + 1).fill('');
  const HITK = new Set(['bumper', 'target', 'sling', 'toy', 'postkick']);
  g.sim.drainEvents = () => { const ev = origDrain(); for (const e of ev) { const s = Math.floor(g.gt); if (s <= FUN && ((e.type === 'hit' && HITK.has(e.kind)) || (e.type === 'sensor' && (/^lane[AIR]$/.test(e.id) || e.id === 'orbitL' || e.id === 'gallop' || e.id === 'stepL' || e.id === 'stepR' || e.id === 'spin')))) busy[s] = act[s] = 1; }
    for (const e of ev) { if (e.type === 'sensor' && (e.id === 'outL' || e.id === 'outR') && e.dir < 0) lastOut[e.id[3]] = g.gt; if (e.type === 'drain' && g.live) { if (g.gt - lastOut.L < 2.5) drains.outL++; else if (g.gt - lastOut.R < 2.5) drains.outR++; else { drains.centre++; if (TRACES.length < 40) TRACES.push(ring.slice(-150)); } } } return ev; };
  const H = 1 / 60; let t = 0, n = 0;
  // HEAT=1: where the single ball is during each second (every 4th frame), for the quiet-time heat map below
  const posAt = process.env.HEAT ? Array.from({ length: FUN + 1 }, () => []) : null;
  // HEAT=1 also counts balls crossing candidate rollover / spinner lines (look-notes round 10 proposal), per show over the whole show
  const prevB = new Map(); const CAND = [['sideL', -0.196, -0.152, 0.40], ['sideR', 0.152, 0.196, 0.40], ['spinOrbit', -0.235, -0.193, 0.70], ['midC', -0.05, 0.05, 0.40]];
  const FS = { bow: 0, run: 0, ball: 0, lit: 0, n: 0 };
  while (!ui.endedR && t < 1800) { g.update(H); t += H; const s = Math.floor(g.gt);
    if (g.finale) { const f = g.finale; FS.n = f.n; if (f.phase === 'bow') FS.bow += H; if (f.phase === 'run') { FS.run += H; if (g.sim.balls.some(b => b.live && !b.inLane)) FS.ball += H; FS.lit = Math.max(FS.lit, f.i + 1); } }
    if (g.live && !g.closing && !g.over && !g.wizard) { const now = g.gt; const v = audio.voiceIv.some(x => x[0] <= now && now < x[1]); const m = audio.musicIv.some(x => x[0] <= now && now < x[1]);
      if (v || m) sil.run = 0; else { sil.run += H; if (sil.run > sil.max) { sil.max = sil.run; sil.maxAt = now; } }
      if (v) sil.voiceOnlyRun = 0; else { sil.voiceOnlyRun += H; sil.voiceOnlyMax = Math.max(sil.voiceOnlyMax, sil.voiceOnlyRun); }
      if (g.active && !g.active.done && !v && !m) { sil.cueRun += H; sil.cueMax = Math.max(sil.cueMax, sil.cueRun); } else sil.cueRun = 0; }
    if (posAt) for (const b of g.sim.balls) { const p = prevB.get(b.id); if (p && !b.inLane) for (const [id, x0, x1, y] of CAND) if ((p[1] - y) * (b.y - y) < 0) { const xc = p[0] + (b.x - p[0]) * (y - p[1]) / (b.y - p[1]); if (xc >= x0 && xc <= x1) { HEAT.cross[id] = (HEAT.cross[id] || 0) + 1; if (s <= FUN && !act[s]) HEAT.crossQuiet[id] = (HEAT.crossQuiet[id] || 0) + 1; } } prevB.set(b.id, [b.x, b.y]); } if (posAt && s <= FUN && (n & 3) === 0 && g.sim.balls.length === 1 && !g.sim.balls[0].inLane) posAt[s].push([g.sim.balls[0].x, g.sim.balls[0].y]); if (s <= FUN) { if (g.active && !g.active.done) busy[s] = act[s] = 1; if (!stateAt[s]) { const inPlay = g.sim.balls.some(b => b.live && !b.inLane); stateAt[s] = g.drainHold > 0 || !g.sim.balls.length ? 'between' : !inPlay ? 'plunger' : g.sim.balls.length > 1 ? 'multi' : (g.sim.balls[0].y < 0.32 ? 'low' : 'high'); } } if ((++n & 3) === 0) await new Promise(r => setImmediate(r)); else await null; }
  for (const [a0, a1] of audio.voiceIv) for (let s = Math.max(0, Math.floor(a0)); s <= Math.min(FUN, Math.floor(a1)); s++) busy[s] = 1;
  // strict: lines do not count (only a hit, a lane or a live cue): the stretches where the player has nothing to shoot at and nothing happens on the table
  const quiet = { dead: 0, stretches: [], byState: {}, deadAt: [] }; { let run = 0, st0 = 0; for (let s = 0; s <= FUN; s++) { if (!act[s]) { quiet.dead++; quiet.byState[stateAt[s] || '?'] = (quiet.byState[stateAt[s] || '?'] || 0) + 1; if (!run) st0 = s; run++; } if ((act[s] || s === FUN) && run) { quiet.stretches.push(run); if (run >= 6) quiet.deadAt.push([st0, run, stateAt[st0]]); run = 0; } } }
  if (posAt) HEAT.shows++;
  if (posAt) for (let s = 0; s <= FUN; s++) for (const [x, y] of posAt[s]) { const k = Math.floor(x / 0.04) + ':' + Math.floor(y / 0.05); HEAT.all[k] = (HEAT.all[k] || 0) + 1; if (!act[s] && stateAt[s] === 'high') HEAT.quiet[k] = (HEAT.quiet[k] || 0) + 1; }
  const fun = { dead: 0, stretches: [], byState: {}, deadAt: [], quiet }; { let run = 0, st0 = 0; for (let s = 0; s <= FUN; s++) { if (!busy[s]) { fun.dead++; fun.byState[stateAt[s] || '?'] = (fun.byState[stateAt[s] || '?'] || 0) + 1; if (!run) st0 = s; run++; } if ((busy[s] || s === FUN) && run) { fun.stretches.push(run); if (run >= 4) fun.deadAt.push([st0, run, stateAt[st0]]); run = 0; } } }
  const r = ui.endedR || {};
  const paper = ui.endedR ? checkPaper(r, plog, g.cueLog, g).bad : null;
  if (process.env.PLOG) fs.writeFileSync('test-out/plog-' + seed + '.json', JSON.stringify({ drains: g.drains, standby: g.standby, plog, log }));
  const dump = ui.endedR ? null : { gt: +g.gt.toFixed(1), step: g.stepId, live: g.live, over: g.over, ball: g.ball, balls: g.sim.balls.map(b => [+b.x.toFixed(3), +b.y.toFixed(3), +b.vx.toFixed(2), +b.vy.toFixed(2), b.live, b.inLane]), onPlunger: g.sim.ballOnPlunger(), active: g.active && { id: g.active.st.id, t: +g.active.t.toFixed(1), done: g.active.done }, wizard: g.wizard, multiball: g.multiball, drainHold: g.drainHold, autoLaunchAt: g.autoLaunchAt, timers: g.timers.length, tilted: g.tilted, last: log.slice(-12) };
  return { fin: { bow: +FS.bow.toFixed(1), run: +FS.run.toFixed(1), ballShare: FS.run ? +(FS.ball / FS.run).toFixed(2) : 0, lit: FS.lit, n: FS.n }, both: g.both, bnDropped: g.bnDropped, storyFirstAt: ST.first, storyToys: ST.toys, storyAt: ST.at, storyReh: ST.reh, demoAssists: g.demoAssists, demoRung: g.demoRung, cueCalls: g.cueCalls, sbCalls: g.callsVoiced, dareN: g.dareN, dareAssists: g.dareAssists, storyDareLog: g.storyDareLog, how: ui.endedR?.how, paperShown: !!ui.endedR, fun, dump, paper, why: r.why, tier: r.tier, seed, skill, ep: epNo, secs: +t.toFixed(1), natural: !!ui.endedR && !r.endedEarly, endedEarly: !!r.endedEarly, timedOut: !ui.endedR, listeners: r.listeners, ending: (r.ending || 'clean') + (r.tier === 'great' ? '' : r.tier === 'wild' ? ' (wild)' : ' (flop)'), air: +g.airSecs.toFixed(1), cueLog: g.cueLog, head: r.head, clean: r.clean, wrong: r.wrong, missed: r.missed, story: r.story ?? 0, aimed: g.aimedStories, bestCombo: r.bestCombo, cues: g.showCues(), flags: (r.flags || []).length, redLog: g.redLog, standby: r.standby ?? 0, airDrains: r.drains ?? 0, demoAt: +g.demoAt.toFixed(1), airAt: +g.airT0.toFixed(1), postKicks: g.hitCount.postkick || 0, lisBy, wizShare: r.listeners ? +(g.wizGain / r.listeners).toFixed(3) : 0, searches: log.filter(e => e === 'BALL SEARCH').length, cover: g.coverLog, cleanLog: g.cleanLog, finale: r.finale || null, lastStep: g.stepId, reached: g.signOffStep || g.stepId,
    lives: g.lifeLog.map(x => +x.toFixed(1)), raw: g.flightLog.map(x => +x.toFixed(1)), saves: log.filter(e => e === 'BALL SAVED').length, combos: g.comboCount || {}, kickSaves: g.kickSaves || 0, steps: g.stepAwards || 0, stepRelights: g.stepRelights || 0, spins: g.spins || 0, spinSfx: g.spinSfxN || 0, spinSfxPeak: g.spinSfxPeak || 0, turnPeak: g.turnPeak || 0, rings: g.rattles || 0, mb: g.mbStarts || 0, redHits: g.redHits, magnetN: g.magnetN || 0, magnetFlips: g.magnetFlips || 0, guideLog: g.guideLog || [], knockDoor: g.knockDoor || 0, phone: (g.objHits && g.objHits.bumperR) || 0, dare: g.dareLog.length ? 1 : 0, dareId: g.dare ? g.dare.id : '', twist: g.twistLog[0] || (g.twist ? { id: g.twist.id, pts: g.twist.pts, got: g.twist.got.length } : null), kick: g.hitCount, missing: audio.missing.length,
    silent: +sil.max.toFixed(1), silentAt: +sil.maxAt.toFixed(1), silentCue: +sil.cueMax.toFixed(1), silentVoice: +sil.voiceOnlyMax.toFixed(1), od: OD, ct: ctLog.map(x => +x.toFixed(1)), ctGaps: ctLog.map((x, i) => +(x - (i ? ctLog[i - 1] : g.airT0)).toFixed(1)),
    aimAtt: (g.botAims || []).filter(a => a[2] && a[0] >= g.airT0 && g.airT0 >= 0).length, aimOk: (g.botAims || []).filter(a => a[2] && a[0] >= g.airT0 && g.airT0 >= 0 && wrongAt.some(w => w[1] === a[1] && w[0] > a[0] && w[0] - a[0] < 3)).length, aimHit: (g.botAims || []).filter(a => a[2] && a[0] >= g.airT0 && g.airT0 >= 0 && (g.redHits || []).some(h => h[1] === a[1] && h[0] > a[0] && h[0] - a[0] < 3)).length, extra: g.extraBalls, drains, pace: g.pace, spd: g.speedLog };
}
const q = a => { const s = [...a].sort((x, y) => x - y); const at = p => s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; return { n: s.length, p10: at(0.1), p25: at(0.25), med: at(0.5), p75: at(0.75), p90: at(0.9), mean: s.length ? +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(1) : null }; };
const out = {};
for (const skill of SKILL === 'both' ? ['aim', 'dumb'] : SKILL === 'all' ? ['flail', 'dumb', 'track', 'curious', 'aim', 'chaos'] : [SKILL]) for (const epNo of EPS === 'both' ? [2, 1] : [+EPS]) {
  const runs = []; const t0 = Date.now();
  for (let i = 0; i < SHOWS; i++) runs.push(await runShow(SEED0 + i * 7919, skill, epNo));
  const key = skill + '-ep' + epNo + (INF ? '-inf' : '') + (process.argv[6] ? ' ' + (VAR.game?.firstShow === false ? 'later' : process.argv[6]) : '');
  out[key] = { shows: runs.length, wall: (Date.now() - t0) / 1000, ballLife: q(runs.flatMap(r => r.lives)), drainInterval: q(runs.flatMap(r => r.raw)), showSecs: q(runs.map(r => r.secs)),
    naturalEnd: runs.filter(r => r.natural).length / runs.length, airSecs: q(runs.map(r => r.air)), airSecsNatural: q(runs.filter(r => r.natural).map(r => r.air)),
    tiers: runs.reduce((m, r) => (m[r.tier] = (m[r.tier] || 0) + 1, m), {}), flopWhy: runs.filter(r => r.tier === 'flop').reduce((m, r) => (m[r.why] = (m[r.why] || 0) + 1, m), {}), goodWhy: runs.filter(r => r.tier === 'good').reduce((m, r) => (m[r.why] = (m[r.why] || 0) + 1, m), {}), bnDropped: +(runs.reduce((s, r) => s + (r.bnDropped || 0), 0) / runs.length).toFixed(1),
    paper: { checked: runs.filter(r => r.paper).length, untrue: runs.filter(r => r.paper?.length).length, kinds: runs.flatMap(r => r.paper || []).reduce((m, s) => { const k = s.replace(/:.*$/, '').replace(/ \((great|wild|good|flop) .*\)$/, ''); m[k] = (m[k] || 0) + 1; return m; }, {}), examples: runs.flatMap(r => (r.paper || []).map(s => r.seed + ' ' + s)).slice(0, 8) }, cueHitSecs: q(runs.flatMap(r => r.cueLog.filter(c => c[2] === 'hit').map(c => c[1]))), cueOutcomes: runs.flatMap(r => r.cueLog).reduce((m, c) => (m[c[2]] = (m[c[2]] || 0) + 1, m), {}), timedOut: runs.filter(r => r.timedOut).length, listeners: q(runs.map(r => r.listeners || 0)),
    endings: runs.reduce((m, r) => (m[r.ending] = (m[r.ending] || 0) + 1, m), {}), headlines: runs.reduce((m, r) => (m[r.head] = (m[r.head] || 0) + 1, m), {}), reachedWhenEarly: runs.filter(r => r.endedEarly).map(r => r.reached),
    ballSpeed: (() => { const s = runs.reduce((a, r) => a.map((x, i) => x + r.spd[i]), [0, 0, 0, 0]); return { dry: +(s[0] / s[1]).toFixed(3), wet: s[3] ? +(s[2] / s[3]).toFixed(3) : null, wetSecs: Math.round(s[3]) }; })(), pace: runs.reduce((m, r) => { for (const k in r.pace) m[k] = +(((m[k] || 0) + r.pace[k] / runs.length)).toFixed(1); return m; }, {}), drains: runs.reduce((m, r) => { for (const k in r.drains) m[k] = (m[k] || 0) + r.drains[k]; return m; }, {}), missingAudio: runs.reduce((s, r) => s + r.missing, 0), stories: q(runs.map(r => r.story)), aimed: q(runs.map(r => r.aimed)), storyShows: runs.filter(r => r.story > 0).length, flagShows: runs.filter(r => r.flags > 0).length, redHow: (() => { const m = { clean: 0, second: 0, gaps: [] }; for (const r of runs) for (const x of r.redLog || []) { if (x[3]) m.clean++; else { m.second++; m.gaps.push(x[4]); } } m.gaps = q(m.gaps); return m; })(), rattles: q(runs.map(r => r.rings)), silentMax: q(runs.map(r => r.silent)), silentCue: q(runs.map(r => r.silentCue)), silentVoice: q(runs.map(r => r.silentVoice)), silentWorst: runs.map(r => [r.seed, r.silent, r.silentAt]).sort((a, b) => b[1] - a[1]).slice(0, 3), comesTrue: q(runs.map(r => r.ct.length)), comesTrueGap: q(runs.flatMap(r => r.ctGaps)), comesTrueGapShowMed: q(runs.filter(r => r.ctGaps.length).map(r => { const s = [...r.ctGaps].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; })), aimShots: (() => { const a = runs.reduce((s, r) => s + r.aimAtt, 0), ok = runs.reduce((s, r) => s + r.aimOk, 0), hit = runs.reduce((s, r) => s + r.aimHit, 0); return { attempts: a, onAir: ok, hitRed: hit, rate: a ? +(ok / a).toFixed(2) : null, rateWhenHit: hit ? +(ok / hit).toFixed(2) : null }; })(), mbShows: runs.filter(r => r.mb > 0).length, knockDoor: q(runs.map(r => r.knockDoor)), standby: q(runs.map(r => r.standby)), airDrains: q(runs.map(r => r.airDrains)), demoAt: q(runs.map(r => r.demoAt)), airAt: q(runs.map(r => r.airAt)), postKicks: runs.reduce((s, r) => s + r.postKicks, 0), ballSearches: runs.reduce((s, r) => s + r.searches, 0), wizShare: q(runs.map(r => r.wizShare * 100)), lisBy: (() => { const m = {}; for (const r of runs) for (const k in r.lisBy) m[k] = (m[k] || 0) + r.lisBy[k] / runs.length; for (const k in m) m[k] = Math.round(m[k]); return m; })(), clean: q(runs.map(r => r.clean)), missed: q(runs.map(r => r.missed)), wrong: q(runs.map(r => r.wrong)),
    coverMs: q(runs.flatMap(r => r.cover.map(x => x * 1000))), coverP95Ms: (() => { const s = runs.flatMap(r => r.cover).sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(0.95 * s.length))] * 1000) : null; })(),
    finaleSecs: q(runs.map(r => r.finale?.secs ?? 0)), bothMean: +(runs.reduce((s, r) => s + (r.both || 0), 0) / runs.length).toFixed(2), finaleRunShows: runs.filter(r => r.fin && r.fin.run > 0).length, finaleAllLit: runs.filter(r => r.fin && r.fin.n > 0 && r.fin.lit >= r.fin.n).length, finaleBallShare: q(runs.map(r => r.fin?.ballShare ?? 0)), paperShown: runs.filter(r => r.paperShown).length, finaleReached: runs.filter(r => r.finale).length, finaleHits: q(runs.map(r => r.finale?.hits ?? 0)), finaleSteps: q(runs.map(r => r.finale?.steps ?? 0)), finaleToys: q(runs.map(r => r.finale?.toys?.length ?? 0)),
    fun: { deadSecs: q(runs.map(r => r.fun.dead)), longest: q(runs.map(r => Math.max(0, ...r.fun.stretches))), stretches4plus: q(runs.map(r => r.fun.stretches.filter(x => x >= 4).length)), byState: runs.reduce((m, r) => { for (const k in r.fun.byState) m[k] = +((m[k] || 0) + r.fun.byState[k] / runs.length).toFixed(1); return m; }, {}), longOnes: runs.flatMap(r => r.fun.deadAt).sort((a, b) => b[1] - a[1]).slice(0, 12),
      quiet: { secs: q(runs.map(r => r.fun.quiet.dead)), longest: q(runs.map(r => Math.max(0, ...r.fun.quiet.stretches))), stretches6plus: q(runs.map(r => r.fun.quiet.stretches.filter(x => x >= 6).length)), byState: runs.reduce((m, r) => { for (const k in r.fun.quiet.byState) m[k] = +((m[k] || 0) + r.fun.quiet.byState[k] / runs.length).toFixed(1); return m; }, {}), longOnes: runs.flatMap(r => r.fun.quiet.deadAt).sort((a, b) => b[1] - a[1]).slice(0, 15) } },
    outlaneSaves: q(runs.map(r => r.kickSaves)), footsteps: q(runs.map(r => r.steps)), stepRelights: q(runs.map(r => r.stepRelights)), spins: q(runs.map(r => r.spins)), spinSounds: q(runs.map(r => r.spinSfx)), spinSoundsPeakPerSec: q(runs.map(r => r.spinSfxPeak)), spinTurnsPeakPerSec: q(runs.map(r => r.turnPeak)),
    dares: runs.reduce((m, r) => { if (r.dareId) { const x = m[r.dareId] || (m[r.dareId] = [0, 0]); x[0] += r.dare; x[1]++; } return m; }, {}), daresMade: +(runs.filter(r => r.dare).length / Math.max(1, runs.filter(r => r.dareId).length)).toFixed(2),
    twists: runs.reduce((m, r) => { if (r.twist) { const x = m[r.twist.id] || (m[r.twist.id] = { n: 0, pts: 0, got: 0 }); x.n++; x.pts += r.twist.pts; x.got += r.twist.got; } return m; }, {}), twistRate: +(runs.filter(r => r.twist).length / runs.length).toFixed(2),
    combos: runs.reduce((m, r) => { for (const k in (r.combos || {})) m[k] = +((m[k] || 0) + r.combos[k] / runs.length).toFixed(2); return m; }, {}) };
  console.log(key, JSON.stringify(out[key]));
  fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/runs-' + skill + '-ep' + epNo + (INF ? '-inf' : '') + (VAR.game?.everyLine ? '-every' : '') + (VAR.game?.firstShow === false ? '-later' : '') + (SEED0 !== 1000 ? '-s' + SEED0 : '') + '.json', JSON.stringify(runs.map(r => ({ magnetN: r.magnetN, magnetFlips: r.magnetFlips, guideLog: r.guideLog, seed: r.seed, secs: r.secs, air: r.air, tier: r.tier, why: r.why, ending: r.ending, clean: r.clean, wrong: r.wrong, missed: r.missed, story: r.story, standby: r.standby, demoAt: r.demoAt, demoAssists: r.demoAssists, demoRung: r.demoRung, airAt: r.airAt, aimed: r.aimed, bestCombo: r.bestCombo, cues: r.cues, flags: r.flags, redLog: r.redLog, redHits: r.redHits, cueLog: r.cueLog, cleanLog: r.cleanLog, airDrains: r.airDrains, wizShare: r.wizShare, lives: r.lives, cover: r.cover, finale: r.finale, listeners: r.listeners, endedEarly: r.endedEarly, reached: r.reached, dareId: r.dareId, dare: r.dare, phone: r.phone, knockDoor: r.knockDoor, silent: r.silent, silentAt: r.silentAt, silentCue: r.silentCue, od: r.od, fin: r.fin, both: r.both, storyToys: r.storyToys, storyAt: r.storyAt, storyReh: r.storyReh, storyFirstAt: r.storyFirstAt, bnDropped: r.bnDropped, cueCalls: r.cueCalls, sbCalls: r.sbCalls, dareN: r.dareN, dareAssists: r.dareAssists, storyDareLog: r.storyDareLog, how: r.how, paperShown: r.paperShown, ct: r.ct, aimAtt: r.aimAtt, aimOk: r.aimOk, aimHit: r.aimHit, dump: r.dump }))));
}
if (process.env.HEAT) { fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/quiet-heat-' + SKILL + '-' + EPS + '.json', JSON.stringify(HEAT)); }
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/drain-traces.json', JSON.stringify(TRACES.map(t => t.map(p => [p[0], p[1]])))); fs.writeFileSync('test-out/drain-traces-full.json', JSON.stringify(TRACES)); fs.writeFileSync('test-out/show-sim-' + SKILL + '-' + EPS + (INF ? '-inf' : '') + (VAR.game?.everyLine ? '-every' : '') + (VAR.game?.firstShow === false ? '-later' : '') + '.json', JSON.stringify(out, null, 1));
