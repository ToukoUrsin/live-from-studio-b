// software-GL play at one size, as a judge's laptop without a GPU would run it (adaptation on): fps with one layer of the
// page switched off at a time, to find what a soft tier must drop. node tools/softprobe.mjs TAG [SITE] [WxH] [secs]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'sp', SITED = 'site', SZ = '1366x768', SECS = '8'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const [W, H] = SZ.split('x').map(Number);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const rep = { errors: [], console: [], runs: [] };
const fps = (page, secs) => page.evaluate(secs => new Promise(r => { const d0 = window.__b36.view.draws; const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else { const dd = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1), p90ms: +dd[Math.floor(dd.length * 0.9)].toFixed(1), draws: +((window.__b36.view.draws - d0) / secs).toFixed(1), perf: window.__perf }); } }; requestAnimationFrame(f); }), secs);
const hide = ids => 'for (const s of ' + JSON.stringify(ids) + ') for (const e of document.querySelectorAll(s)) e.style.display = "none";';
const VAR = {
  adapt: ['', ''],
  pr64: ['&pr=0.64&noadapt', ''],
  pr50: ['&pr=0.5&noadapt', ''],
  pr40: ['&pr=0.4&noadapt', ''],
  pr50re2: ['&pr=0.5&noadapt&re=2', ''],
  pr50dom: ['&pr=0.5&noadapt', hide(['#cast', '#plq', '#callout', '#edgemk', '#studio', '#bg', '#apline', '#apcue', '#launch'])],
  pr50noAnim: ['&pr=0.5&noadapt', 'const s = document.createElement("style"); s.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }"; document.head.append(s);'],
  pr50noGL: ['&pr=0.5&noadapt&re=100000', ''],
  pr30: ['&pr=0.3&noadapt', ''],
  pr50tm: ['&pr=0.5&noadapt', 'const v = window.__b36.view; v.renderer.toneMapping = 0; v.scene.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => x.needsUpdate = true); });'],
  pr50quarter: ['&pr=0.5&noadapt', 'const c = window.__b36.view.renderer.domElement; c.style.width = (c.clientWidth / 2) + "px"; c.style.height = (c.clientHeight / 2) + "px";'],
  pr50noband: ['&pr=0.5&noadapt', 'for (const e of document.querySelectorAll("#bg, #cast, #plq, #studio")) e.style.display = "none"; document.body.style.background = "#000";'],
  pr50pix: ['&pr=0.5&noadapt', 'window.__b36.view.renderer.domElement.style.imageRendering = "pixelated";'],
  nocrop: ['&nocrop', ''],
  cgL: ['&pr=0.5&noadapt', "const s = document.createElement(\"style\"); s.textContent = \"#cast .cg { will-change: transform; }\"; document.head.append(s);"],
  figL: ['&pr=0.5&noadapt', "const s = document.createElement(\"style\"); s.textContent = \"#cast .fig { will-change: transform; }\"; document.head.append(s);"],
  noShd: ['&pr=0.5&noadapt', "const s = document.createElement(\"style\"); s.textContent = \"#cast .shd { display: none !important; }\"; document.head.append(s);"],
  castL: ['&pr=0.5&noadapt', "const s = document.createElement(\"style\"); s.textContent = \"#cast { will-change: transform; }\"; document.head.append(s);"],
  pr50cast: ['&pr=0.5&noadapt', hide(['#cast'])],
  pr50bg: ['&pr=0.5&noadapt', hide(['#bg'])],
  pr50studio: ['&pr=0.5&noadapt', hide(['#studio'])],
  pr50plq: ['&pr=0.5&noadapt', hide(['#plq', '#callout', '#edgemk'])],
  pr50ap: ['&pr=0.5&noadapt', hide(['#apline', '#apcue', '#launch'])],
};
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
console.log('nproc-ish ' + (await (await browser.newPage()).evaluate(() => navigator.hardwareConcurrency)));
for (const [name, [qs, js]] of (ONLY ? ONLY.map(n => [n, VAR[n]]) : Object.entries(VAR))) { if (!qs && qs !== '') continue;
  const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(m.text().slice(0, 200)); });
  await page.goto('http://localhost:' + port + '/?show=ep1' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }); await sleep(1500);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(12000);
  if (js) await page.evaluate(js); await sleep(800);
  const s = await fps(page, +SECS); const info = await page.evaluate(() => { const c = window.__b36.view.renderer.domElement; return { gl: c.width + 'x' + c.height, js: window.__js, crop: window.__crop }; });
  rep.runs.push({ name, ...s, ...info }); console.log('step ' + SZ + ' ' + name + ' ' + JSON.stringify({ ...s, ...info }));
  if (name === 'adapt') await page.screenshot({ path: OUT + '/base.png' });
  await page.close();
}
console.log('ERRS ' + JSON.stringify(rep.errors) + ' CONSOLE ' + JSON.stringify(rep.console));
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); await browser.close(); srv.close(); process.exit(0);
