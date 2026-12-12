// round 16 cast shots: the speaker's hand on a line, and the cast's reaction when a red comes true. node tools/castshots.mjs TAG SITE sizes
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'castshots', SITED = 'site', PARTS = '1366x768,1920x1080'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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
for (const [w, h] of parts.map(s => s.split('x').map(Number))) {
  const page = await open(w, h); await page.keyboard.press('Space'); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; });
  // a line being read: shoot the speaker with the hand out (the gesture holds 36-82% of its 4.2 s loop)
  await page.waitForFunction(() => { const l = window.__b36.v.board?.line; return l && l.age > 0.3 && l.age < l.len - 1.6 && document.querySelector('#cast .fig.lit'); }, null, { timeout: 60000 }).catch(() => console.log('no line'));
  for (let k = 0; k < 3; k++) { await sleep(1300); await page.screenshot({ path: OUT + '/line-' + w + 'x' + h + '-' + k + '.png' }); }
  // a red comes true
  await page.evaluate(() => { const g = window.__b36.game; g.comeTrue('horse', 'HOOVES'); });
  for (const [k, ms] of [['a', 250], ['b', 700]]) { await sleep(ms === 250 ? 250 : 450); await page.screenshot({ path: OUT + '/react-' + w + 'x' + h + '-' + k + '.png' }); }
  const st = await page.evaluate(() => ({ cls: document.getElementById('cast')?.className, shd: [...document.querySelectorAll('#cast .shd')].map(e => getComputedStyle(e).display) }));
  console.log('step ' + w + 'x' + h + ' ' + JSON.stringify(st)); await page.close();
}
console.log('ERRS', JSON.stringify(R.errors), 'CONSOLE', JSON.stringify(R.console)); await browser.close(); srv.close(); process.exit(0);
