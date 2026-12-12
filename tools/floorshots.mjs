// round 16: how 1366 software GL looks and runs at each resolution floor (u10 judge 2: "a nice voxel/pixel toy"). node tools/floorshots.mjs TAG SITE prs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'floor', SITED = 'site', PRS = '0.42,0.5,0.66,0.8', SIZE = '1366x768'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [w, h] = SIZE.split('x').map(Number);
for (const pr of PRS.split(',')) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://localhost:' + port + '/?show=ep1&noadapt&pr=' + pr); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200);
  await page.keyboard.press('Space'); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(9000);
  const f = await page.evaluate(() => new Promise(r => { const v = window.__b36.view, d0 = v.draws, t0 = performance.now(); setTimeout(() => r(+((v.draws - d0) / ((performance.now() - t0) / 1000)).toFixed(1)), 8000); }));
  await page.evaluate(() => { window.__b36.game.paused = true; }).catch(() => {});
  await page.screenshot({ path: OUT + '/floor-' + pr + '.png' });
  // a close crop of the middle of the table, at 2x so the pixels show
  const c = await page.evaluate(() => window.__crop); 
  await page.screenshot({ path: OUT + '/floorzoom-' + pr + '.png', clip: { x: Math.round(w / 2 - 200), y: Math.round(h * 0.35), width: 400, height: 260 } });
  console.log('F ' + pr + ' draws/s ' + f); await page.close();
}
await browser.close(); srv.close(); process.exit(0);
