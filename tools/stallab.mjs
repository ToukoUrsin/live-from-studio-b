// round 16 stall lab: which DOM layer's repaints stall a software-GL frame. Each variant hides one group by CSS, plays
// from Space with the bot for SECS and counts long frames. node tools/stallab.mjs TAG SITE WxH secs variants
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'stallab', SITED = 'site', SIZE = '1366x768', SECS = '75', VARS = 'base,noPlq'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const V = {
  base: '',
  noPlq: '#plq { display: none !important; }',
  noPP: '#plq .pp { display: none !important; }',
  noCast: '#cast { display: none !important; }',
  noCap: '#castcap, #banner, #apline, #apcue, #callout, #launch, #edgemk { display: none !important; }',
  noRoom: '#room { display: none !important; }',
  noBg: '#bg { display: none !important; }',
  noShadow: '* { box-shadow: none !important; text-shadow: none !important; }',
  noTrans: '* { transition: none !important; animation: none !important; }',
};
const [w, h] = SIZE.split('x').map(Number); const R = [];
for (const name of VARS.split(',')) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.goto('http://localhost:' + port + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200);
  await page.evaluate(css => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); const S = window.__st = []; let last = performance.now(); const f = t => { S.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }, V[name] ?? '');
  await page.keyboard.press('Space'); await page.waitForFunction(() => window.__b36.game?.started, null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => { window.__b36.game.bot = true; window.__st.length = 0; });
  await sleep(Number(SECS) * 1000);
  const d = await page.evaluate(() => ({ dts: window.__st.slice(60), draws: window.__b36.view.draws, perf: window.__perf }));
  const s = [...d.dts].sort((a, b) => a - b); const p = q => +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(0); const tot = d.dts.reduce((a, b) => a + b, 0) / 1000;
  const r = { name, fps: +(d.dts.length / tot).toFixed(1), p50: p(0.5), p95: p(0.95), p99: p(0.99), max: +s[s.length - 1].toFixed(0), n100: s.filter(x => x > 100).length, n250: s.filter(x => x > 250).length, stallSecs: +(s.filter(x => x > 100).reduce((a, b) => a + b, 0) / 1000).toFixed(1), errs: errs.length };
  R.push(r); console.log('V ' + JSON.stringify(r)); await page.close();
}
fs.writeFileSync(OUT + '/stallab-' + SIZE + '.json', JSON.stringify(R, null, 1)); await browser.close(); srv.close(); process.exit(0);
