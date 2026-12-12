// round 7b probe: framing gaps at 16:9/16:10 sizes, fire-truck multiball, toy close-ups, phone title.
// node tools/r7b.mjs TAG [SITE] [parts=frame,fire,toys,phone]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'tfps', SITED = 'site', PARTS = '1920x1080'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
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
// title frame rate by layer: inject one CSS change at a time and count rAF frames (software GL, as the jam's judges may run)
const fps = (page, ms = 3000) => page.evaluate(ms => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }), ms);
const V = {
  base: '',
  figNoFilter: '#cast .fig, #cast .fig.lit, #cast .booth .bk, #cast .booth.lit .bk { filter: none !important; transition: none !important; }',
  titleNoBg: '#title { background: none !important; }',
  cardNoShadow: '.tcard, .tcard * { box-shadow: none !important; text-shadow: none !important; }',
  studioHidden: '#studio { visibility: hidden !important; }',
  castHidden: '#cast { visibility: hidden !important; }',
  titleHidden: '#title { visibility: hidden !important; }',
  bandHidden: '#bg { visibility: hidden !important; }',
  fig_titleBg: '#cast .fig, #cast .booth .bk { filter: none !important; } #title { background: none !important; }',
  base2: '',
};
R.tf = {};
// a time series first: 1 s windows from ready, with the CSS animations running and the attract demo's clock
for (const sz of parts) { const [w, h] = sz.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => R.errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(m.text()); });
  await page.goto('http://localhost:' + port + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 });
  const ser = [];
  for (let i = 0; i < 26; i++) { const f = await fps(page, 1000); const a = await page.evaluate(() => ({ an: [...new Set(document.getAnimations().map(a => (a.animationName || a.transitionProperty || 'anim') + '@' + (a.effect?.target?.id || a.effect?.target?.className || '').toString().slice(0, 14)))].slice(0, 6).join(' '), demo: window.__demo ? +(window.__demo.t || 0).toFixed(1) : null, perf: window.__perf ? [window.__perf.tier, +(window.__perf.pr || 0).toFixed(2), window.__perf.half ? 'half' : '', +((window.__perf.avg || 0) * 1000).toFixed(1)].join(' ') : '' }));
    ser.push(i + 's ' + f + ' | ' + a.perf + ' | demo ' + a.demo + ' | ' + a.an); }
  const vals = ser.map(s => parseFloat(s.split(' ')[1])).slice(5); const srt = [...vals].sort((a, b) => a - b);
  console.log('step series ' + sz + ' mean(5-25s) ' + (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) + ' median ' + srt[srt.length >> 1] + ' p10 ' + srt[Math.floor(srt.length * 0.1)] + '\n' + ser.join('\n'));
  for (const [k, css] of Object.entries(V)) { await page.evaluate(css => { let s = document.getElementById('__tf'); if (!s) { s = document.createElement('style'); s.id = '__tf'; document.head.append(s); } s.textContent = css; }, css); await sleep(500); R.tf[sz + k] = await fps(page); }
  console.log('step layers-late ' + sz + ' ' + JSON.stringify(Object.fromEntries(Object.entries(R.tf).filter(([k]) => k.startsWith(sz)))));
  await page.close();
}
console.log('ERRS ' + JSON.stringify(R.errors) + ' CONSOLE ' + JSON.stringify(R.console));
await browser.close(); srv.close(); process.exit(0);
