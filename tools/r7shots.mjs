// Round 7 (judge queue): play framing at laptop sizes (whole table + lit target in frame), ep1 arch, the cow's lane,
// the 800x500 title, a 390px touch phone (tap prompt, #go, tap zones), software-GL title/play fps and internal size. node tools/r7shots.mjs TAG [baseSiteDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, devices } from 'playwright';
const TAG = process.argv[2] || 'r7'; const BASE = process.argv[3] ? path.resolve(process.argv[3]) : null; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
async function serve(dir) { const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); return srv.address().port; }
const port = await serve(SITE); const bport = BASE ? await serve(BASE) : null;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { errors: [], console: [], frame: [], misc: [], title: [], perf: [] }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(); const step = m => console.log('step ' + ((Date.now() - T0) / 1000).toFixed(0) + 's ' + m);
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]);
async function open(p, w, h, qs, label, ctxOpts) {
  const ctx = ctxOpts ? await browser.newContext(ctxOpts) : null;
  const page = ctx ? await ctx.newPage() : await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(label + ': ' + String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(label + ' ' + m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto('http://localhost:' + p + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  page.done = async () => { await page.close(); if (ctx) await ctx.close(); }; return page;
}
// where the table's far end and the called target land on screen
const probe = () => { const B = window.__b36, v = B.view; const W = innerWidth - (v.backglassW || 0);
  const top = v.screenOf(0, 1.112, 0.03), bl = v.screenOf(-0.3, 0, 0), br = v.screenOf(0.3, 0, 0); const co = document.getElementById('callout');
  let lit = null; if (v.coId && co && !co.classList.contains('hidden')) { const q = v.objXY(v.coId, 0.01); if (q) { const p = v.screenOf(q.x, q.y, 0.02); lit = { id: v.coId, x: Math.round(p.x), y: Math.round(p.y), inside: p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= innerHeight } } }
  return { z: +v.view.z.toFixed(2), top: Math.round(top.y), botL: Math.round(bl.y), lit }; };
async function framing(p, label, w, h) {
  const tag = label + '-' + w + 'x' + h; step('framing ' + tag);
  const page = await open(p, w, h, '?show=ep2', tag); await sleep(600);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(2500);
  const s = []; for (let k = 0; k < 40; k++) { s.push(await page.evaluate(probe)); if (k === 8 || k === 22 || k === 36) await page.screenshot({ path: OUT + '/' + tag + '-play' + k + '.png' }); await sleep(400); }
  const tops = s.map(q => q.top), lits = s.filter(q => q.lit);
  rep.frame.push({ tag, n: s.length, topMin: Math.min(...tops), topMax: Math.max(...tops), topOff: tops.filter(t => t < 0).length, litN: lits.length, litOff: lits.filter(q => !q.lit.inside).map(q => q.lit.id + '@' + q.lit.x + ',' + q.lit.y), zMin: Math.min(...s.map(q => q.z)), zMax: Math.max(...s.map(q => q.z)) });
  await page.done();
}
async function misc() {
  step('ep1 title + arch'); let page = await open(port, 1920, 1080, '?show=ep1&tier=high&noadapt', 'ep1'); await sleep(1500); await page.screenshot({ path: OUT + '/ep1-title.png' });
  const arch = await page.evaluate(() => { const v = window.__b36.view; const a = v.screenOf(-0.2, 1.11, 0), b = v.screenOf(0.2, 0.98, 0); return { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), width: Math.round(Math.abs(b.x - a.x)), height: Math.round(Math.abs(b.y - a.y)) }; });
  if (arch.width > 4 && arch.height > 4) await page.screenshot({ path: OUT + '/ep1-arch.png', clip: arch }); await page.done();
  step('cow'); page = await open(port, 1920, 1080, '?show=ep2&tier=high&noadapt', 'cow'); await sleep(600);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
  await page.evaluate(() => window.__b36.game.comeTrue('cow', 'COWBELL')); const cs = [];
  for (let k = 0; k < 12; k++) { await sleep(500); cs.push(await page.evaluate(() => { const c = window.__b36.game.cow; return c ? [+c.x.toFixed(3), +(c.y ?? 0).toFixed(3)] : null; })); if (k === 6) { await page.evaluate(() => { const B = window.__b36; B.setPaused(true); document.getElementById('pause').style.display = 'none'; const b = B.game.sim.balls[0]; if (b) { b.x = 0.25; b.y = 0.95; b.vx = b.vy = 0; } }); await sleep(500); await page.screenshot({ path: OUT + '/cow.png' }); await page.evaluate(() => { window.__b36.setPaused(false); document.getElementById('pause').style.display = ''; }); } }
  rep.misc.push({ cow: cs }); await page.done();
}
const rect = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.width > 0, txt: (e.innerText || '').slice(0, 60) }; };
async function titleCard(p, label, w, h, ctxOpts) {
  const tag = label + '-' + w + 'x' + h; step('title ' + tag);
  const page = await open(p, w, h, '?show=ep2', tag, ctxOpts); await sleep(1500); await page.screenshot({ path: OUT + '/' + tag + '-title.png' });
  const r = await page.evaluate(rect => { const R = new Function('return ' + rect)(); const card = document.querySelector('#title .tcard'); const cr = card.getBoundingClientRect();
    return { vw: innerWidth, vh: innerHeight, card: { y: Math.round(cr.y), h: Math.round(cr.height), bottom: Math.round(cr.bottom) }, go: R('#go'), logo: R('#title h1'), hint: R('.t-touch'), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }; }, rect.toString());
  const rec = { tag, ...r };
  if (ctxOpts) { // tap GO like a thumb would
    try { await page.tap('#go', { timeout: 4000 }); rec.tapped = true; } catch (e) { rec.tapped = String(e).slice(0, 120); }
    await sleep(1500); rec.live = await page.evaluate(() => document.getElementById('title').classList.contains('hidden') && !window.__b36.game.attractMode);
    rec.tapz = await page.evaluate(rect => new Function('return ' + rect)()('#tapz'), rect.toString()); await page.screenshot({ path: OUT + '/' + tag + '-play.png' });
    await sleep(6000); rec.tapzLater = await page.evaluate(rect => new Function('return ' + rect)()('#tapz'), rect.toString());
  }
  rep.title.push(rec); await page.done();
}
async function fps(page, secs) {
  const d0 = await page.evaluate(() => window.__b36.view.draws);
  const s = await within(page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1) }); }; requestAnimationFrame(f); }), secs), secs * 1000 + 30000, 'fps');
  const d1 = await page.evaluate(() => window.__b36.view.draws); s.draws = +((d1 - d0) / secs).toFixed(1);
  Object.assign(s, await page.evaluate(() => { const c = window.__b36.view.renderer.domElement, st = document.getElementById('studio'); return { perf: window.__perf || null, js: window.__js || null, gl: c.width + 'x' + c.height, css: Math.round(c.getBoundingClientRect().width) + 'x' + Math.round(c.getBoundingClientRect().height), studio: st ? st.width + 'x' + st.height : null }; }));
  return s;
}
async function perf(p, label, w, h) {
  const tag = label + '-' + w + 'x' + h; step('perf ' + tag);
  const page = await open(p, w, h, '?show=ep1', 'perf-' + tag); await sleep(3000);
  const title = await fps(page, 8);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(8000);
  const play = await fps(page, 15); await page.screenshot({ path: OUT + '/' + tag + '-perf-play.png' });
  rep.perf.push({ tag, title, play }); await page.done();
}
try {
  if (process.env.ONLY_PHONE) { await titleCard(port, 'phone', 390, 844, { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }); throw new Error('phone only'); }
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [1280, 800]]) await framing(port, 'new', w, h);
  if (bport) await framing(bport, 'base', 1280, 720);
  await misc();
  await titleCard(port, 'new', 800, 500); if (bport) await titleCard(bport, 'base', 800, 500);
  await titleCard(port, 'phone', 390, 844, { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  await titleCard(port, 'new', 1280, 720);
  for (let k = 0; k < 2; k++) for (const [w, h] of [[1280, 720], [1920, 1080]]) { await perf(port, 'new', w, h); if (bport) await perf(bport, 'base', w, h); }
} catch (e) { rep.errors.push('runner: ' + String(e).slice(0, 400)); }
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep)); await browser.close(); process.exit(0);
