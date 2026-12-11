// what the page around the table costs per frame at 1920x1080 on software GL: CSS variants toggled in one page,
// interleaved in short windows so machine drift cancels. node tools/domprobe.mjs TAG
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'dp'; const SITE = path.resolve(process.env.SITE || 'site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const rep = { errors: [], runs: [] };
const VAR = JSON.parse(process.env.VARS || 'null') || {
  base: '',
  noHud: '#bg{display:none!important}',
  noNames: '#plq,#edgemk,#callout{display:none!important}',
  noArt: '#bgArt{display:none!important}',
  iso: '#cueBar,#cueSecs,#num,#delta,#line,#event,#stat,#cue{will-change:transform}',
  bgLayer: '#bg{will-change:transform;contain:strict}',
  noDraw: 'JS',
};
for (const [w, h] of (process.env.SIZES || '1920x1080').split(',').map(s => s.split('x').map(Number))) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300)));
  await page.goto('http://localhost:' + port + '/?show=ep1' + (process.env.Q ?? '&noadapt')); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(1500);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; window.__b36.view.setPixelRatio(0.5); const s = document.createElement('style'); s.id = 'vv'; document.head.append(s); }); if (process.env.SETUPJS) await page.evaluate(process.env.SETUPJS); await sleep(6000);
  const res = {}; for (const k in VAR) { res[k] = []; res[k + '#d'] = []; }
  for (let round = 0; round < +(process.env.ROUNDS || 5); round++) for (const [k, css] of Object.entries(VAR)) {
    const r = await page.evaluate(([css, secs]) => new Promise(done => {
      const v = window.__b36.view; const od = v.draw; const nd = css === 'JS' || css.startsWith('ND:'); if (nd) { v.draw = function () { this.draws++; }; } document.getElementById('vv').textContent = css === 'JS' ? '' : css.replace(/^ND:/, '');
      setTimeout(() => { const d0 = v.draws, ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else { v.draw = od; done({ fps: 1000 * (ts.length - 1) / (ts.at(-1) - ts[0]), draws: (v.draws - d0) / secs }); } }; requestAnimationFrame(f); }, 400);
    }), [css, 2.5]);
    res[k].push(r.fps); (res[k + '#d'] ||= []).push(r.draws);
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return +s[s.length >> 1].toFixed(1); };
  const out = {}; for (const k in res) out[k] = { med: med(res[k]), all: res[k].map(x => +x.toFixed(1)) };
  const info = await page.evaluate(() => { const c = window.__b36.view.renderer.domElement; return { gl: c.width + 'x' + c.height, perf: window.__perf }; });
  rep.runs.push({ size: w + 'x' + h, ...info, out }); console.log('step ' + w + ' ' + JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.med]))));
  await page.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); await browser.close(); process.exit(0);
