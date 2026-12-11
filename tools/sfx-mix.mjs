// Table-sound mix check (run through drun with playwright): node tools/sfx-mix.mjs [label]
// Renders every synthesised table sound through the game's own AudioEngine (buses, ducking, master compressor) in an
// OfflineAudioContext at 48 kHz, and some cast lines the same way, then measures: sample peak, the loudest 50 ms (RMS dBFS),
// momentary loudness (BS.1770 K-weighted, 400 ms) and the share of energy below 200 Hz (weight). Then the margin the cast keeps
// over a busy table while a line plays (the table bus ducks 12 dB under a line), and the peak of a multiball pile-up.
// Report: test-out/sfx-mix[-label].json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const LABEL = process.argv[2] || '';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto('http://localhost:' + port + '/'); await page.waitForFunction(() => window.__ready && window.__b36 && window.__b36.AudioEngine, null, { timeout: 30000 });
const lines = fs.readdirSync(path.join(SITE, 'audio/lines')).filter(f => f.endsWith('.mp3')).sort().filter((_, i) => i % 16 === 0).map(f => 'audio/lines/' + f);
const rep = await page.evaluate(async (lines) => {
  const AE = window.__b36.AudioEngine; const SR = 48000; const DUCK = window.__b36.duck ?? 0.25;
  // BS.1770 K-weighting at 48 kHz, then 400 ms momentary blocks (100 ms hop); also the loudest 50 ms RMS and the energy share below 200 Hz
  const biq = (x, b, a) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const kw = x => biq(biq(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]), [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
  const lp200 = (() => { const w = 2 * Math.PI * 200 / SR, al = Math.sin(w) / (2 * 0.707), c = Math.cos(w), a0 = 1 + al; return x => biq(x, [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0], [1, -2 * c / a0, (1 - al) / a0]); })();
  const db = p => p > 0 ? 10 * Math.log10(p) : -120;
  const measure = (buf, from = 0, to = buf.duration) => {
    const i0 = Math.floor(from * SR), i1 = Math.min(buf.length, Math.floor(to * SR)); const L = buf.getChannelData(0).slice(i0, i1), R = buf.getChannelData(1).slice(i0, i1);
    let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    const kL = kw(L), kR = kw(R); const blk = 0.4 * SR, hop = 0.1 * SR; const mom = [];
    for (let s = 0; s + blk <= L.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += kL[i] * kL[i] + kR[i] * kR[i]; mom.push(-0.691 + db(e / blk)); }
    const w = 0.05 * SR; let best = 0; for (let s = 0; s + w <= L.length; s += w / 2) { let e = 0; for (let i = s; i < s + w; i++) e += (L[i] * L[i] + R[i] * R[i]) / 2; best = Math.max(best, e / w); }
    const lo = lp200(L); let eLo = 0, eAll = 0; for (let i = 0; i < L.length; i++) { eLo += lo[i] * lo[i]; eAll += L[i] * L[i]; }
    const gated = mom.filter(m => m > -70); const integ = gated.length ? -0.691 + db(gated.reduce((s, m) => s + Math.pow(10, (m + 0.691) / 10), 0) / gated.length) : -120;
    return { peakDb: +(20 * Math.log10(peak || 1e-9)).toFixed(1), loud50msDb: +db(best).toFixed(1), momMaxLufs: +Math.max(-120, ...mom).toFixed(1), lufs: +integ.toFixed(1), lowShare: +(eAll ? eLo / eAll : 0).toFixed(2) };
  };
  // render: script(e, at) schedules sounds; at(t, fn) runs fn at audio time t (suspend/resume)
  const render = async (secs, script) => {
    const ctx = new OfflineAudioContext(2, Math.ceil(secs * SR), SR); const e = new AE(ctx); const slots = new Map();
    // one suspend per 128-frame render quantum: every sound due in it runs there
    const at = (t, fn) => { if (t <= 0) { fn(); return; } const q = Math.ceil(t * SR / 128) * 128 / SR; let s = slots.get(q); if (!s) { s = []; slots.set(q, s); ctx.suspend(q).then(() => { for (const f of s) f(); ctx.resume(); }); } s.push(fn); };
    await script(e, at); return ctx.startRendering();
  };
  const SFX = { flipUp: e => e.flip(true), flipDown: e => e.flip(false), bumper: e => e.bumper(), sling: e => e.sling(), target: e => e.target(), drain: e => e.drain(), cueOk: e => e.cueOk(), knocker: e => e.knocker(), post: e => e.post(1), cueCall: e => e.cueCall() };
  const out = { sfx: {}, lines: [], margin: {}, pileup: {} };
  for (const [k, fn] of Object.entries(SFX)) { const b = await render(1.6, e => fn(e)); out.sfx[k] = measure(b); }
  // a busy table for 6 s: flips every 0.5 s, bumpers in threes, slings and targets, as in a lively ball
  const storm = (e, at, t0 = 0.05) => { for (let t = t0; t < 6; t += 0.5) { at(t, () => e.flip(true)); at(t + 0.2, () => e.flip(false)); } for (let t = t0 + 0.3; t < 6; t += 1.1) { at(t, () => e.bumper()); at(t + 0.09, () => e.bumper()); at(t + 0.2, () => e.bumper()); } for (let t = t0 + 0.7; t < 6; t += 1.7) { at(t, () => e.sling()); at(t + 0.4, () => e.target()); } };
  const tableOnly = await render(6.5, (e, at) => storm(e, at)); out.table = measure(tableOnly);
  // the same table while a line plays: the engine ducks it itself (duckNode 0.25, -12 dB); voice alone and table alone at that duck
  const ducked = await render(6.5, (e, at) => { e.duckNode.gain.value = DUCK; e.musicDuck.gain.value = 0.5; storm(e, at); }); out.tableDucked = measure(ducked);
  for (const url of lines) {
    const ab = await (await fetch(url)).arrayBuffer(); const tmp = new OfflineAudioContext(2, SR, SR); const dur = (await tmp.decodeAudioData(ab.slice(0))).duration;
    const b = await render(dur + 0.3, async e => { await e.play(url, 'voice'); }); out.lines.push({ url: url.split('/').pop(), dur: +dur.toFixed(2), ...measure(b) });
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  out.voice = { n: out.lines.length, lufsMed: med(out.lines.map(l => l.lufs)), momMaxMed: med(out.lines.map(l => l.momMaxLufs)), peakMax: Math.max(...out.lines.map(l => l.peakDb)) };
  out.margin = { voiceLufsMinusDuckedTableLufs: +(out.voice.lufsMed - out.tableDucked.lufs).toFixed(1), voiceLufsMinusDuckedTableMomMax: +(out.voice.lufsMed - out.tableDucked.momMaxLufs).toFixed(1) };
  // multiball pile-up: two balls, every sound inside 120 ms, undocked: the master compressor must keep it under 0 dBFS
  const pile = await render(1.5, (e, at) => { e.flip(true); at(0.01, () => e.bumper()); at(0.02, () => e.sling()); at(0.03, () => e.bumper()); at(0.05, () => e.target()); at(0.07, () => e.cueOk()); at(0.09, () => e.knocker()); at(0.12, () => e.bumper()); });
  out.pileup = measure(pile);
  return out;
}, lines);
rep.errors = errors; rep.label = LABEL;
fs.writeFileSync(path.join(OUT, 'sfx-mix' + (LABEL ? '-' + LABEL : '') + '.json'), JSON.stringify(rep, null, 1));
const brief = { sfx: rep.sfx, table: rep.table, tableDucked: rep.tableDucked, voice: rep.voice, margin: rep.margin, pileup: rep.pileup, errors };
console.log(JSON.stringify(brief));
await browser.close(); srv.close();
