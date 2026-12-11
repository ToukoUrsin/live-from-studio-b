// Browser check (run through drun): screenshots in play at 1280x720, SwiftShader frame times, start/pause/mute/resize, a bot show.
// node tools/check.mjs [quick|show]   writes test-out/check.json and test-out/*.png
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const mode = process.argv[2] || 'quick'; const QS = process.argv[3] || ''; const TAG = process.argv[4] || '';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rep = { mode, errors: [], console: [] };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(w, h, qs = '') {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => rep.errors.push(String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') rep.console.push(m.type() + ': ' + m.text().slice(0, 300)); });
  const t0 = Date.now(); await page.goto('http://localhost:' + port + '/' + qs); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  return { page, loadMs: Date.now() - t0 };
}
async function frameStats(page, secs) {
  return page.evaluate(secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); r({ frames: d.length, fps: +(1000 * d.length / (ts.at(-1) - ts[0])).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), max: +d.at(-1).toFixed(1), perf: window.__perf || null }); } }; requestAnimationFrame(f); }), secs);
}
const G = page => page.evaluate(() => { const g = window.__b36.game; return { state: window.__b36.state, tier: window.__b36.tier, gpu: window.__gpu, gt: +g.gt.toFixed(1), balls: g.sim.balls.length, onPlunger: !!g.sim.ballOnPlunger(), listeners: g.listeners, step: g.stepId, flags: [...g.flags], live: g.live, ball: g.ball, clean: g.clean, wrong: g.wrongs, missed: g.missed, paused: g.paused, over: g.over, info: window.__b36.view.info() }; });
try {
  if (mode === 'quick') {
    const { page, loadMs } = await open(1280, 720, QS); rep.loadMs = loadMs;
    rep.boot = await page.evaluate(() => ({ ...window.__boot, scene: window.__sceneT })); rep.nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
    await sleep(1500); await page.screenshot({ path: OUT + '/' + TAG + '01-title.png' });
    // the show select rebuilds the table on a fresh canvas: switch away and back, and check it still draws
    rep.swap = [await page.evaluate(() => { window.__b36.switchShow(1); return window.__b36.show; })]; await sleep(1500); await page.screenshot({ path: OUT + '/' + TAG + '01b-title-other.png' });
    rep.swap.push(await page.evaluate(() => { window.__b36.switchShow(1); return window.__b36.show; })); await sleep(800); rep.title = await G(page);
    rep.titleFps = await frameStats(page, 4);
    await page.keyboard.press('Space'); const tStart = Date.now();
    await page.waitForFunction(() => window.__b36.game.sim.ballOnPlunger(), null, { timeout: 5000 }).catch(() => {}); rep.plungerMs = Date.now() - tStart;
    await page.evaluate(() => { window.__b36.game.bot = true; });
    await sleep(9000); await page.screenshot({ path: OUT + '/' + TAG + '02-rehearsal.png' }); rep.rehearsal = await G(page);
    // the rehearsal demo: the red cowbell goes out and the cow walks on (the bot aims at it; after 20 s any hit drops it in)
    await page.waitForFunction(() => window.__b36.game.demoAt > 0, null, { timeout: 45000 }).catch(() => {}); await sleep(1600);
    await page.screenshot({ path: OUT + '/' + TAG + '02b-demo-cow.png' });
    rep.demo = await page.evaluate(() => { const g = window.__b36.game; return { demoAt: +g.demoAt.toFixed(1), cow: !!g.cow.on, flags: [...g.flags], line: document.querySelector('#text')?.textContent || '' }; });
    rep.playFps = await frameStats(page, 8);
    // pause / unpause / mute
    await page.keyboard.press('KeyP'); await sleep(300); rep.pausedP = (await G(page)).paused; await page.screenshot({ path: OUT + '/' + TAG + '03-pause.png' });
    await page.keyboard.press('Escape'); await sleep(300); rep.unpausedEsc = !(await G(page)).paused;
    await page.keyboard.press('KeyN'); await sleep(100); rep.muted = await page.evaluate(() => window.__b36.game.audio.muted); await page.keyboard.press('KeyN');
    // story chaos on the table: cow, horse, storm, fire truck multiball
    // go on the air the way a player does (S skips the rehearsal), then bring the toys in
    await page.keyboard.press('KeyS'); await page.waitForFunction(() => window.__b36.game.live, null, { timeout: 15000 }).catch(() => {}); rep.skipToAir = await page.evaluate(() => window.__b36.game.live);
    // the rehearsal cow is led off when the show goes on the air
    await sleep(2500); rep.airCow = await page.evaluate(() => { const g = window.__b36.game; return { cow: !!g.cow.on, flags: [...g.flags], story: g.story }; }); await page.screenshot({ path: OUT + '/' + TAG + '03b-on-air.png' });
    await page.evaluate(() => { const g = window.__b36.game; g.comeTrue('cow', 'COWBELL'); g.comeTrue('horse', 'HOOVES'); });
    await sleep(3500); await page.screenshot({ path: OUT + '/' + TAG + '04-cow-horse.png' });
    await page.evaluate(() => { const g = window.__b36.game; g.comeTrue('storm', 'THUNDER'); g.comeTrue('fire', 'SIREN'); });
    await sleep(4000); await page.screenshot({ path: OUT + '/' + TAG + '05-storm-multiball.png' }); rep.chaos = await G(page);
    rep.chaosFps = await frameStats(page, 6);
    // a cue on the backglass
    await page.waitForFunction(() => document.querySelector('#cue.live'), null, { timeout: 60000 }).catch(() => {});
    await sleep(500); await page.screenshot({ path: OUT + '/' + TAG + '06-cue.png' }); rep.cue = await G(page);
    rep.cueCard = await page.evaluate(() => ({ prop: document.querySelector('#cueProp').textContent, label: document.querySelector('#cueLabel').textContent, onair: document.querySelector('#onair').className }));
    rep.rehearsalLeak = rep.cue.live && /REHEARSAL/.test(rep.cueCard.label);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => window.__b36.game.signOffEarly());
    // the finale: curtain call (every story back on the table), then the gold run under the sign-off
    await page.waitForFunction(() => window.__b36.game.finale, null, { timeout: 60000 }).catch(() => {}); await sleep(1800);
    await page.screenshot({ path: OUT + '/' + TAG + '07b-finale-bow.png' });
    await page.waitForFunction(() => window.__b36.game.finale?.phase === 'run' && window.__b36.game.finale.i >= 2, null, { timeout: 30000 }).catch(() => {}); await sleep(600);
    await page.screenshot({ path: OUT + '/' + TAG + '07c-finale-run.png' });
    rep.finale = await page.evaluate(() => { const f = window.__b36.game.finale; return f && { phase: f.phase, i: f.i, n: f.n, hits: f.hits, toys: f.toys, len: +f.len.toFixed(1), cue: document.querySelector('#cueLabel')?.textContent || '' }; });
    await page.waitForFunction(() => window.__b36.state === 'paper', null, { timeout: 90000 }).catch(() => {}); await sleep(1500);
    await page.screenshot({ path: OUT + '/' + TAG + '08-paper.png' }); rep.paperState = await page.evaluate(() => window.__b36.state);
    await page.click('#pCred').catch(() => {}); await sleep(900); await page.screenshot({ path: OUT + '/' + TAG + '09-credits.png' }); await page.keyboard.press('Escape');
    await page.keyboard.press('Enter'); await sleep(1500); rep.again = await G(page);
    for (const [w, h] of [[1024, 640], [1920, 1080], [3440, 1440]]) { await page.setViewportSize({ width: w, height: h }); await sleep(900); await page.screenshot({ path: OUT + '/' + TAG + '07-size-' + w + 'x' + h + '.png' }); }
    await page.close();
    // resume after a reload: save at the second scene with a story on, reload, RESUME from the title (R)
    {
      const { page: p2 } = await open(1280, 720, QS);
      await p2.keyboard.press('Space'); await sleep(600); await p2.keyboard.press('KeyS');
      await p2.waitForFunction(() => window.__b36.game.live, null, { timeout: 15000 }).catch(() => {});
      rep.resumeSave = await p2.evaluate(() => { const g = window.__b36.game; g.listeners = 23456; g.comeTrue('cow', 'COWBELL'); const i = g.ep.steps.findIndex(s => s.k === 'scene' && !s.pre && s.id !== g.firstSceneId); g.saveShow(i); return { i, saved: !!localStorage.getItem('bumper36.resume') }; });
      await p2.reload(); await p2.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(1500);
      rep.resumeBtn = await p2.evaluate(() => document.getElementById('tResume')?.textContent || null);
      await p2.screenshot({ path: OUT + '/' + TAG + '01c-title-resume.png' });
      await p2.keyboard.press('KeyR'); await sleep(3000);
      rep.resumed = await p2.evaluate(() => { const g = window.__b36.game; return { state: window.__b36.state, live: g.live, listeners: g.listeners, flags: [...g.flags], step: g.stepId, cow: !!g.cow.on }; });
      await p2.screenshot({ path: OUT + '/' + TAG + '01d-resumed.png' });
      await p2.close();
    }
  } else if (mode === 'perf') {
    rep.perf = [];
    for (const qs of ['?tier=low&pr=0.6', '?tier=low&pr=0.45', '?tier=low&pr=0.35', '?tier=mid&pr=0.6', '?tier=high&pr=0.6', '']) {
      const { page } = await open(1280, 720, qs); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await sleep(3000);
      const fs1 = await frameStats(page, 5); const js = await page.evaluate(() => window.__js); const info = await page.evaluate(() => window.__b36.view.info());
      rep.perf.push({ qs, fps: fs1.fps, p50: fs1.p50, p95: fs1.p95, js, calls: info.calls });
      await page.close();
    }
    // a bare WebGL clear loop: the ceiling of this machine
    const { page } = await open(1280, 720, '?tier=low&pr=0.6');
    rep.bare = await page.evaluate(() => new Promise(r => { const c = document.createElement('canvas'); c.width = 768; c.height = 432; document.body.append(c); const gl = c.getContext('webgl2'); window.__b36.setPaused(true); let n = 0; const t0 = performance.now(); const f = () => { gl.clearColor(Math.random(), 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r({ fps: n / 3 }); }; requestAnimationFrame(f); }));
    await page.close();
  } else if (mode === 'debug') {
    const { page } = await open(1280, 720, '?tier=low'); await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
    rep.samples = [];
    for (let i = 0; i < 60; i++) { await sleep(1000); rep.samples.push(await page.evaluate(() => { const g = window.__b36.game; return { gt: +g.gt.toFixed(1), balls: g.sim.balls.map(b => [+b.x.toFixed(3), +b.y.toFixed(3), +b.vx.toFixed(2), +b.vy.toFixed(2), b.inLane]), hits: JSON.stringify(g.hitCount), cue: g.active && g.active.st.id, ct: g.active && +g.active.t.toFixed(1), fl: g.sim.flippers.map(f => +f.a.toFixed(2)) }; })); }
    await page.screenshot({ path: OUT + '/dbg.png' });
  } else if (mode === 'show') {
    const speed = Number(process.argv[3] || 4); const bots = Number(process.argv[4] || 1); rep.runs = [];
    for (let i = 0; i < bots; i++) {
      const { page } = await open(1280, 720, '?speed=' + speed + '&tier=low');
      await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; });
      const t0 = Date.now(); const trace = [];
      while (Date.now() - t0 < 25 * 60000) { await sleep(5000); const s = await G(page); trace.push([s.gt, s.step, s.listeners, s.ball, s.balls, s.flags.join('-')]); if (s.state === 'paper') break; }
      const fin = await G(page); await page.screenshot({ path: OUT + '/10-paper-' + i + '.png' });
      const played = await page.evaluate(() => window.__b36.game.audio.played.slice(-400));
      rep.runs.push({ fin, secs: (Date.now() - t0) / 1000, trace: trace.filter((_, k) => k % 3 === 0), playedTail: played.slice(-30), missingAudio: rep.console.filter(c => c.includes('404')).length });
      await page.close();
    }
  }
} catch (e) { rep.fatal = String(e.stack || e).slice(0, 800); }
fs.writeFileSync(OUT + '/check-' + mode + TAG + '.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep, null, 1).slice(0, 6000));
await browser.close(); srv.close();
