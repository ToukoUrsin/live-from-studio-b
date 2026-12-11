// Look pass: screenshots of the same moments on low (default on SwiftShader) and high, sizes, fps. Run through drun after a build.
// node tools/look.mjs [tag] [what=all|low|high|sizes|perf|art]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'look'; const WHAT = process.argv[3] || 'all';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { errors: [], console: [] }; const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(w, h, qs = '') {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto('http://localhost:' + port + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  return page;
}
async function frameStats(page, secs) {
  return page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); r({ fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), perf: window.__perf || null, info: window.__b36.view.info() }); } }; requestAnimationFrame(f); }), secs);
}
async function moments(prefix, qs, perf) {
  const page = await open(1280, 720, qs); await sleep(1200); await page.screenshot({ path: OUT + '/' + prefix + '01-title.png' });
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
  await sleep(6000); await page.screenshot({ path: OUT + '/' + prefix + '02-play.png' });
  if (perf) rep[prefix + 'play'] = await frameStats(page, 6);
  await page.evaluate(() => { const g = window.__b36.game; g.live = true; g.rehearsal = false; g.comeTrue('cow', 'COWBELL'); g.comeTrue('horse', 'HOOVES'); });
  await sleep(500); await page.screenshot({ path: OUT + '/' + prefix + '03-arrive.png' });
  await sleep(3000); await page.screenshot({ path: OUT + '/' + prefix + '04-cow-horse.png' });
  await page.evaluate(() => { const g = window.__b36.game; g.comeTrue('storm', 'THUNDER'); g.comeTrue('fire', 'SIREN'); });
  await sleep(2600); await page.screenshot({ path: OUT + '/' + prefix + '05-storm-multiball.png' });
  await page.evaluate(() => { const g = window.__b36.game; g.lightning = 1; g.lightsOut = 1; });
  await sleep(60); await page.screenshot({ path: OUT + '/' + prefix + '05b-lightning.png' });
  if (perf) rep[prefix + 'chaos'] = await frameStats(page, 6);
  await page.waitForFunction(() => document.querySelector('#cue.live'), null, { timeout: 60000 }).catch(() => {});
  await sleep(400); await page.screenshot({ path: OUT + '/' + prefix + '06-cue.png' });
  // a bumper hit frame and a cue hit frame
  await page.evaluate(() => { const g = window.__b36.game; g.flash.set('bumperL', 1); g.flash.set('t_knock', 1); g.shake = 0.5; });
  await sleep(50); await page.screenshot({ path: OUT + '/' + prefix + '07-hit.png' });
  await page.close();
}
try {
  if (WHAT === 'all' || WHAT === 'low') await moments('low-', '', true);
  if (WHAT === 'all' || WHAT === 'high') await moments('hi-', '?tier=high&noadapt', false);
  if (WHAT === 'all' || WHAT === 'sizes') {
    for (const [w, h] of [[1366, 768], [1920, 1080], [390, 844], [1024, 640]]) {
      const page = await open(w, h, ''); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(5000);
      await page.screenshot({ path: OUT + '/size-' + w + 'x' + h + '.png' }); await page.close();
    }
    const page = await open(390, 844, ''); await sleep(800); await page.screenshot({ path: OUT + '/size-390x844-title.png' }); await page.close();
  }
  if (WHAT === 'all' || WHAT === 'perf') {
    rep.perf = [];
    for (const qs of ['?tier=low&pr=0.5', '?tier=low&pr=0.6', '?tier=low&pr=0.7', '?tier=low&pr=0.8', '?tier=mid&pr=0.7', '']) {
      const page = await open(1280, 720, qs); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
      const s1 = await frameStats(page, 5); await page.evaluate(() => { const g = window.__b36.game; g.live = true; g.rehearsal = false; g.comeTrue('cow', 'COWBELL'); g.comeTrue('horse', 'HOOVES'); g.comeTrue('storm', 'THUNDER'); g.comeTrue('fire', 'SIREN'); }); await sleep(2500);
      const s2 = await frameStats(page, 5); rep.perf.push({ qs, play: s1, chaos: s2 }); await page.close();
    }
  }
  if (WHAT === 'all' || WHAT === 'art') {
    const page = await open(1280, 720, '?tier=low');
    const png = await page.evaluate(() => window.__b36.view.pfCanvas.toDataURL('image/png'));
    fs.writeFileSync(OUT + '/playfield.png', Buffer.from(png.split(',')[1], 'base64')); await page.close();
  }
} catch (e) { rep.fatal = String(e.stack || e).slice(0, 800); }
fs.writeFileSync(OUT + '/look.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep, null, 1).slice(0, 5000));
await browser.close(); srv.close();
