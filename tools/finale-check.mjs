// Round 15: does a jittery human see the finale's gold run and the paper slam in, every show? (run through drun with playwright)
// node tools/finale-check.mjs [shows per episode=2] [speed=4]   plays each episode's first show in Chromium with the human bot,
// polls the finale (bow, gold run steps lit, hits, a ball in play while each step is lit) and the paper (state, its slam animation),
// screenshots test-out/finale/<ep>-<i>-run.png and -paper.png, writes test-out/finale/finale-check.json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const N = +(process.argv[2] || 2), SPEED = +(process.argv[3] || 4);
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/finale'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rep = { speed: SPEED, errors: [], shows: [] };
const one = async (ep, i) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => rep.errors.push(ep + ': ' + String(e).slice(0, 300)));
  await page.goto('http://localhost:' + port + '/?tier=low&speed=' + SPEED + '&show=' + ep); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
  await page.evaluate(() => localStorage.clear());
  await page.keyboard.press('Space'); await sleep(500);
  await page.evaluate(seed => { const g = window.__b36.game; g.bot = true; g.botSkill = 'human'; g.botChaos = 0.33; g.botJitter = 0.1; }, i);
  const s = { ep, i, first: await page.evaluate(() => window.__b36.game.firstShow), bowSeen: false, runSeen: false, litMax: 0, steps: 0, hits: 0, litWithBall: 0, litSteps: 0, paper: false, slam: false, slamAnim: false, wallSecs: 0 };
  const t0 = Date.now(); let lastI = -2, shot = false;
  while (Date.now() - t0 < 20 * 60000) {
    const f = await page.evaluate(() => { const g = window.__b36.game, f = g.finale; return { state: window.__b36.state, f: f && { phase: f.phase, i: f.i, n: f.n, hits: f.hits, lit: f.lit }, ball: g.sim.balls.some(b => b.live && !b.inLane) }; });
    if (f.f) { s.steps = f.f.n; s.hits = f.f.hits; if (f.f.phase === 'bow') s.bowSeen = true; if (f.f.phase === 'run') { s.runSeen = true; s.litMax = Math.max(s.litMax, f.f.i + 1); if (f.f.lit && f.f.i !== lastI) { lastI = f.f.i; s.litSteps++; if (f.ball) s.litWithBall++; } if (!shot && f.f.i >= 2) { shot = true; await page.screenshot({ path: OUT + '/' + ep + '-' + i + '-run.png' }); } } }
    if (f.state === 'paper') {
      const p = await page.evaluate(() => { const c = document.getElementById('paperCard'); return { slam: !!c && c.classList.contains('slam'), anim: !!c && c.getAnimations().some(a => /paperslam/.test(a.animationName || '')) }; });
      s.paper = true; s.slam = p.slam; s.slamAnim = p.anim; await sleep(1200); await page.screenshot({ path: OUT + '/' + ep + '-' + i + '-paper.png' }); break;
    }
    await sleep(f.f ? 150 : 1500);
  }
  s.wallSecs = Math.round((Date.now() - t0) / 1000); s.final = await page.evaluate(() => { const g = window.__b36.game; return { clean: g.clean, wrong: g.wrongs, missed: g.missed, flags: [...g.flags], drains: g.drains, both: g.both }; });
  rep.shows.push(s); await page.close();
};
try {
  const jobs = []; for (const ep of ['ep1', 'ep2']) for (let i = 0; i < N; i++) jobs.push([ep, i]);
  for (let k = 0; k < jobs.length; k += 2) await Promise.all(jobs.slice(k, k + 2).map(([ep, i]) => one(ep, i)));
} catch (e) { rep.errors.push('runner: ' + String(e).slice(0, 300)); }
await browser.close(); srv.close();
rep.pass = !rep.errors.length && rep.shows.length > 0 && rep.shows.every(s => s.runSeen && s.paper && s.slam);
fs.writeFileSync(OUT + '/finale-check.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep, null, 1));
