// Round 8 (judge queue 7-8): the transformations made obvious (storm: rain + wet sheen; SIREN: the fire truck's entrance under
// its beacon and the red alarm; HOOVES: the parked car spins away into the horse), the on-cue hit flash, fps. node tools/r8shots.mjs TAG [baseSiteDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, devices } from 'playwright';
const TAG = process.argv[2] || 'r7'; const BASE = process.argv[3] ? path.resolve(process.argv[3]) : null; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
async function serve(dir) { const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); return srv.address().port; }
const port = await serve(SITE); const bport = BASE ? await serve(BASE) : null;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { errors: [], console: [], seq: [], perf: [] }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(); const step = m => console.log('step ' + ((Date.now() - T0) / 1000).toFixed(0) + 's ' + m);
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]);
async function open(p, w, h, qs, label, ctxOpts) {
  const ctx = ctxOpts ? await browser.newContext(ctxOpts) : null;
  const page = ctx ? await ctx.newPage() : await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(label + ': ' + String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(label + ' ' + m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto('http://localhost:' + p + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  page.done = async () => { await page.close(); if (ctx) await ctx.close(); }; return page;
}

const park = () => { const B = window.__b36; B.setPaused(true); document.getElementById('pause').style.display = 'none'; };
async function seq(p, label, w, h, tq, ep) {
  const tag = label + '-' + (tq ? 'hi' : 'low') + '-' + ep + '-' + w + 'x' + h; step('seq ' + tag);
  const page = await open(p, w, h, '?show=' + ep + tq, tag); await sleep(600);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(2500);
  const shot = async n => page.screenshot({ path: OUT + '/' + tag + '-' + n + '.png' });
  await shot('0-car-parked');
  await page.evaluate(() => window.__b36.game.comeTrue('horse', 'HOOVES')); await sleep(120); await shot('1-hooves-0.1s'); await sleep(250); await shot('2-hooves-0.4s'); await sleep(900); await shot('3-hooves-1.3s');
  await page.evaluate(() => window.__b36.game.comeTrue('fire', 'SIREN')); await sleep(350); await shot('4-siren-0.3s'); await sleep(600); await shot('5-siren-1s'); await sleep(1200); await shot('6-siren-2.2s');
  await page.evaluate(() => window.__b36.game.comeTrue('storm', 'THUNDER')); await sleep(1200); await shot('7-storm-1s'); await sleep(2500); await shot('8-storm-3.5s');
  await page.evaluate(() => { const B = window.__b36; B.view.hitFlash = 1; }); await sleep(60); await shot('9-hitflash');
  rep.seq.push({ tag, perf: await page.evaluate(() => window.__perf || null) }); await page.done();
}
try {
  for (const tq of process.env.ONLY_LOW ? [''] : ['', '&tier=high&noadapt']) for (const ep of ['ep1', 'ep2']) await seq(port, 'new', 1280, 800, tq, ep);
  if (bport) await seq(bport, 'base', 1280, 800, '', 'ep1');
} catch (e) { rep.errors.push('runner: ' + String(e).slice(0, 400)); }
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep)); await browser.close(); process.exit(0);
