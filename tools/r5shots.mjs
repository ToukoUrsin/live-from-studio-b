// Round 5: one set of plaque names per show (after the show switch too), names fade under the ball, and the view recovers
// from a lost context or a blank frame. node tools/r5shots.mjs TAG [baseSiteDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'r5'; const BASE = process.argv[3] ? path.resolve(process.argv[3]) : null; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
async function serve(dir) { const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); return srv.address().port; }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { errors: [], console: [], aa: [], notes: [] }; const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(w, h, qs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto('http://localhost:' + port + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  return page;
}
const T0 = Date.now(); const step = m => console.log('step ' + ((Date.now() - T0) / 1000).toFixed(0) + 's ' + m);
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]);
const shot = (page, name, clip) => page.screenshot({ path: OUT + '/' + name + '.png', ...(clip ? { clip } : {}) });
async function frameDraws(page, secs) {
  const d0 = await page.evaluate(() => window.__b36.view.draws);
  const s = await within(page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1) }); }; requestAnimationFrame(f); }), secs), secs * 1000 + 20000, 'frameDraws');
  const d1 = await page.evaluate(() => window.__b36.view.draws); s.draws = +((d1 - d0) / secs).toFixed(1); return s;
}
// A/B: the whole default path (adaptive ladder on) with the bot playing, 30 s, this build vs BASE, interleaved
async function abPlay(p, label) {
  step('ab ' + label);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => rep.errors.push(label + ': ' + String(e).slice(0, 300)));
  await page.goto('http://localhost:' + p + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
  const r = await frameDraws(page, 20); r.marks = await page.evaluate(() => document.querySelectorAll('#edgemk .emk:not([style*="none"])').length + (document.getElementById('callout').classList.contains('up') ? 1 : 0));
  rep.ab.push({ label, ...r }); await page.close();
}

const lumOf = async (page, clip) => { const b64 = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async d => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = 80; c.height = 60; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 80, 60); const px = g.getImageData(0, 0, 80, 60).data; let s = 0; for (let k = 0; k < px.length; k += 4) s += px[k] + px[k + 1] + px[k + 2]; return +(s / (px.length / 4) / 3).toFixed(1); }, b64); };
// the names layer: one #plq, one span per plaque of the current show, each on its plaque (distance from its projected anchor)
const names = () => { const v = window.__b36.view; const boxes = document.querySelectorAll('#plq'); const spans = [...document.querySelectorAll('#plq .pl')];
  let worst = 0; for (const L of v.plq) { const p = v.screenOf(L.x, L.y, 0.001); const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px/.exec(L.el.style.transform); if (!m) { worst = 999; continue; } worst = Math.max(worst, Math.hypot(+m[1] - p.x, +m[2] - p.y)); }
  return { boxes: boxes.length, spans: spans.length, plaques: v.plq.length, inDom: v.plq.every(L => L.el.isConnected), worstPx: +worst.toFixed(1), labels: v.plq.map(L => L.label).join('|'), hid: spans.filter(s => s.classList.contains('hid')).length, show: window.__b36.show, recovers: window.__b36.recovers.length, health: v.health }; };
async function epShots(tierQs, w, h, from) {
  const tag = (tierQs ? 'hi' : 'low') + '-' + from + '-sw-' + w + 'x' + h; step(tag);
  const page = await open(w, h, '?show=' + from + tierQs); await sleep(800);
  await page.evaluate(() => window.__b36.switchShow(1)); await sleep(1500); // the show select rebuilds the view: the old names must go
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(5000);
  await page.waitForFunction(() => document.querySelector('#cue.live'), null, { timeout: 40000 }).catch(() => {}); await sleep(400);
  const n = await page.evaluate(names); await shot(page, tag); rep.names.push({ tag, ...n }); await page.close();
}
try {
  rep.names = []; rep.black = []; rep.ab = []; rep.rec = [];
  for (const tq of ['', '&tier=high&noadapt']) for (const [w, h] of [[1280, 720], [1920, 1080]]) for (const from of ['ep1', 'ep2']) await epShots(tq, w, h, from);
  // a ball parked on a plaque hides that name
  { step('ball-over'); const page = await open(1280, 720, '?show=ep2'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(4000);
    for (const i of [0, 5]) {
      const r = await page.evaluate(i => { const B = window.__b36; B.setPaused(true); document.getElementById('pause').style.display = 'none'; const L = B.view.plq[i]; const b = B.game.sim.balls[0]; b.x = L.x + (L.align === 'left' ? 0.02 : L.align === 'right' ? -0.02 : 0); b.y = L.y; b.vx = b.vy = 0; return { label: L.label, x: L.x, y: L.y }; }, i);
      await sleep(500); const n = await page.evaluate(names); const p = await page.evaluate(i => { const v = window.__b36.view, L = v.plq[i]; return { ...v.screenOf(L.x, L.y, 0), hid: L.el.classList.contains('hid') }; }, i);
      rep.rec.push({ k: 'ball-over', ...r, hid: p.hid, hidCount: n.hid });
      await shot(page, 'ballover-' + i, { x: Math.max(0, Math.round(p.x - 160)), y: Math.max(0, Math.round(p.y - 90)), width: 320, height: 180 });
    }
    await page.evaluate(() => { const B = window.__b36; document.getElementById('pause').style.display = ''; B.setPaused(false); }); await sleep(1500);
    rep.rec.push({ k: 'after-unpause', hid: (await page.evaluate(names)).hid });
    // context loss: the browser never gives it back here, so the view must rebuild itself
    step('ctx-loss'); await page.evaluate(() => { window.__b36.view.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); }); await sleep(800);
    rep.rec.push({ k: 'lost-0.8s', lum: await lumOf(page, { x: 150, y: 120, width: 700, height: 480 }), ...(await page.evaluate(names)) });
    await sleep(2500); rep.rec.push({ k: 'lost+3.3s', lum: await lumOf(page, { x: 150, y: 120, width: 700, height: 480 }), ...(await page.evaluate(names)) }); await shot(page, 'after-ctxloss');
    // a blank frame with a live context (scene hidden): two blank probes, then a rebuild
    step('blank'); await page.evaluate(() => { window.__b36.view.scene.visible = false; }); await sleep(1000);
    rep.rec.push({ k: 'blank-1s', lum: await lumOf(page, { x: 150, y: 120, width: 700, height: 480 }), ...(await page.evaluate(names)) });
    await sleep(9000); rep.rec.push({ k: 'blank+10s', lum: await lumOf(page, { x: 150, y: 120, width: 700, height: 480 }), ...(await page.evaluate(names)) }); await shot(page, 'after-blank');
    rep.rec.push({ k: 'play-on', state: await page.evaluate(() => ({ state: window.__b36.state, gt: window.__b36.game.gt, balls: window.__b36.game.sim.balls.length })) });
    await page.close(); }
  // the black capture seen once at 1440x900: ladder steps resize the canvas; captures right through them
  { step('black'); const page = await open(1440, 900, '?show=ep1'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
    for (let i = 0; i < 24; i++) { await sleep(i ? 350 : 600); rep.black.push(await lumOf(page, { x: 100, y: 100, width: 800, height: 600 })); }
    rep.blackPerf = await page.evaluate(() => ({ perf: window.__perf, health: window.__b36.view.health, recovers: window.__b36.recovers })); await page.close(); }
  // resize storm: canvas sizes change every 120 ms, capture between
  { step('resize'); const page = await open(1280, 720, '?show=ep2'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(2000); rep.resize = [];
    for (const [w, h] of [[1440, 900], [1366, 768], [1920, 1080], [1280, 720], [1536, 864], [1024, 640]]) { await page.setViewportSize({ width: w, height: h }); await sleep(120); rep.resize.push(await lumOf(page, { x: Math.round(w * 0.15), y: Math.round(h * 0.15), width: Math.round(w * 0.45), height: Math.round(h * 0.6) })); }
    await page.close(); }
  if (BASE) { const pb = await serve(BASE); for (let i = 0; i < 3; i++) { await abPlay(port, 'new'); await abPlay(pb, 'base'); } }
} catch (e) { rep.fatal = String(e.stack || e).slice(0, 800); }
fs.writeFileSync(OUT + '/r5.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep, null, 1).slice(0, 9000));
await browser.close(); srv.close(); process.exit(0);
