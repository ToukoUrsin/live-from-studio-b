// round 7b probe: framing gaps at 16:9/16:10 sizes, fire-truck multiball, toy close-ups, phone title.
// node tools/r7b.mjs TAG [SITE] [parts=frame,fire,toys,phone]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'r7b', SITED = 'site', PARTS = 'frame,fire,toys,phone'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = { errors: [], console: [] }; const parts = PARTS.split(',');
async function open(w, h, q = '?show=ep1', opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...opts });
  page.on('pageerror', e => R.errors.push(w + 'x' + h + ' ' + String(e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(w + 'x' + h + ' ' + m.text()); });
  await page.goto('http://localhost:' + port + '/' + q); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200); return page;
}
const gaps = () => { const v = window.__b36.view, H = innerHeight; const o = {}; for (const y of [0.16, 0.1, 0.05, 0]) { const p = v.screenOf(0, y, 0); o['y' + y] = Math.round(H - p.y); } const T = v.table; const fl = (T.flippers || []); let lo = -1e9; for (const f of fl) { const p = v.screenOf(f.x ?? f.px ?? 0, f.y ?? f.py ?? 0.15, 0); lo = Math.max(lo, p.y); } o.flipPivot = fl.length ? Math.round(H - lo) : null; o.z = +v.view.z.toFixed(3); return o; };
async function play(page) { await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); }
async function bbox(page, which) { return page.evaluate(w => { const v = window.__b36.view, t = v[w]; if (!t) return null; const r = t.root || t; if (!r.visible) return null; const p = r.position, x = p.x, y = -p.z, s = (t.size || 0.1) * 0.75; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [dx, dy, h] of [[-s, -s, 0], [s, -s, 0], [-s, s, 0], [s, s, 0], [-s, -s, s * 0.9], [s, s, s * 0.9], [-s, s, s * 0.9], [s, -s, s * 0.9]]) { const q = v.screenOf(x + dx, y + dy, p.y + h); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return [x0, y0, x1, y1].map(Math.round); }, which); }
if (parts.includes('frame')) {
  R.frame = {};
  for (const [w, h] of [[1366, 768], [1280, 720], [1536, 864], [1920, 1080], [2560, 1440], [1280, 800], [1440, 900], [1680, 1050], [1920, 1200]]) {
    const page = await open(w, h); await play(page); await sleep(3500);
    const a = await page.evaluate(gaps); await page.evaluate(() => window.__b36.game.comeTrue('cow', 'COWBELL')); await sleep(5000); const b = await page.evaluate(gaps);
    R.frame[w + 'x' + h] = { play: a, later: b }; await page.screenshot({ path: OUT + '/frame-' + w + 'x' + h + '.png' }); console.log('step frame ' + w + 'x' + h + ' ' + JSON.stringify(a)); await page.close();
  }
}
if (parts.includes('fire')) {
  R.fire = {};
  for (const [w, h] of [[1920, 1080], [1366, 768]]) {
    const page = await open(w, h); await play(page); await sleep(3000); await page.evaluate(() => window.__b36.game.comeTrue('fire', 'SIREN'));
    for (const t of [1.5, 4, 9]) { await sleep(t === 1.5 ? 1500 : t === 4 ? 2500 : 5000); await page.screenshot({ path: OUT + '/fire-' + w + 'x' + h + '-' + t + 's.png' }); R.fire[w + 'x' + h + '@' + t] = { truck: await bbox(page, 'truck'), apron: await page.evaluate(() => { const v = window.__b36.view; const a = v.screenOf(-0.2, 0.05, 0), b = v.screenOf(0.25, -0.06, 0); return [a.x, a.y, b.x, b.y].map(Math.round); }) }; }
    console.log('step fire ' + w); await page.close();
  }
}
if (parts.includes('toys')) {
  R.toys = {};
  for (const tier of ['low', 'high']) {
    const page = await open(1920, 1080, '?show=ep1&tier=' + tier + '&noadapt'); await play(page); await sleep(2500);
    R.toys[tier + '-car'] = await bbox(page, 'car'); await page.screenshot({ path: OUT + '/toys-' + tier + '-car.png' });
    for (const w of ['cow', 'horse', 'fire']) { await page.evaluate(w => window.__b36.game.comeTrue(w, w.toUpperCase()), w); await sleep(4200); const k = w === 'fire' ? 'truck' : w; R.toys[tier + '-' + k] = await bbox(page, k); await page.screenshot({ path: OUT + '/toys-' + tier + '-' + k + '.png' }); }
    console.log('step toys ' + tier); await page.close();
  }
}
if (parts.includes('phone')) {
  R.phone = {};
  for (const [w, h] of [[390, 844], [360, 780], [414, 896], [844, 390]]) {
    const page = await open(w, h, '?show=ep1', { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    R.phone[w + 'x' + h] = await page.evaluate(() => { const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; const h1 = document.querySelector('#title h1'); const btns = [...document.querySelectorAll('#title button')].filter(b => b.offsetParent).map(b => ({ t: b.textContent.trim().slice(0, 24), r: r(b) })); return { vw: innerWidth, h1: r(h1), h1sw: h1 && h1.scrollWidth, h1cw: h1 && h1.clientWidth, btns }; });
    await page.screenshot({ path: OUT + '/phone-' + w + 'x' + h + '.png' }); console.log('step phone ' + w); await page.close();
  }
}
if (parts.includes('cast')) {
  R.cast = {};
  for (const [w, h, o] of [[1920, 1080, {}], [1366, 768, {}], [1280, 800, {}], [390, 844, { deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    const page = await open(w, h, '?show=ep1', o); await play(page); await sleep(2500);
    await page.evaluate(() => { const g = window.__b36.game; const o = g.view.bind(g); const t0 = performance.now(); g.comeTrue('cow', 'COWBELL'); g.view = v => { o(v); v.cast = { who: 'TOM, AD-LIBBING', text: "Well, I'll be! Somebody's cow wandered right into the ranger station!", age: (performance.now() - t0) / 1000, len: 30 }; }; });
    await sleep(1800); await page.screenshot({ path: OUT + '/cast-' + w + 'x' + h + '.png' });
    R.cast[w + 'x' + h] = await page.evaluate(() => { const e = document.getElementById('castcap'); const b = e.getBoundingClientRect(); return { r: [b.left, b.top, b.right, b.bottom].map(Math.round), op: e.style.opacity, fs: getComputedStyle(e.lastElementChild).fontSize }; });
    console.log('step cast ' + w); await page.close();
  }
}
if (parts.includes('band')) {
  R.band = {};
  for (let [w, h, qq] of [[1366, 768], [1920, 1080], [1440, 900], [2560, 1440], [3440, 1440], [1366, 768, '&strip'], [1920, 1080, '&strip']]) {
    const page = await open(w, h, '?show=ep1' + (qq || '')); if (qq) { w = w + 's'; } await page.screenshot({ path: OUT + '/band-' + w + 'x' + h + '-title.png' });
    await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; });
    const got = await page.evaluate(() => new Promise(done => { const g = window.__b36.game, t0 = performance.now(); const f = () => { const c = g.active; if ((c && !c.done && c.objId && !c.st.pre) || performance.now() - t0 > 30000) done(!!c); else setTimeout(f, 100); }; f(); }));
    await sleep(900);
    const m = async () => page.evaluate(() => { const v = window.__b36.view, g = window.__b36.game; const b = g.sim.balls[0]; let ball = null; if (b) { const a = v.screenOf(b.x - 0.0135, b.y, 0.0135), c = v.screenOf(b.x + 0.0135, b.y, 0.0135); ball = +(c.x - a.x).toFixed(1); }
      const r = s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); };
      const t = document.getElementById('text'), cp = document.querySelector('.cue-prop');
      const flip = v.screenOf(0, 0.15, 0), top = v.screenOf(0, 1.112, 0), cab = [v.screenOf(-0.29, 0.3, 0).x, v.screenOf(0.315, 0.3, 0).x].map(Math.round);
      const fa = v.screenOf(-0.0135, 0.3, 0.0135), fb2 = v.screenOf(0.0135, 0.3, 0.0135); const ball03 = +(fb2.x - fa.x).toFixed(1);
      return { ball03, ball, z: +v.view.z.toFixed(3), bg: r('#bg'), cue: r('#cue'), line: r('#line'), txtOver: t.scrollHeight - t.clientHeight, propOver: cp ? cp.scrollWidth - cp.clientWidth : null, fs: getComputedStyle(t).fontSize, flipY: Math.round(flip.y), topY: Math.round(top.y), cab, who: document.getElementById('who').textContent, prop: document.getElementById('cueProp').textContent + ' ' + document.getElementById('cueSub').textContent }; });
    const a = await m(); await page.screenshot({ path: OUT + '/band-' + w + 'x' + h + '-a.png' });
    await sleep(5000); const b2 = await m(); await page.screenshot({ path: OUT + '/band-' + w + 'x' + h + '-b.png' });
    R.band[w + 'x' + h] = { got, a, b: b2 }; console.log('step band ' + w + 'x' + h + ' ' + JSON.stringify(R.band[w + 'x' + h])); await page.close();
  }
}
if (parts.includes('fps')) {
  R.fps = {};
  for (const [w, h, qq] of [[1366, 768, ''], [1920, 1080, ''], [1920, 1080, '&strip']]) {
    const page = await open(w, h, '?show=ep1' + qq); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; });
    const samples = [];
    for (let i = 0; i < 4; i++) { await sleep(i ? 6000 : 14000); samples.push(await page.evaluate(() => new Promise(r => { const v = window.__b36.view, d0 = v.draws, ts = []; const f = t => { ts.push(t); if (t - ts[0] < 4000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1), draws: +((v.draws - d0) / ((ts.at(-1) - ts[0]) / 1000)).toFixed(1), perf: window.__perf, gpu: window.__gpu }); }; requestAnimationFrame(f); }))); }
    await page.screenshot({ path: OUT + '/fps-' + w + 'x' + h + (qq ? '-strip' : '') + '.png' });
    R.fps[w + 'x' + h + qq] = samples; console.log('step fps ' + w + 'x' + h + qq + ' ' + JSON.stringify(samples)); await page.close();
  }
}

if (parts.includes('cost')) {
  R.cost = {};
  const cfgs = [[1920, 1080, '&pr=0.5&tier=low', ''], [1920, 1080, '&pr=0.35&tier=low', ''], [1920, 1080, '&pr=0.5&tier=low', 'nodom'], [1920, 1080, '&pr=0.5&tier=low', 'nogl'], [1920, 1080, '&pr=0.5&tier=low&strip', ''], [1920, 1080, '&pr=0.7&tier=low', ''],
    [1366, 768, '&pr=0.5&tier=low', ''], [1366, 768, '&pr=0.5&tier=low', 'nodom'], [1366, 768, '&pr=0.5&tier=low', 'nogl'], [1366, 768, '&pr=0.5&tier=mid', '']];
  for (const [w, h, qq, mode] of cfgs) {
    const page = await open(w, h, '?show=ep1' + qq); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; });
    await sleep(9000);
    await page.evaluate(mode => { const v = window.__b36.view, cv = v.renderer.domElement;
      if (mode === 'nodom') for (const e of document.querySelectorAll('body *')) { if (e !== cv && !e.contains(cv)) e.style.visibility = 'hidden'; }
      if (mode === 'nogl') { v.setRenderEvery(100000); } }, mode);
    const samples = [];
    for (let i = 0; i < 2; i++) { await sleep(i ? 1500 : 3000); samples.push(await page.evaluate(() => new Promise(r => { const v = window.__b36.view, d0 = v.draws, ts = []; const f = t => { ts.push(t); if (t - ts[0] < 4000) requestAnimationFrame(f); else { const dd = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1), draws: +((v.draws - d0) / ((ts.at(-1) - ts[0]) / 1000)).toFixed(1), p50: +dd[dd.length >> 1].toFixed(1), p90: +dd[Math.floor(dd.length * 0.9)].toFixed(1), js: window.__js, info: v.info(), perf: window.__perf }); } }; requestAnimationFrame(f); }))); }
    const key = w + 'x' + h + qq + (mode ? ':' + mode : ''); R.cost[key] = samples; console.log('step cost ' + key + ' ' + JSON.stringify(samples)); await page.close();
  }
}

if (parts.includes('toyfx')) {
  R.toyfx = {};
  for (const tier of ['high', 'low']) {
    const page = await open(1920, 1080, '?show=ep1&tier=' + tier + '&noadapt'); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; }); await sleep(2500);
    for (const w of ['cow', 'horse', 'fire']) {
      const k = w === 'fire' ? 'truck' : w;
      await page.evaluate(w => { const raf0 = window.__raf0 ??= window.requestAnimationFrame.bind(window); let base = -1, off = 0; window.requestAnimationFrame = cb => raf0(t => { if (base < 0) base = t; cb(base + (t - base) / 10); }); window.__b36.game.comeTrue(w, w.toUpperCase()); }, w);
      const seq = [];
      for (let i = 0; i < 9; i++) { const st = await page.evaluate(k => { const v = window.__b36.view; return { t: +v.toyT[k].toFixed(3), markT: +(+v.markT).toFixed(3), flash: +v.hitFlash.toFixed(2), rz: +v[k].body.rotation.z.toFixed(3), bb: null }; }, k); seq.push(st); await page.screenshot({ path: OUT + '/toyfx-' + tier + '-' + k + '-' + i + '.png' }); }
      await page.evaluate(() => { window.requestAnimationFrame = window.__raf0; }); await sleep(3500); await page.screenshot({ path: OUT + '/toyfx-' + tier + '-' + k + '-end.png' });
      R.toyfx[tier + '-' + k] = seq; console.log('step toyfx ' + tier + '-' + k + ' ' + JSON.stringify(seq));
    }
    await page.close();
  }
}

if (parts.includes('ban')) {
  R.ban = {};
  for (const [w, h] of [[390, 844], [360, 740], [1366, 768]]) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; }); await sleep(2000);
    const out = [];
    for (const k of ['cow', 'horse', 'fire']) {
      await page.evaluate(k => window.__b36.game.comeTrue(k, k.toUpperCase()), k); await sleep(700);
      out.push(await page.evaluate(() => { const b = document.getElementById('banner'); const r = b.getBoundingClientRect(); return { text: b.textContent, show: b.classList.contains('show'), over: b.scrollWidth - b.clientWidth, l: Math.round(r.left), r: Math.round(r.right), fs: getComputedStyle(b).fontSize, vw: innerWidth }; }));
      await page.screenshot({ path: OUT + '/ban-' + w + '-' + k + '.png' }); await sleep(2500);
    }
    R.ban[w] = out; console.log('step ban ' + w + ' ' + JSON.stringify(out)); await page.close();
  }
}

if (parts.includes('cap')) {
  R.cap = {};
  for (const [w, h, qq] of [[1366, 768, '&strip'], [1920, 1080, '&strip'], [1024, 520, ''], [390, 844, ''], [1366, 768, '']]) {
    const page = await open(w, h, '?show=ep1' + qq); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; }); await sleep(2500);
    const res = await page.evaluate(async () => { const ui = window.__b36.game.ui; const S = ms => new Promise(r => setTimeout(r, ms));
      const L1 = 'And so, from high up at the Pine Cone Station, where the rangers keep their watch over a million acres of timber, the cow is safe, the truck is back in its barn, and the coffee is on the stove for tomorrow morning.';
      const L2 = 'This has been Uncle Sam\u2019s Forest Rangers, a presentation of the National Farm and Home Hour. Good night, everybody.';
      ui.line('RANGER JIM', L1, 'x', 'line'); await S(400); ui.line('ANNOUNCER', L2, 'y', 'line'); await S(600);
      const r = e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); };
      const who = document.getElementById('who'), txt = document.getElementById('text'), ps = [...document.querySelectorAll('#hist p')].filter(p => p.offsetParent && p.getBoundingClientRect().height > 0);
      const wr = who.getBoundingClientRect(), tr = txt.getBoundingClientRect(), hr = document.getElementById('hist').getBoundingClientRect();
      const visTop = Math.max(hr.top, document.getElementById('line').getBoundingClientRect().top);
      return { who: r(who), text: r(txt), hist: r(document.getElementById('hist')), ps: ps.map(r), overlapWho: Math.round(Math.max(0, Math.min(hr.bottom, wr.bottom) - Math.max(hr.top, wr.top, visTop))), whoText: Math.round(Math.max(0, wr.bottom - tr.top)), whoVis: wr.height > 0 && getComputedStyle(who).visibility !== 'hidden' }; });
    await page.screenshot({ path: OUT + '/cap-' + w + 'x' + h + (qq ? 's' : '') + '.png' });
    R.cap[w + 'x' + h + qq] = res; console.log('step cap ' + w + 'x' + h + qq + ' ' + JSON.stringify(res)); await page.close();
  }
}

if (parts.includes('sprobe')) {
  const page = await open(3440, 1440, '?show=ep1'); await play(page); await sleep(3000);
  const r = await page.evaluate(() => { const v = window.__b36.view, cv = document.getElementById('studio'); const g = cv.getContext('2d'); const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
    return { tier: v.tier, alpha: v.alphaCtx, key: v.studioKey, cw: cv.width, ch: cv.height, vis: cv.style.visibility, fit: v.fit && { sx0: v.fit.sx0, sx1: v.fit.sx1, ax: v.fit.ax, aw: v.fit.aw, zPlay: v.fit.zPlay }, p0: px(5, cv.height >> 1), p1: px(cv.width * 0.15 | 0, cv.height >> 1), p2: px(cv.width * 0.3 | 0, cv.height >> 1), p3: px(cv.width >> 1, cv.height >> 1), glRoom: !!v.glRoom, crop: window.__crop }; });
  console.log('step sprobe ' + JSON.stringify(r)); await page.close();
}
if (parts.includes('hit')) {
  R.hit = {};
  for (const [w, h, q] of [[1920, 1080, '?show=ep1'], [1366, 768, '?show=ep1&tier=high&noadapt']]) {
    const page = await open(w, h, q); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; });
    // wait for a live, scored call (not the demo, not a rehearsal), then put the ball on it: the same hit event the sim sends
    // the moment it is found: slow the page's clock to 1/40 (a ~1.5 s screenshot is ~40 ms of game time) and fire the hit
    const id = await page.evaluate(() => new Promise(done => { const g = window.__b36.game, T = window.__b36.view.table, t0 = performance.now(); const f = () => { const c = g.active; if (c && !c.done && c.objId && !c.st.demo && !c.st.pre) { const id = c.objId, kind = T.targets.some(t => t.id === id) ? 'target' : 'bumper'; const raf = window.requestAnimationFrame.bind(window); let base = -1; window.requestAnimationFrame = cb => raf(t => { if (base < 0) base = t; cb(base + (t - base) / 40); }); g.onEvent({ type: 'hit', kind, id, ball: 0 }); done(id); } else if (performance.now() - t0 > 150000) done(null); else setTimeout(f, 50); }; f(); }));
    if (!id) { R.hit[w] = 'no cue'; console.log('step hit ' + w + ' no cue'); await page.close(); continue; }
    const kind = await page.evaluate(id => window.__b36.view.table.targets.some(t => t.id === id) ? 'target' : 'bumper', id);
    const seq = [];
    for (let i = 0; i < 16; i++) { const st = await page.evaluate(id => { const v = window.__b36.view, g = window.__b36.game; return { prev: v.prevCue, fl: +(g.flash.get(id) ?? -1).toFixed(2), act: g.active ? g.active.objId + (g.active.done ? ':done' : '') : null, markT: v.markT, ring: !!(v.markRing && v.markRing.visible), z: +v.view.z.toFixed(3) }; }, id); await page.screenshot({ path: OUT + '/hit-' + w + '-' + String(i + 1).padStart(2, '0') + '.png' }); seq.push({ markT: +(+st.markT).toFixed(3), ring: st.ring, z: st.z, prev: st.prev, fl: st.fl, act: st.act }); if (st.markT >= 0.62 && st.markT < 9) break; }
    R.hit[w] = { id, kind, seq, mark: await page.evaluate(id => { const v = window.__b36.view, T = v.table; const p = T.targets.find(t => t.id === id) || T.circles.find(t => t.id === id); const s = v.screenOf(p.x, p.y, 0); return [Math.round(s.x), Math.round(s.y)]; }, id) };
    console.log('step hit ' + w + ' ' + JSON.stringify(R.hit[w])); await page.close();
  }
}

if (parts.includes('r9')) {
  R.r9 = {};
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep1'); await page.keyboard.down('Space'); await sleep(250);
    const pre = await page.evaluate(() => { const g = window.__b36.game, b = window.__b36.v.board; return { cue: document.getElementById('cue').className, skill: b && b.skill, bskill: (document.getElementById('bskill') || {}).className, lane: g.skillLane }; });
    await sleep(500); await page.screenshot({ path: OUT + '/r9-' + w + '-skill.png' }); await page.keyboard.up('Space');
    R.r9[w + '-skill'] = { pre, after: await page.evaluate(() => ({ cue: document.getElementById('cue').className, bskill: (document.getElementById('bskill') || {}).className, skill: window.__b36.v.board && window.__b36.v.board.skill })) };
    await page.evaluate(() => { const g = window.__b36.game; g.bot = true; g.skipReh = true; }); await sleep(3000);
    await page.evaluate(() => { const g = window.__b36.game; g.lastCombo = { name: 'BACK TO BACK', pts: 2000, t: g.gt }; g.ui.banner('BACK TO BACK +2,000', 'good'); }); await sleep(450);
    R.r9[w + '-combo'] = await page.evaluate(() => { const e = document.getElementById('bcombo'); const r = e ? e.getBoundingClientRect() : null; return { cls: e && e.className, txt: e && e.textContent, r: r && [r.left, r.top, r.right, r.bottom].map(Math.round), board: window.__b36.v.board && window.__b36.v.board.combo2 }; });
    await page.screenshot({ path: OUT + '/r9-' + w + '-combo.png' });
    R.r9[w + '-ev'] = await page.evaluate(() => { const s = document.getElementById('evS'), t = document.getElementById('evT'); return { s: getComputedStyle(s).fontSize, t: getComputedStyle(t).fontSize, sOver: s.scrollHeight - s.clientHeight, txt: s.textContent.slice(0, 80) }; });
    for (const k of ['horse', 'fire']) {
      await page.evaluate(k => window.__b36.game.comeTrue(k, k.toUpperCase()), k); await sleep(5000);
      const key = k === 'fire' ? 'truck' : k; const seq = [];
      for (let i = 0; i < 6; i++) { const bb = await bbox(page, key); const st = await page.evaluate(() => { const g = window.__b36.game, b = g.sim.balls[0]; return { bandB: Math.round(document.getElementById('bg').getBoundingClientRect().bottom), ballY: b ? +b.y.toFixed(2) : null, z: +window.__b36.view.view.z.toFixed(3), flip: Math.round(window.__b36.view.screenOf(0, 0.15, 0).y) }; }); seq.push({ bb, ...st }); if (i === 2) await page.screenshot({ path: OUT + '/r9-' + w + '-park-' + key + '.png' }); await sleep(900); }
      R.r9[w + '-park-' + key] = seq; console.log('step r9 park ' + w + ' ' + key + ' ' + JSON.stringify(seq));
    }
    console.log('step r9 ' + w + ' ' + JSON.stringify({ s: R.r9[w + '-skill'], c: R.r9[w + '-combo'], e: R.r9[w + '-ev'] })); await page.close();
  }
}

if (parts.includes('fitall')) {
  R.fitall = {};
  for (const [w, h] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440]]) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(6000);
    const seq = [];
    for (let i = 0; i < 10; i++) {
      seq.push(await page.evaluate(() => { const v = window.__b36.view, g = window.__b36.game; const bandB = Math.round(document.getElementById('bg').getBoundingClientRect().bottom); const arch = v.screenOf(0, 1.112, 0.06), arch0 = v.screenOf(0, 1.112, 0), fl = v.screenOf(0, 0.03, 0), stall = v.screenOf(0.15, 0.885, 0.08);
        const fa = v.screenOf(-0.0135, 0.3, 0.0135), fb = v.screenOf(0.0135, 0.3, 0.0135); const b = g.sim.balls[0];
        return { bandB, arch: Math.round(arch.y), archGap: Math.round(arch.y - bandB), stallGap: Math.round(stall.y - bandB), flip: Math.round(fl.y), flipGap: Math.round(innerHeight - fl.y), ball03: +(fb.x - fa.x).toFixed(1), z: +v.view.z.toFixed(3), by: b ? +b.y.toFixed(2) : null, cue: !!(g.active && !g.active.done) }; }));
      if (i === 3 || i === 8) await page.screenshot({ path: OUT + '/fit-' + w + 'x' + h + '-' + i + '.png' });
      await sleep(800);
    }
    const mn = k => Math.min(...seq.map(s => s[k])); R.fitall[w + 'x' + h] = { minArchGap: mn('archGap'), minStallGap: mn('stallGap'), minFlipGap: mn('flipGap'), ball03: [mn('ball03'), Math.max(...seq.map(s => s.ball03))], z: [mn('z'), Math.max(...seq.map(s => s.z))], seq };
    console.log('step fitall ' + w + 'x' + h + ' ' + JSON.stringify({ ...R.fitall[w + 'x' + h], seq: undefined })); await page.close();
  }
}
if (parts.includes('foley')) {
  R.foley = {};
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(5000);
    await page.evaluate(() => { const g = window.__b36.game; g.steps = 9; g.flash.set('roll:L', 1.2); g.spinSpeed = 1.4; }); await sleep(300);
    const rects = await page.evaluate(() => { const v = window.__b36.view, T = v.table; const box = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y, hh] of pts) { const q = v.screenOf(x, y, hh); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return [x0, y0, x1, y1].map(Math.round); };
      const trail = box([[-0.19, 0.37, 0], [0.19, 0.37, 0], [-0.19, 0.44, 0], [0.19, 0.44, 0]]); const sp = T.spinner; const spin = box([[sp.x - 0.035, sp.y - 0.03, 0], [sp.x + 0.035, sp.y + 0.03, 0], [sp.x - 0.035, sp.y - 0.03, 0.04], [sp.x + 0.035, sp.y + 0.03, 0.04]]);
      const fa = v.screenOf(-0.0057, 0.41, 0), fb = v.screenOf(0.0057, 0.41, 0), sa = v.screenOf(sp.x - sp.w / 2, sp.y, 0.02), sb = v.screenOf(sp.x + sp.w / 2, sp.y, 0.02);
      return { trail, spin, footPx: +(fb.x - fa.x).toFixed(1), flagPx: +(sb.x - sa.x).toFixed(1), lamps: [...window.__b36.v.lamps.entries()].filter(([k]) => /^(step|roll|spin)/.test(k)).length }; });
    const clip = (r, pad) => ({ x: Math.max(0, r[0] - pad), y: Math.max(0, r[1] - pad), width: Math.min(w, r[2] + pad) - Math.max(0, r[0] - pad), height: Math.min(h, r[3] + pad) - Math.max(0, r[1] - pad) });
    const kick = () => page.evaluate(() => { const g = window.__b36.game; g.spinSpeed = 1.4; g.flash.set('roll:L', 1.2); }); await kick(); await page.screenshot({ path: OUT + '/foley-' + w + '.png' }); await kick(); await page.screenshot({ path: OUT + '/foley-' + w + '-trail.png', clip: clip(rects.trail, 20) }); await page.screenshot({ path: OUT + '/foley-' + w + '-spin.png', clip: clip(rects.spin, 30) });
    await kick(); await sleep(90); await page.screenshot({ path: OUT + '/foley-' + w + '-spin2.png', clip: clip(rects.spin, 30) }); await page.evaluate(() => { window.__b36.game.spinSpeed = 0; }); await sleep(2500); await page.screenshot({ path: OUT + '/foley-' + w + '-spinrest.png', clip: clip(rects.spin, 30) });
    R.foley[w + 'x' + h] = rects;
    for (const k of ['cow', 'horse', 'fire']) { await page.evaluate(k => window.__b36.game.comeTrue(k, k.toUpperCase()), k); await sleep(4500); }
    await sleep(2000);
    const lab = await page.evaluate(() => { const v = window.__b36.view, T = v.table; const out = {};
      for (const id of ['t_thunder', 't_siren', 't_horn']) { const t = T.targets.find(q => q.id === id); const rx = -t.ny, ry = t.nx, fx = t.x + t.nx * 0.0012, fy = t.y + t.ny * 0.0012, hw = t.w / 2; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of [-1, 1]) for (const hh of [0.006, 0.026]) { const q = v.screenOf(fx + rx * hw * s, fy + ry * hw * s, hh); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } out[id] = [x0, y0, x1, y1].map(Math.round); }
      for (const id of ['bumperL', 'bumperR', 'bumperB']) { const c = T.circles.find(q => q.id === id); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (const hh of [0.03, 0.04]) { const q = v.screenOf(c.x + dx * c.r * 0.6, c.y + dy * c.r * 0.6, hh); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } out[id] = [x0, y0, x1, y1].map(Math.round); }
      for (const el of document.querySelectorAll('#plq span')) if (/THUNDER|SIREN|AUTO HORN|COWBELL|COCONUT/.test(el.textContent)) { const r = el.getBoundingClientRect(); out['plq ' + el.textContent] = [r.left, r.top, r.right, r.bottom].map(Math.round); }
      return out; });
    const shot = async () => (await page.screenshot()).toString('base64');
    const on1 = await shot(); await page.evaluate(() => { const v = window.__b36.view; v.__pt = v.placeToy; v.placeToy = function (t) { t.root.visible = false; }; }); await sleep(150); const off = await shot(); await page.evaluate(() => { const v = window.__b36.view; v.placeToy = v.__pt; }); await sleep(150); const on2 = await shot();
    const cover = await page.evaluate(async ([a, b, c, lab]) => { const dec = async s => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const cv = new OffscreenCanvas(bm.width, bm.height); const g = cv.getContext('2d'); g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
      const A = await dec(a), B = await dec(b), C = await dec(c); const o = {};
      for (const [id, r] of Object.entries(lab)) { let n = 0, d = 0; for (let y = Math.max(0, r[1]); y < Math.min(A.height, r[3]); y++) for (let x = Math.max(0, r[0]); x < Math.min(A.width, r[2]); x++) { const i = (y * A.width + x) * 4; const dd = q => Math.abs(q.data[i] - B.data[i]) + Math.abs(q.data[i + 1] - B.data[i + 1]) + Math.abs(q.data[i + 2] - B.data[i + 2]); n++; if (Math.min(dd(A), dd(C)) > 90) d++; } o[id] = { rect: r, hidden: n ? +(d / n).toFixed(3) : null }; }
      return o; }, [on1, off, on2, lab]);
    const toys = {}; for (const k of ['cow', 'horse', 'truck']) toys[k] = await bbox(page, k);
    R.foley[w + 'x' + h].cover = cover; R.foley[w + 'x' + h].toys = toys;
    await page.screenshot({ path: OUT + '/foley-' + w + '-parked.png' });
    console.log('step foley ' + w + 'x' + h + ' ' + JSON.stringify(R.foley[w + 'x' + h])); await page.close();
  }
}

if (parts.includes('cast2')) {
  R.cast2 = {};
  for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080], [3440, 1440], [1366, 1024], [390, 844]]) {
    const page = await open(w, h, '?show=ep1'); await page.screenshot({ path: OUT + '/cast-' + w + 'x' + h + '-title.png' });
    await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(5000);
    const info = await page.evaluate(() => { const c = document.getElementById('cast'); if (!c) return null; const r = el => { if (!el || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return null; const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
      const figs = [...c.querySelectorAll('.fig')].map(f => ({ id: f.dataset.id, r: r(f), vis: getComputedStyle(f.closest('.cg')).display })); const tb = window.__b36.view; return { disp: c.style.display, figs, booth: r(c.querySelector('.booth')), cls: c.className }; });
    await page.screenshot({ path: OUT + '/cast-' + w + 'x' + h + '-play.png' });
    // a wrong sound comes true: every arm up
    await page.evaluate(() => window.__b36.game.comeTrue('cow', 'COWBELL')); await sleep(350); await page.screenshot({ path: OUT + '/cast-' + w + 'x' + h + '-startle.png' });
    const st = await page.evaluate(() => document.getElementById('cast')?.className);
    R.cast2[w + 'x' + h] = { info, st }; console.log('step cast2 ' + w + 'x' + h + ' ' + JSON.stringify(R.cast2[w + 'x' + h]).slice(0, 900)); await page.close();
  }
}
if (parts.includes('apron')) {
  R.apron = {};
  const probe = () => { const r = s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
    const ap = document.getElementById('apcue'); return { wait: !!window.__b36.game.sim.ballOnPlunger(), apcue: r('#apcue'), apCls: ap && ap.className, apText: ap && ap.textContent, launch: r('#launch'), launchCls: document.getElementById('launch')?.className, bandCue: r('#bg .cue'), line: r('#line'), apline: r('#apline'), apLineText: document.getElementById('apline')?.textContent, apClip: (() => { const s = document.querySelector('#apline span'); return !!s && s.scrollWidth > s.clientWidth + 1; })(), tipY: Math.round(Math.min(window.__b36.view.screenOf(-0.022, 0.1045, 0.017).y, window.__b36.view.screenOf(0, 0.1, 0.012).y)), html: document.documentElement.className, call: !!window.__b36.v.board?.call }; };
  for (const [w, h] of (process.env.AP_SIZES || '1280x720,1366x768,1920x1080,3440x1440,1366x1024,390x844').split(',').map(s => s.split('x').map(Number))) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.waitForFunction(() => { const g = window.__b36.game; return g.started && g.sim.ballOnPlunger() && g.sim.balls.length === 1; }, null, { timeout: 30000 }).catch(() => console.log('step apron no wait')); await sleep(400);
    const a = await page.evaluate(probe); await page.screenshot({ path: OUT + '/apron-' + w + 'x' + h + '-launch.png' });
    await page.keyboard.down('Space'); await sleep(450); const a2 = await page.evaluate(probe); await page.screenshot({ path: OUT + '/apron-' + w + 'x' + h + '-pull.png' }); await page.keyboard.up('Space');
    await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; });
    await page.waitForFunction(() => !!window.__b36.v.board?.call && document.querySelector('#cue.live'), null, { timeout: 30000 }).catch(() => {}); await sleep(600);
    const b = await page.evaluate(probe); await page.screenshot({ path: OUT + '/apron-' + w + 'x' + h + '-cue.png' });
    await sleep(2500); const b2 = await page.evaluate(probe); await page.screenshot({ path: OUT + '/apron-' + w + 'x' + h + '-cue2.png' });
    // the line row never reaches up over the flipper tips or the centre post, and never touches the cue card
    const bad = []; for (const q of [a, a2, b, b2]) { if (q.apline && q.apline[1] < q.tipY) bad.push('line over tips ' + q.apline[1] + '<' + q.tipY); if (q.apline && q.apClip) bad.push('line clipped: ' + q.apLineText); for (const o of [q.apcue, q.launch]) if (q.apline && o && o[1] < q.apline[1] + q.apline[3] && o[1] + o[3] > q.apline[1] && o[0] < q.apline[0] + q.apline[2] && o[0] + o[2] > q.apline[0]) bad.push('line over card'); }
    if (bad.length) R.errors.push('apron ' + w + 'x' + h + ': ' + bad.join('; '));
    R.apron[w + 'x' + h] = { launch: a, pull: a2, cue: b, cue2: b2, bad }; console.log('step apron ' + w + 'x' + h + ' ' + JSON.stringify(R.apron[w + 'x' + h]).slice(0, 1400)); await page.close();
  }
}
if (parts.includes('rp')) {
  R.rp = {};
  for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; });
    await page.waitForFunction(() => !!window.__b36.v.board?.call, null, { timeout: 30000 }).catch(() => {});
    await page.evaluate(() => { const g = window.__b36.game; g.dareStart(); g.twist = { id: 'chase', name: 'THE CHASE', text: 'x', t0: g.gt, T: 30, targets: ['t_motor', 't_gears', 't_brakes'], got: ['t_gears'], pts: 0 }; });
    await sleep(2500); await page.screenshot({ path: OUT + '/rp-' + w + '-on.png' });
    const m = await page.evaluate(() => { const r = s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); }; return { tw: r('#btwist'), dr: r('#bdare'), line: r('#line'), text: r('#line .text'), twT: document.getElementById('btwist')?.textContent, drT: document.getElementById('bdare')?.textContent, cls: document.documentElement.className, mode: document.querySelector('#stat .mode')?.className }; });
    await page.evaluate(() => { const g = window.__b36.game; g.twist = null; if (g.dare) g.dare.made = true; }); await sleep(600); await page.screenshot({ path: OUT + '/rp-' + w + '-made.png', clip: { x: 0, y: 0, width: w, height: Math.round(h * 0.3) } });
    R.rp[w] = m; console.log('step rp ' + w + ' ' + JSON.stringify(m)); await page.close();
  }
}
if (parts.includes('labels')) {
  for (const [w, h] of [[1366, 768], [1920, 1080], [390, 844]]) {
    const page = await open(w, h, '?show=ep1'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; });
    await page.waitForFunction(() => !!window.__b36.v.board?.call, null, { timeout: 30000 }).catch(() => {}); await sleep(1500);
    const m = await page.evaluate(() => { const ics = [...document.querySelectorAll('#plq .ic')]; const rs = ics.map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height), e.className]; }); return { n: ics.length, rs: rs.slice(0, 20) }; });
    await page.screenshot({ path: OUT + '/labels-' + w + '.png' });
    console.log('step labels ' + w + ' ' + JSON.stringify(m).slice(0, 1200)); await page.close();
  }
}
if (parts.includes('tfps')) {
  R.tfps = {};
  const fps = (page, ms = 3000) => page.evaluate(ms => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }), ms);
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep1'); await sleep(3000); const o = {};
    o.gpu = await page.evaluate(() => String(window.__gpu || '')); o.title = await fps(page); o.perfT = await page.evaluate(() => window.__perf);
    o.draws0 = await page.evaluate(() => window.__b36.view.draws); await sleep(2000); o.drawsPerS = (await page.evaluate(() => window.__b36.view.draws) - o.draws0) / 2;
    await page.evaluate(() => window.__b36.view.setRenderEvery(100000)); await sleep(300); o.title_no3d = await fps(page);
    await page.evaluate(() => { window.__b36.view.setRenderEvery(2); const s = document.getElementById('studio'); if (s) s.style.visibility = 'hidden'; }); await sleep(300); o.title_nostudio = await fps(page);
    await page.evaluate(() => { const s = document.getElementById('studio'); if (s) s.style.visibility = ''; const t = document.getElementById('title'); if (t) t.style.visibility = 'hidden'; }); await sleep(300); o.title_nocard = await fps(page);
    await page.evaluate(() => { const t = document.getElementById('title'); if (t) t.style.visibility = ''; const b = document.getElementById('bg'); if (b) b.style.visibility = 'hidden'; }); await sleep(300); o.title_noband = await fps(page);
    await page.evaluate(() => { const b = document.getElementById('bg'); if (b) b.style.visibility = ''; const c = document.getElementById('cast'); if (c) c.style.visibility = 'hidden'; }); await sleep(300); o.title_nocast = await fps(page);
    await page.evaluate(() => { const c = document.getElementById('cast'); if (c) c.style.visibility = ''; });
    await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(4000); o.play = await fps(page); o.perfP = await page.evaluate(() => window.__perf);
    R.tfps[w] = o; console.log('step tfps ' + w + ' ' + JSON.stringify(o)); await page.close();
  }
}
if (parts.includes('scfit')) {
  R.scfit = {};
  for (const ep of ['ep1', 'ep2', 'ep3']) for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=' + ep); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(2500);
    const m = await page.evaluate(() => { const s = document.getElementById('scene'); if (!s) return null; return { t: s.textContent, sw: s.scrollWidth, cw: s.clientWidth, fs: getComputedStyle(s).fontSize }; });
    if (ep !== 'ep1') await page.screenshot({ path: OUT + '/scfit-' + ep + '-' + w + '.png', clip: { x: 0, y: 0, width: w, height: Math.round(h * 0.3) } });
    R.scfit[ep + '-' + w] = m; console.log('step scfit ' + ep + ' ' + w + ' ' + JSON.stringify(m)); await page.close();
  }
}
if (parts.includes('cards')) {
  R.cards = {};
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep2'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(3000);
    const m = await page.evaluate(() => { const v = window.__b36.view; return (v.cards || []).map(c => { const r = c.el.getBoundingClientRect(); return [c.el.className, ...[r.left, r.top, r.width, r.height].map(Math.round)].join(' '); }); });
    const vis = m.filter(s => !s.includes('hid')); R.cards[w] = { n: m.length, shown: vis.length, sample: vis.slice(0, 5) };
    const r0 = vis.length ? vis[0].split(' ').slice(1).map(Number) : [0, 0, 0, 0];
    await page.screenshot({ path: OUT + '/cards-' + w + '.png' });
    await page.screenshot({ path: OUT + '/cards-' + w + '-zoom.png', clip: { x: Math.round(w * 0.2), y: Math.round(h * 0.25), width: Math.round(w * 0.45), height: Math.round(h * 0.45) } });
    console.log('step cards ' + w + ' ' + JSON.stringify(R.cards[w])); await page.close();
  }
}
if (parts.includes('evfit')) {
  R.evfit = {};
  for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep2'); await play(page); await sleep(1800);
    await page.evaluate(() => window.__b36.game.ev('TWO WAYS TO WIN', 'Clean: most gold cues on the mark. Wild: shoot the red temptations straight off a flipper and still answer the cues. Too much dead air is a flop.', 'info')); await sleep(400);
    const m = await page.evaluate(() => { const e = document.getElementById('evS'), bg = document.getElementById('bg'), ev = document.getElementById('event'); const r = e.getBoundingClientRect(), b = bg.getBoundingClientRect(), s = document.querySelector('#bg .stat')?.getBoundingClientRect();
      return { t: e.textContent, fs: getComputedStyle(e).fontSize, clamp: e.style.getPropertyValue('-webkit-line-clamp'), sh: e.scrollHeight, ch: e.clientHeight, rect: [r.left, r.top, r.width, r.height].map(Math.round), bgBottom: Math.round(b.bottom), evT: document.getElementById('evT').textContent }; });
    await page.screenshot({ path: OUT + '/evfit-' + w + '.png', clip: { x: 0, y: 0, width: w, height: Math.round(h * 0.25) } });
    R.evfit[w] = m; console.log('step evfit ' + w + ' ' + JSON.stringify(m)); await page.close();
  }
}
if (parts.includes('mini')) {
  R.mini = {};
  for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
    const page = await open(w, h, '?show=ep2'); await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; });
    await page.waitForFunction(() => { const c = document.getElementById('callout'); return c && !c.classList.contains('hidden') && document.documentElement.classList.contains('apcue'); }, null, { timeout: 60000 }).catch(() => {});
    await sleep(700);
    const m = await page.evaluate(() => { const c = document.getElementById('callout'), r = c.getBoundingClientRect(), ring = document.getElementById('cring'); const rr = ring.getBoundingClientRect();
      return { cls: c.className, rect: [r.left, r.top, r.width, r.height].map(Math.round), ring: ring.style.display + ' ' + [rr.left, rr.top].map(Math.round), apcue: document.documentElement.classList.contains('apcue'), cue: window.__b36.v.cueId }; });
    await page.screenshot({ path: OUT + '/mini-' + w + '.png' });
    R.mini[w] = m; console.log('step mini ' + w + ' ' + JSON.stringify(m)); await page.close();
  }
}
if (parts.includes('ballfx')) {
  // u7 C/D/E: the ball at speed, the plaque prints, and the canvas width over 24 s of bot play at 1280x720 (software GL)
  const page = await open(1280, 720); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; }); R.ballfx = { pr: [] };
  for (let i = 0; i < 12; i++) { await sleep(2000); R.ballfx.pr.push(await page.evaluate(() => ({ cw: window.__b36.view.renderer.domElement.width, ...(window.__perf || {}) })));
    if (i % 3 === 2) await page.screenshot({ path: OUT + '/ballfx-1280-' + i + '.png' }); }
  R.ballfx.ic = await page.evaluate(() => [...document.querySelectorAll('#plq .ic, #plq .tc')].slice(0, 6).map(e => [e.className, e.width, e.height, e.style.width, e.style.transform.slice(0, 60)]));
  console.log('step ballfx ' + JSON.stringify(R.ballfx)); await page.close();
}
if (parts.includes('moment')) {
  // the story moment (u7 A): slow motion, push-in on the toy, the cover line big beside it, the cast jumping; then back
  R.moment = {};
  for (const [w, h, toys] of [[1280, 720, ['cow', 'fire', 'storm', 'horse']], [1920, 1080, ['cow']], [1366, 768, ['horse']]]) {
    const page = await open(w, h); await play(page); await page.evaluate(() => { window.__b36.game.skipReh = true; }); await sleep(3000);
    for (const toy of toys) {
      await page.evaluate(toy => { const g = window.__b36.game; const o = g.__view0 ||= g.view.bind(g); const t0 = performance.now();
        g.comeTrue(toy, toy.toUpperCase());
        g.view = v => { o(v); const age = (performance.now() - t0) / 1000; if (age < 4) v.cast = { who: 'BESS, COVERING', text: toy === 'cow' ? "Heavens, Jim, a cow has wandered into the ranger station!" : toy === 'storm' ? "Good gracious, it's raining right inside the cabin!" : toy === 'horse' ? "That's no motor car, Jim, that's a horse!" : "The fire brigade? Somebody call the fire brigade!", age, len: 4 }; };
      }, toy);
      const seq = []; const t0 = Date.now();
      for (const at of [0.35, 0.8, 1.4, 2.2, 3.4]) { await sleep(Math.max(0, at * 1000 - (Date.now() - t0)));
        const s = await page.evaluate(() => { const v = window.__b36.view, e = document.getElementById('castcap'), b = e.getBoundingClientRect(), c = document.getElementById('cast');
          return { mt: +v.mom.t.toFixed(2), ts: +v.timeScale.toFixed(2), vz: +v.vz.toFixed(3), cap: e.className, r: [b.left, b.top, b.right, b.bottom].map(Math.round), fs: getComputedStyle(e.lastElementChild).fontSize, startle: c?.classList.contains('startle'), casts: document.querySelectorAll('#cast').length }; });
        seq.push(s); await page.screenshot({ path: OUT + '/moment-' + w + '-' + toy + '-' + at + '.png' }); }
      R.moment[w + '-' + toy] = seq; console.log('step moment ' + w + ' ' + toy + ' ' + JSON.stringify(seq));
      await page.evaluate(() => { const g = window.__b36.game; g.view = g.__view0; }); await sleep(1500);
    }
    await page.close();
  }
}
// ghosting (u7 B): switch shows on the title (rebuilds the view) and count the cast sets
if (parts.includes('ghost')) {
  const page = await open(1366, 768); const n0 = await page.evaluate(() => document.querySelectorAll('#cast').length);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await sleep(900); }
  const n1 = await page.evaluate(() => ({ cast: document.querySelectorAll('#cast').length, figs: document.querySelectorAll('#cast .fig').length, signs: document.querySelectorAll('#cast .sign').length, mics: document.querySelectorAll('#cast .mic').length }));
  R.ghost = { before: n0, after: n1 }; await page.screenshot({ path: OUT + '/ghost-1366.png' }); console.log('step ghost ' + JSON.stringify(R.ghost)); await page.close();
}
if (parts.includes('attract')) {
  R.attract = {};
  const waitT = (page, t) => page.waitForFunction(t => window.__demo && window.__demo.t >= t, t, { timeout: 40000, polling: 50 });
  const fps = (page, ms = 3000) => page.evaluate(ms => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }), ms);
  const probe = page => page.evaluate(() => { const v = window.__b36.view, g = window.__b36.game; const r = e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const L = (v.plq || []).slice(0, 4).map(q => ({ l: q.label, el: r(q.el), s: (p => [Math.round(p.x), Math.round(p.y)])(v.screenOf(q.x, q.y, 0.001)), cls: q.el.className }));
    const I = (v.plqIc || []).slice(0, 2).map(q => ({ p: q.prop, el: r(q.el), s: (p => [Math.round(p.x), Math.round(p.y)])(v.screenOf(q.x, q.y, 0.001)) }));
    const card = document.querySelector('.tcard'); const cc = document.getElementById('castcap'); const bn = document.getElementById('attbn'); const cast = document.getElementById('cast');
    return { t: +window.__demo.t.toFixed(2), flags: [...g.flags], cow: !!g.cow.on, horse: !!g.horse.on, storm: +g.storm.toFixed(2), card: card && r(card), cardScroll: card && [card.scrollHeight, card.clientHeight], castcap: cc && cc.className + ' ' + r(cc) + ' ' + cc.textContent, attbn: bn && bn.className + ' ' + r(bn) + ' ' + bn.textContent, cast: cast && getComputedStyle(cast).display, figs: [...document.querySelectorAll('#cast .fig')].map(f => f.dataset.id + (f.classList.contains('lit') ? '*' : '')).join(','), startle: cast && cast.classList.contains('startle'), L, I, ctx: (g.audio.ctx || g.audio.ac || {}).state || null };
  });
  for (const [w, h] of [[1366, 768], [1920, 1080], [1280, 720]]) {
    const page = await open(w, h, '?show=ep2'); const o = { load: await page.evaluate(() => +window.__demo.t.toFixed(2)) };
    // the demo's calls run on its own events (a call waits for a ball it can cradle): each tag waits for its moment
    const D = (js, arg) => page.waitForFunction(js, arg, { timeout: 45000, polling: 30 });
    const hitAt = i => D(i => { const L = window.__demo.log[i]; return L && L.hit != null; }, i).then(() => page.evaluate(i => window.__demo.log[i].hit, i));
    const atT = t => D(t => window.__demo.t >= t, t);
    const shot = async (tag, beat) => { await D(b => { const d = window.__demo, L = d.log[d.log.length - 1]; return d.beat === b && d.phase === 'shot' && d.pt > (L.d || 0) / 1000 + 0.13; }, beat).catch(() => {}); await page.screenshot({ path: OUT + '/attract-' + w + '-' + tag + '.png' }); o[tag] = { t: await page.evaluate(() => +window.__demo.t.toFixed(2)), phase: await page.evaluate(() => window.__demo.phase) }; };
    const snap = async tag => { await page.screenshot({ path: OUT + '/attract-' + w + '-' + tag + '.png' }); o[tag] = await probe(page); };
    await atT(0.4); await snap('a-held');
    await shot('a-shot', 0);
    let hh = await hitAt(0); await atT(hh + 0.65);
    o.mouth = await page.evaluate(() => new Promise(res => { const s = []; let n = 0; const f = () => { s.push([...document.querySelectorAll('#cast .mouth')].filter(m => m.dataset.v).map(m => m.closest('.fig').dataset.id + ':' + m.dataset.v).join('') || '-'); if (++n < 30) setTimeout(f, 40); else res(s.join(' ')); }; f(); }));
    o.castKey = await page.evaluate(() => window.__b36.view.castFig && window.__b36.view.castFig.key);
    if (w === 1920) { await page.waitForFunction(() => document.querySelector('#cast .mouth.o'), null, { timeout: 3000, polling: 20 }).catch(() => {}); await page.screenshot({ path: OUT + '/attract-1920-mouth.png', clip: { x: 0, y: 700, width: 420, height: 380 } }); }
    await atT(hh + 1.3); await snap('b-cow'); await atT(hh + 2.9); await snap('c-cow2');
    await shot('d-shot', 1); hh = await hitAt(1); await atT(hh + 2.2); await snap('d-storm');
    await shot('e-shot', 2); hh = await hitAt(2); await atT(hh + 2.2); await snap('e-horse');
    await D(() => window.__demo.phase === 'tidy'); await atT(await page.evaluate(() => window.__demo.t) + 0.8); await snap('f-tidy');
    o.log = await page.evaluate(() => window.__demo.log);
    if (w !== 1280) { o.fps = await fps(page); o.d0 = await page.evaluate(() => window.__b36.view.draws); await sleep(2000); o.drawsPerS = (await page.evaluate(() => window.__b36.view.draws) - o.d0) / 2; o.perf = await page.evaluate(() => window.__perf); }
    R.attract[w] = o; console.log('step attract ' + w + ' ' + JSON.stringify(o).slice(0, 3000)); await page.close();
  }
  // the second loop and the press that starts the show: the demo's banner, caption and cast state are gone in play
  const page = await open(1366, 768, '?show=ep2'); await page.waitForFunction(() => window.__demo && window.__demo.log[0] && window.__demo.log[0].hit != null, null, { timeout: 30000 }); await sleep(800); await page.keyboard.press('Space'); await sleep(2500);
  R.attract.after = await page.evaluate(() => ({ bot: window.__b36.game.bot, flips: window.__b36.game.sim.flippers.map(f => f.pressed), attbn: document.getElementById('attbn').className, castcap: document.getElementById('castcap').className, state: window.__b36.state, attract: window.__b36.game.attractMode, flags: [...window.__b36.game.flags], cow: !!window.__b36.game.cow.on }));
  await page.screenshot({ path: OUT + '/attract-1366-g-play.png' }); console.log('step attract after ' + JSON.stringify(R.attract.after)); await page.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 1)); console.log('ERRS ' + JSON.stringify(R.errors) + ' CONSOLE ' + JSON.stringify(R.console.slice(0, 8)));
await browser.close(); process.exit(0);
