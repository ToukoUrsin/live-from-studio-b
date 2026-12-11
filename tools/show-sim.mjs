// Headless show runs: the real Game (rules, script, saves, kickbacks, bot) on a stubbed audio engine and UI,
// stepped at 60 Hz of game time, as fast as node goes. Line lengths come from the mp3 files on disk.
// node tools/show-sim.mjs [shows=20] [skill=aim|dumb|both] [episode=2|1|both]
import { register } from 'node:module';
import fs from 'node:fs';
register(new URL('./json-loader.mjs', import.meta.url));
const { Game } = await import('../src/game/game.ts');
const { EP2_PROPS, EP1_PROPS } = await import('../src/game/props.ts');
const SHOWS = +(process.argv[2] || 20); const SKILL = process.argv[3] || 'both'; const EPS = process.argv[4] || '2';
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
function mkAudio() {
  const a = { ctx: { currentTime: 0 }, muted: false, played: [], missing: [], speaking: false, _v: 0 };
  a.load = async url => mp3Dur('public/' + url) == null ? null : {};
  a.play = async (url, bus) => {
    const d = mp3Dur('public/' + url); if (d == null) { a.missing.push(url); return null; }
    a.played.push(url.split('/').pop());
    if (bus === 'voice') { a._v++; a.speaking = true; }
    return { src: {}, gain: {}, dur: d, ended: Promise.resolve() };
  };
  return new Proxy(a, { get(t, k) { return k in t ? t[k] : noop; } });
}
function mkUI(log) {
  const u = { endedR: null };
  u.ended = r => { u.endedR = r; };
  u.event = (t, s) => log.push(t);
  return new Proxy(u, { get(t, k) { return k in t ? t[k] : noop; } });
}
async function runShow(seed, skill, epNo) {
  const ep = JSON.parse(fs.readFileSync('src/data/episode' + epNo + '.json', 'utf8'));
  const props = epNo === 1 ? EP1_PROPS : EP2_PROPS;
  const log = []; const audio = mkAudio(); const ui = mkUI(log);
  const g = new Game(audio, ui, ep, props, seed); g.bot = true; g.botSkill = skill;
  if (process.env.INF) g.ballsTotal = 99;
  g.start();
  const drains = { centre: 0, outL: 0, outR: 0, saved: 0 }; let lastOut = { L: -9, R: -9 };
  const origDrain = g.sim.drainEvents.bind(g.sim);
  g.sim.drainEvents = () => { const ev = origDrain(); for (const e of ev) { if (e.type === 'sensor' && (e.id === 'outL' || e.id === 'outR') && e.dir < 0) lastOut[e.id[3]] = g.gt; if (e.type === 'drain' && g.live) { if (g.gt - lastOut.L < 2.5) drains.outL++; else if (g.gt - lastOut.R < 2.5) drains.outR++; else drains.centre++; } } return ev; };
  const H = 1 / 60; let t = 0, n = 0;
  while (!ui.endedR && t < 1800) { g.update(H); t += H; if ((++n & 3) === 0) await new Promise(r => setImmediate(r)); else await null; }
  const r = ui.endedR || {};
  return { seed, skill, ep: epNo, secs: +t.toFixed(1), natural: !!ui.endedR && !r.endedEarly, endedEarly: !!r.endedEarly, timedOut: !ui.endedR, listeners: r.listeners, ending: r.ending, clean: r.clean, wrong: r.wrong, missed: r.missed, lastStep: g.stepId,
    lives: g.lifeLog.map(x => +x.toFixed(1)), raw: g.flightLog.map(x => +x.toFixed(1)), saves: log.filter(e => e === 'BALL SAVED').length, kick: g.hitCount, missing: audio.missing.length, extra: g.extraBalls, drains };
}
const q = a => { const s = [...a].sort((x, y) => x - y); const at = p => s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; return { n: s.length, p10: at(0.1), p25: at(0.25), med: at(0.5), p75: at(0.75), p90: at(0.9), mean: s.length ? +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(1) : null }; };
const out = {};
for (const skill of SKILL === 'both' ? ['aim', 'dumb'] : [SKILL]) for (const epNo of EPS === 'both' ? [2, 1] : [+EPS]) {
  const runs = []; const t0 = Date.now();
  for (let i = 0; i < SHOWS; i++) runs.push(await runShow(1000 + i * 7919, skill, epNo));
  const key = skill + '-ep' + epNo;
  out[key] = { shows: runs.length, wall: (Date.now() - t0) / 1000, ballLife: q(runs.flatMap(r => r.lives)), drainInterval: q(runs.flatMap(r => r.raw)), showSecs: q(runs.map(r => r.secs)),
    naturalEnd: runs.filter(r => r.natural).length / runs.length, timedOut: runs.filter(r => r.timedOut).length, listeners: q(runs.map(r => r.listeners || 0)),
    endings: runs.reduce((m, r) => (m[r.ending || 'clean'] = (m[r.ending || 'clean'] || 0) + 1, m), {}), lastStepWhenEarly: runs.filter(r => r.endedEarly).map(r => r.lastStep),
    drains: runs.reduce((m, r) => { for (const k in r.drains) m[k] = (m[k] || 0) + r.drains[k]; return m; }, {}), missingAudio: runs.reduce((s, r) => s + r.missing, 0), clean: q(runs.map(r => r.clean)), missed: q(runs.map(r => r.missed)), wrong: q(runs.map(r => r.wrong)) };
  console.log(key, JSON.stringify(out[key]));
}
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/show-sim.json', JSON.stringify(out, null, 1));
