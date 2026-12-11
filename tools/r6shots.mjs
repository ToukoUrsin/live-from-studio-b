// Round 6: the finale dressed (house lights, studio lamps, ON AIR blaze, toy punch-ins, gold-run bursts, pull-back, paper),
// before/after crops of the apron, flippers and rails, the COWBELL/HOOVES plaques, A/B fps. node tools/r6shots.mjs TAG [baseSiteDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const TAG = process.argv[2] || 'r6'; const BASE = process.argv[3] ? path.resolve(process.argv[3]) : null; const SITE = path.resolve('site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
async function serve(dir) { const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); return srv.address().port; }
const port = await serve(SITE); const bport = BASE ? await serve(BASE) : null;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { errors: [], console: [], fin: [], crops: [], ab: [] }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(); const step = m => console.log('step ' + ((Date.now() - T0) / 1000).toFixed(0) + 's ' + m);
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]);
async function open(p, w, h, qs, label) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(label + ': ' + String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(label + ' ' + m.type() + ': ' + m.text().slice(0, 300)); });
  await page.goto('http://localhost:' + p + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  return page;
}
const state = () => { const B = window.__b36, f = B.game.finale, v = B.view; const room = document.getElementById('room');
  return { phase: f?.phase ?? null, i: f?.i ?? null, lit: f?.lit ?? null, z: v.view ? +v.view.z.toFixed(3) : null, finK: v.finK != null ? +v.finK.toFixed(2) : null,
    blaze: document.getElementById('lamp').classList.contains('blaze'), fin: room.classList.contains('fin'), lamps: room.querySelectorAll('.plamp').length, paper: !document.getElementById('paper').classList.contains('hidden') }; };
async function finale(p, label, w, h, tq) {
  const tag = label + '-' + (tq ? 'hi' : 'low') + '-' + w + 'x' + h; step('finale ' + tag);
  const page = await open(p, w, h, '?show=ep2' + tq, tag); await sleep(600);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(1500);
  await page.keyboard.press('KeyS'); await page.waitForFunction(() => window.__b36.game.live, null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => { const g = window.__b36.game; g.comeTrue('cow', 'COWBELL'); g.comeTrue('horse', 'HOOVES'); }); await sleep(2500);
  await page.screenshot({ path: OUT + '/' + tag + '-0-play.png' }); const rec = { tag, s: [] }; rec.s.push({ at: 'play', ...(await page.evaluate(state)) });
  await page.evaluate(() => window.__b36.game.signOffEarly());
  await page.waitForFunction(() => window.__b36.game.finale, null, { timeout: 60000 }).catch(() => {});
  const snap = async (name) => { await page.screenshot({ path: OUT + '/' + tag + '-' + name + '.png' }); rec.s.push({ at: name, ...(await page.evaluate(state)) }); };
  await sleep(700); await snap('1-bow-toy');
  await page.waitForFunction(() => { const f = window.__b36.game.finale; return f && (f.phase !== 'bow' || window.__b36.view.view.z < 1.03); }, null, { timeout: 8000 }).catch(() => {}); await snap('2-bow-wide');
  await page.waitForFunction(() => { const f = window.__b36.game.finale; return f && f.phase === 'run' && f.i >= 1; }, null, { timeout: 30000 }).catch(() => {}); await sleep(120); await snap('3-run-burst');
  await page.waitForFunction(() => { const f = window.__b36.game.finale; return f && f.phase === 'run' && f.i >= 3; }, null, { timeout: 30000 }).catch(() => {}); await sleep(120); await snap('4-run-late');
  await page.waitForFunction(() => window.__b36.game.finale?.phase === 'out', null, { timeout: 40000 }).catch(() => {}); await sleep(250); await snap('5-out');
  await sleep(700); await snap('6-out-wide');
  await page.waitForFunction(() => !document.getElementById('paper').classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {}); await sleep(120); await snap('7-paper-slam');
  await sleep(900); await snap('8-paper');
  rep.fin.push(rec); await page.close();
}
// before/after crops: the same table regions on this build and the base, paused mid-play
async function crops(p, label, w, h, tq, ep = 'ep2') {
  const tag = label + '-' + (tq ? 'hi' : 'low') + '-' + w + 'x' + h; step('crops ' + tag);
  const page = await open(p, w, h, '?show=' + ep + tq, tag); await sleep(600);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(6000);
  await page.evaluate(() => { const B = window.__b36; B.setPaused(true); document.getElementById('pause').style.display = 'none'; const b = B.game.sim.balls[0]; if (b) { b.x = 0.25; b.y = 0.95; b.vx = b.vy = 0; } }); await sleep(900);
  await page.screenshot({ path: OUT + '/' + tag + '-full.png' });
  const boxes = await page.evaluate(() => { const v = window.__b36.view; const R = (x0, y0, x1, y1) => { const ps = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => v.screenOf(x, y, 0.01)); const xs = ps.map(q => q.x), ys = ps.map(q => q.y);
      const X0 = Math.max(0, Math.floor(Math.min(...xs))), Y0 = Math.max(0, Math.floor(Math.min(...ys))); return { x: X0, y: Y0, width: Math.min(innerWidth - X0, Math.ceil(Math.max(...xs)) - X0), height: Math.min(innerHeight - Y0, Math.ceil(Math.max(...ys)) - Y0) }; };
    return { apron: R(-0.29, -0.02, 0.33, 0.2), flippers: R(-0.14, 0.09, 0.15, 0.2), railL: R(-0.31, 0.25, -0.17, 0.75), plaques: R(-0.2, 0.44, 0.2, 0.66) }; });
  for (const [k, c] of Object.entries(boxes)) if (c.width > 4 && c.height > 4) await page.screenshot({ path: OUT + '/' + tag + '-' + k + '.png', clip: c });
  rep.crops.push({ tag, boxes, names: await page.evaluate(() => window.__b36.view.plq.map(L => L.label + ':' + (L.hits ?? '?') + ':' + (+L.size).toFixed(4)).join('|')) }); await page.close();
}
async function frameDraws(page, secs) {
  const d0 = await page.evaluate(() => window.__b36.view.draws);
  const s = await within(page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1) }); }; requestAnimationFrame(f); }), secs), secs * 1000 + 20000, 'frameDraws');
  const d1 = await page.evaluate(() => window.__b36.view.draws); s.draws = +((d1 - d0) / secs).toFixed(1); return s;
}
async function abPlay(p, label) {
  step('ab ' + label); const page = await open(p, 1280, 720, '?show=ep1', 'ab-' + label);
  await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
  rep.ab.push({ label, ...(await frameDraws(page, 20)) }); await page.close();
}
try {
  for (const tq of ['', '&tier=high&noadapt']) for (const [w, h] of [[1280, 720], [1920, 1080]]) await finale(port, 'new', w, h, tq);
  for (const tq of ['', '&tier=high&noadapt']) { await crops(port, 'new', 1920, 1080, tq); if (bport) await crops(bport, 'base', 1920, 1080, tq); }
  await crops(port, 'new-ep1', 1920, 1080, '&tier=high&noadapt', 'ep1');
  if (bport) for (let k = 0; k < 3; k++) { await abPlay(port, 'new'); await abPlay(bport, 'base'); }
} catch (e) { rep.errors.push('runner: ' + String(e).slice(0, 400)); }
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep)); await browser.close(); process.exit(0);
