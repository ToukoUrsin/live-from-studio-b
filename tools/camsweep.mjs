// camera sweep (round 15): the table's size on screen per camera elevation/distance, in play.
// node tools/camsweep.mjs TAG SITE 'el/d,el/d' [sizes]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'cam', SITED = 'site', CFG = '33/1.62', SIZES = '1280x720,1920x1080'] = process.argv.slice(2); const PARTS = ''; const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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

async function play(page) { await page.keyboard.press('Space'); await page.evaluate(() => { const g = window.__b36.game; g.bot = true; g.skipReh = true; }); }
const probe = () => { const v = window.__b36.view, B = document.getElementById('bg')?.getBoundingClientRect(); const s = (x, y, z = 0) => { const p = v.screenOf(x, y, z); return [Math.round(p.x), Math.round(p.y)]; };
  const r0 = v.screenOf(0, 0.5, 0.0135), r1 = v.screenOf(0.0135, 0.5, 0.0135);
  return { z: +v.view.z.toFixed(3), band: B ? Math.round(B.bottom) : 0, wallBot: [s(-0.235, 0.15)[0], s(0.235, 0.15)[0]], wallTop: [s(-0.235, 1.0)[0], s(0.235, 1.0)[0]], archY: s(0, 1.112, 0.06)[1], tipsY: s(0, 0.1)[1], apronY: s(0, 0.06)[1], ballPx: +(2 * Math.hypot(r1.x - r0.x, r1.y - r0.y)).toFixed(1), W: innerWidth, H: innerHeight }; };
for (const sz of SIZES.split(',')) { const [w, h] = sz.split('x').map(Number);
  for (const c of CFG.split(',')) { const [el, d] = c.split('/');
    const page = await open(w, h, '?show=ep1&camEl=' + el + '&camD=' + d); await play(page); await sleep(4000);
    const a = await page.evaluate(probe); await page.screenshot({ path: OUT + '/cam-' + w + '-' + el + '-' + d + '.png' });
    await page.evaluate(() => { const g = window.__b36.game; const b = g.sim.balls[0]; if (b) { b.y = 0.9; b.x = 0; b.vx = 0; b.vy = 0.5; } }); await sleep(700); const hi = await page.evaluate(probe);
    await page.screenshot({ path: OUT + '/cam-' + w + '-' + el + '-' + d + '-hi.png' });
    console.log('step cam ' + w + 'x' + h + ' ' + c + ' ' + JSON.stringify({ a, hi })); await page.close(); } }
console.log('ERRS ' + JSON.stringify(R.errors) + ' CONSOLE ' + JSON.stringify(R.console.slice(0, 6)));
await browser.close(); srv.close();
