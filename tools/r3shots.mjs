// Round 3 look shots: Episode 201 on low and high (labels, armed temptations, up-post, shot guide, storm), AA crops, strip, paper.
// node tools/r3shots.mjs TAG
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'r3'; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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
const shot = (page, name, clip) => page.screenshot({ path: OUT + '/' + name + '.png', ...(clip ? { clip } : {}) });
// freeze the game and pull the camera back to the whole table (the attract framing), pause card hidden
async function wide(page, name) {
  await page.evaluate(() => { window.__b36.setPaused(true); window.__b36.game.attractMode = true; document.getElementById('pause').style.display = 'none'; });
  await sleep(1600); await shot(page, name);
  await page.evaluate(() => { window.__b36.game.attractMode = false; document.getElementById('pause').style.display = ''; window.__b36.setPaused(false); });
}
async function episode(prefix, qs) {
  const page = await open(1280, 720, qs); await sleep(1000); await shot(page, prefix + 'title');
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
  for (const k of ['a', 'b', 'c']) { await sleep(2500); await shot(page, prefix + 'play-' + k); }
  await wide(page, prefix + 'wide');
  const ok = await page.waitForFunction(() => { const g = window.__b36.game; return g.active && !g.active.done && g.active.armed && g.active.armed.length > 0; }, null, { timeout: 70000, polling: 100 }).then(() => true).catch(() => false);
  rep.notes.push(prefix + ' armed cue seen: ' + ok + ' ' + await page.evaluate(() => JSON.stringify(window.__b36.game.active?.armed || null)));
  await sleep(300); await shot(page, prefix + 'armed'); await wide(page, prefix + 'armed-wide');
  await page.evaluate(() => window.__b36.game.raisePost(15)); await sleep(700); await shot(page, prefix + 'uppost');
  await page.evaluate(() => { const g = window.__b36.game; g.guide = { x: -0.06, y: 0.16, tx: 0.12, ty: 0.62, on: 1 }; window.__b36.setPaused(true); document.getElementById('pause').style.display = 'none'; });
  await sleep(500); await shot(page, prefix + 'guide');
  await page.evaluate(() => { document.getElementById('pause').style.display = ''; window.__b36.setPaused(false); const g = window.__b36.game; g.live = true; g.rehearsal = false; g.comeTrue('storm', 'THUNDER'); });
  await sleep(3500); await shot(page, prefix + 'storm');
  await page.evaluate(() => window.__b36.game.signOffEarly()); await page.waitForFunction(() => !document.getElementById('paper').classList.contains('hidden'), null, { timeout: 120000, polling: 250 }).catch(() => {});
  await sleep(1200); await shot(page, prefix + 'paper');
  await page.close();
}
async function frameDraws(page, secs) {
  const d0 = await page.evaluate(() => window.__b36.view.draws);
  const s = await page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1) }); }; requestAnimationFrame(f); }), secs);
  const d1 = await page.evaluate(() => window.__b36.view.draws); s.draws = +((d1 - d0) / secs).toFixed(1); return s;
}
try {
  await episode('ep1-low-', '?show=ep1');
  await episode('ep1-hi-', '?show=ep1&tier=high&noadapt');
  // AA / mip variants on the same frame: ball on the plunger, camera at rest
  const V = [['pr42-lod0', '?tier=low&pr=0.42&lod=0'], ['pr42', '?tier=low&pr=0.42'], ['pr50', '?tier=low&pr=0.5']];
  for (let pass = 0; pass < 2; pass++) for (const [k, qs] of V) {
    const page = await open(1280, 720, qs + '&show=ep2'); await page.keyboard.press('Space'); await sleep(3500);
    if (pass === 0) await shot(page, 'aa-' + k, { x: 230, y: 150, width: 540, height: 400 });
    rep.aa.push({ k, pass, ...(await frameDraws(page, 5)) }); await page.close();
  }
  // strip at 1920x1080 and 1280x720 during the announcer's long opening
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    const page = await open(w, h, '?show=ep2'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
    for (const s of [9, 14, 19]) { await sleep(s === 9 ? 9000 : 5000); await shot(page, 'strip-' + w + '-' + s); }
    await page.close();
  }
} catch (e) { rep.fatal = String(e.stack || e).slice(0, 800); }
fs.writeFileSync(OUT + '/r3.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep, null, 1).slice(0, 6000));
await browser.close(); srv.close();
