// A/B frame-rate check on SwiftShader: serves several built sites, runs the same configs on each, interleaved.
// node tools/perfab.mjs OUTTAG dirA dirB ...
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2]; const DIRS = process.argv.slice(3).map(d => path.resolve(d));
const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const ports = [];
for (const SITE of DIRS) {
  const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
  await new Promise(r => srv.listen(0, r)); ports.push(srv.address().port);
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rep = { errors: [], runs: [] };
async function run(di, w, h, qs, css, label, js) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300)));
  await page.goto('http://localhost:' + ports[di] + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  if (css) await page.addStyleTag({ content: css });
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); if (js) await page.evaluate(js); await sleep(4000);
  const d0 = await page.evaluate(() => window.__b36?.view?.draws ?? 0);
  const s = await page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); r({ fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), crop: window.__crop || null, perf: window.__perf || null }); } }; requestAnimationFrame(f); }), 6);
  const d1 = await page.evaluate(() => window.__b36?.view?.draws ?? 0); if (d1 > d0) s.drawFps = +((d1 - d0) / 6).toFixed(1);
  rep.runs.push({ site: path.basename(DIRS[di]), label, w, h, qs, ...s }); console.log(JSON.stringify(rep.runs.at(-1)));
  if (label.startsWith('shot')) await page.screenshot({ path: OUT + '/' + path.basename(DIRS[di]) + '-' + label + '.png' });
  await page.close();
}
const CFG = JSON.parse(process.env.PERFAB_CFG || 'null') || [
  [1280, 720, '?tier=low&pr=0.5', '', 'low.5'], [1280, 720, '?tier=low&pr=0.7', '', 'low.7'], [1280, 720, '?tier=mid&pr=1', '', 'mid1'], [1920, 1080, '?tier=mid&pr=0.85', '', 'mid.85-1080'],
];
const EXTRA = JSON.parse(process.env.PERFAB_EXTRA || '[]');
for (let rep2 = 0; rep2 < 2; rep2++) {
  for (const c of CFG) for (let di = 0; di < DIRS.length; di++) await run(di, ...c);
  if (rep2 === 0) for (const c of EXTRA) await run(0, ...c);
}
fs.writeFileSync(OUT + '/perfab.json', JSON.stringify(rep, null, 1));
await browser.close(); process.exit(0);
