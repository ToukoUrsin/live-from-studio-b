// Round 4: while a cue is open, is every must-see object (called target + armed temptations) on screen or marked at the edge?
// node tools/r4shots.mjs TAG
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'r4'; const BASE = process.argv[3] ? path.resolve(process.argv[3]) : null; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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
// freeze the game and pull the camera back to the whole table (the attract framing), pause card hidden
async function wide(page, name) {
  await page.evaluate(() => { window.__b36.setPaused(true); window.__b36.game.attractMode = true; document.getElementById('pause').style.display = 'none'; });
  await sleep(1600); await shot(page, name);
  await page.evaluate(() => { window.__b36.game.attractMode = false; document.getElementById('pause').style.display = ''; window.__b36.setPaused(false); });
}

async function frameDraws(page, secs) {
  const d0 = await page.evaluate(() => window.__b36.view.draws);
  const s = await within(page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1) }); }; requestAnimationFrame(f); }), secs), secs * 1000 + 20000, 'frameDraws');
  const d1 = await page.evaluate(() => window.__b36.view.draws); s.draws = +((d1 - d0) / secs).toFixed(1); return s;
}
// one sample: for each object the player must see during an open cue, is it on screen, marked at the edge, or lost?
const probe = () => {
  const B = window.__b36, g = B.game, v = B.view, c = g.active; if (!c || c.done || !c.objId || !v.objXY) return null;
  const f = v.fit; const ids = [c.objId, ...c.armed.map(p => g.objOfProp(p)?.id).filter(Boolean)];
  const co = document.getElementById('callout'); const out = { cueK: +v.cueK.toFixed(2), ballY: Math.max(...g.sim.balls.map(b => b.y), -9), items: [] };
  ids.forEach((id, i) => { const q = v.objXY(id, 0.01); if (!q) return; const p = v.screenOf(q.x, q.y, 0.02);
    const inside = p.x > f.ax && p.x < f.ax + f.aw && p.y > f.ay && p.y < f.ay + f.ah;
    const marked = i === 0 ? (co.classList.contains('up') && !co.classList.contains('hidden')) : v.mk.some(m => m.id === id && m.el.style.display !== 'none');
    out.items.push({ id, cue: i === 0, inside, marked }); });
  return out;
};
async function watch(prefix, qs, secs) {
  step('watch ' + prefix);
  const page = await open(1280, 720, qs); await sleep(800);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
  const st = { samples: 0, cueSamples: 0, objSamples: 0, inside: 0, marked: 0, lost: 0, lostIds: {}, hiBallCue: 0, hiBallTopIn: 0 }; let nMk = 0, nTop = 0, nLost = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    const s = await within(page.evaluate(probe), 15000, 'probe'); st.samples++;
    if (s) {
      st.cueSamples++; let anyMk = false, anyLost = false;
      for (const it of s.items) { st.objSamples++; if (it.inside) st.inside++; else if (it.marked) { st.marked++; anyMk = true; } else { st.lost++; anyLost = true; st.lostIds[it.id] = (st.lostIds[it.id] || 0) + 1; } }
      if (s.ballY > 0.62) { st.hiBallCue++; if (s.items.every(it => it.inside)) st.hiBallTopIn++; }
      if (anyMk && nMk < 3) await shot(page, prefix + 'mk-' + nMk++);
      if (s.cueK > 0.85 && nTop < 2) await shot(page, prefix + 'top-' + nTop++);
      if (anyLost && nLost < 2) await shot(page, prefix + 'lost-' + nLost++);
    }
    await sleep(100);
  }
  rep.watch.push({ prefix, ...st });
  return page;
}
// A/B: the whole default path (adaptive ladder on) with the bot playing, 30 s, this build vs BASE, interleaved
async function abPlay(p, label) {
  step('ab ' + label);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => rep.errors.push(label + ': ' + String(e).slice(0, 300)));
  await page.goto('http://localhost:' + p + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
  const r = await frameDraws(page, 30); r.marks = await page.evaluate(() => document.querySelectorAll('#edgemk .emk:not([style*="none"])').length + (document.getElementById('callout').classList.contains('up') ? 1 : 0));
  rep.ab.push({ label, ...r }); await page.close();
}
try {
  rep.watch = []; rep.ab = []; rep.strip = []; rep.black = [];
  // blank-frame check: repeated captures of the table area must never come out black
  { step('black'); const page = await open(1440, 900, '?show=ep1'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
    for (let i = 0; i < 12; i++) { await sleep(i ? 700 : 1500); const b64 = (await page.screenshot({ clip: { x: 100, y: 100, width: 800, height: 600 } })).toString('base64');
      const lum = await page.evaluate(async d => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = 80; c.height = 60; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 80, 60); const px = g.getImageData(0, 0, 80, 60).data; let s = 0; for (let k = 0; k < px.length; k += 4) s += px[k] + px[k + 1] + px[k + 2]; return +(s / (px.length / 4) / 3).toFixed(1); }, b64);
      rep.black.push(lum); }
    await page.close(); }
  // strip fit and label crops at common laptop sizes (default URL, adaptive ladder on)
  for (const [w, h] of [[1440, 900], [1280, 720], [1366, 768], [1536, 864], [1920, 1080]]) {
    step('strip ' + w + 'x' + h); const page = await open(w, h, '?show=ep1'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(7000);
    const m = await page.evaluate(() => { const bg = document.getElementById('bg').getBoundingClientRect(), st = document.getElementById('stat').getBoundingClientRect(); const pr = window.__b36.view.renderer.getPixelRatio(); return { bgBottom: Math.round(bg.bottom), statBottom: Math.round(st.bottom), statTop: Math.round(st.top), innerH: innerHeight, pr: +pr.toFixed(2) }; });
    rep.strip.push({ w, h, ...m }); await shot(page, 'strip-' + w + 'x' + h); await shot(page, 'labels-' + w + 'x' + h, { x: Math.round(w * 0.12), y: Math.round(h * 0.15), width: Math.round(w * 0.5), height: Math.round(h * 0.55) }); await page.close();
  }
  if (BASE) { const pb = await serve(BASE); for (let i = 0; i < 3; i++) { await abPlay(port, 'new'); await abPlay(pb, 'base'); } }
  let page = await watch('low-', '?show=ep1', 75); rep.aa.push({ k: 'low-play', ...(await frameDraws(page, 5)) }); await page.close();
  page = await watch('hi-', '?show=ep1&tier=high&noadapt', 75);
  await page.evaluate(() => { const g = window.__b36.game; g.live = true; g.rehearsal = false; g.comeTrue('storm', 'THUNDER'); });
  await sleep(3500); await shot(page, 'hi-storm'); await shot(page, 'hi-storm-crop', { x: 180, y: 300, width: 640, height: 400 }); await page.close();
  page = await watch('ep2-low-', '?show=ep2', 60); await page.close();
} catch (e) { rep.fatal = String(e.stack || e).slice(0, 800); }
fs.writeFileSync(OUT + '/r4.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep, null, 1).slice(0, 6000));
await browser.close(); srv.close(); process.exit(0);
