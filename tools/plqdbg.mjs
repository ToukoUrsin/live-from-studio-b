// debug for the label solver: no plaque plate may touch another plate or another target's disc, at any window size, in play
// and on the title. node tools/label-overlap.mjs [TAG] [SITE] [sizes]. Exits 1 on any overlap.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'overlap', SITED = 'site', PARTS = '1280x720,1366x768,1440x900,1536x864,1920x1080,2560x1440,1024x768,1180x820,844x390,390x844'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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
for (const [ep, sz, mode] of [['ep1', '1366x768', 'play'], ['ep1', '1920x1080', 'title'], ['ep2', '1280x720', 'play']]) { const [w, h] = sz.split('x').map(Number);
  const page = await open(w, h, '?show=' + ep); await page.evaluate(() => { window.__plqDebug = 1; });
  if (mode === 'play') { await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(3500); } else await sleep(1000);
  const d = await page.evaluate(() => window.__plqDbg); console.log('step dbg ' + ep + ' ' + sz + ' ' + mode + '\n' + d.q.map(q => JSON.stringify(q)).join('\n'));
  await page.screenshot({ path: OUT + '/dbg-' + ep + '-' + w + '-' + mode + '.png' }); await page.close(); }
await browser.close(); srv.close(); process.exit(0);
