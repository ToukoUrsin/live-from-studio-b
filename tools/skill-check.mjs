// The round-10 skill shot, combo banner and ending ladder in a real browser (run through drun with playwright): node tools/skill-check.mjs
// 1) the title shows the next ending to find; 2) hold Space until the pull is inside the lit band, let go: SKILL SHOT pays, lights its letter and both SAVES;
// 3) a named combo's banner on the table; 4) the paper's NEXT line. Screenshots in test-out/skill/.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/skill'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rep = { errors: [], checks: {} }; const ok = (k, v, info) => { rep.checks[k] = { pass: !!v, ...(info || {}) }; };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const open = async () => { const page = await ctx.newPage(); page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300))); await page.goto('http://localhost:' + port + '/'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800); return page; };
const G = p => p.evaluate(() => { const g = window.__b36.game; return { state: window.__b36.state, every: g.everyLine, cues: g.showCues(), live: g.live, ball: g.ball, lis: g.listeners, drains: g.drains, gt: +g.gt.toFixed(1) }; });
const waitFor = async (p, fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn)) return true; await sleep(200); } return false; };
try {
  let page = await open();
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bumper36.endings', JSON.stringify(['rough'])); });
  await page.reload(); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
  const tn = await page.textContent('#tNext').catch(() => '');
  ok('titleLadder', /NEXT ENDING 1 OF 9/.test(tn || ''), { tn });
  await page.screenshot({ path: OUT + '/title.png' });
  // round 12: an episode's first show has no skill shot, so sign off a first show and play AGAIN (Enter on the paper after its 2 s lock)
  await page.keyboard.press('Space'); await waitFor(page, () => window.__b36.game.started, 20000); await sleep(500);
  await page.evaluate(() => window.__b36.game.signOffEarly()); await waitFor(page, () => window.__b36.state === 'paper', 120000); await sleep(2500);
  await page.keyboard.press('Enter');
  await waitFor(page, () => { const g = window.__b36.game; return g && g.started && !g.attractMode && g.sim.ballOnPlunger() && g.skillLane; }, 20000);
  const lane = await page.evaluate(() => window.__b36.game.skillLane);
  const band = await page.evaluate(l => { return { A: [0.28, 0.42], I: [0.46, 0.60], R: [0.74, 0.88] }[l]; }, lane);
  await page.keyboard.down('Space');
  // stop the game clock the moment the pull is inside the band (the page's own frame loop), take the pictures, then let go
  // (software GL can run a frame of 150 ms or more, and the pull can step past the band in one frame: then the test sets it to the band's middle, as a 60 fps hand would have stopped it)
  await page.evaluate(([lo, mid, hi]) => new Promise(r => { const g = window.__b36.game; const f = () => { if (g.plungerPull >= lo) { g.paused = true; if (g.plungerPull > hi - 0.01) g.plungerPull = mid; r(); } else requestAnimationFrame(f); }; f(); }), [band[0] + 0.04, (band[0] + band[1]) / 2, band[1]]);
  await sleep(150); await page.screenshot({ path: OUT + '/held.png' });
  const box = await page.evaluate(() => { const r = document.getElementById('launch').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  if (box.width > 0) await page.screenshot({ path: OUT + '/meter.png', clip: { x: Math.max(0, box.x - 20), y: Math.max(0, box.y - 20), width: box.width + 40, height: box.height + 40 } });
  const pull = await page.evaluate(() => { const g = window.__b36.game; g.paused = false; return g.plungerPull; });
  await page.keyboard.up('Space'); await sleep(250);
  const after = await page.evaluate(() => { const g = window.__b36.game; return { skill: g.skillShots, lanes: [...g.lanes], kick: g.kick, banner: document.getElementById('banner')?.textContent }; });
  ok('skillShot', after.skill === 1 && after.lanes.includes(lane) && after.kick.L && after.kick.R, { lane, band, pull: +pull.toFixed(3), ...after });
  await page.screenshot({ path: OUT + '/skill.png' });
  // a missed band pays nothing: the auto launch (0.62-0.70) on the next serve
  await page.keyboard.press('KeyS'); await waitFor(page, () => window.__b36.game.live, 30000); await sleep(1500);
  await page.evaluate(() => { const g = window.__b36.game; g.namedCombo('BACK TO BACK', 2000, 'Two cues on the mark inside 15 s: +2,000'); });
  await sleep(200); const board = await page.evaluate(() => window.__b36.v.board?.combo2);
  // round 18: on the air banners come at most one every 4 s, so the combo's may wait behind ON THE AIR (the backglass shows the combo at once)
  await waitFor(page, () => /BACK TO BACK/.test(document.getElementById('banner')?.textContent || ''), 6000); await sleep(200); await page.screenshot({ path: OUT + '/combo.png' });
  const cb = await page.evaluate(() => ({ banner: document.getElementById('banner')?.textContent, n: window.__b36.game.comboCount })); cb.board = board;
  ok('comboBanner', /BACK TO BACK/.test(cb.banner || '') && cb.board?.name === 'BACK TO BACK', cb);
  // round 11: the director's twist, called early here (twistAt 0): banner, goal line with the seconds left, its targets flashing
  await page.evaluate(() => { const g = window.__b36.game; g.twistAt = 0; g.twistDone = false; if (g.sim.ballOnPlunger()) g.release(0.65); });
  const tw = await waitFor(page, () => { const r = window.__b36.v.replay; return r && r.twist; }, 20000); await sleep(600);
  await page.screenshot({ path: OUT + '/twist.png' });
  const twv = await page.evaluate(() => ({ twist: window.__b36.v.replay?.twist, dare: window.__b36.v.replay?.dare, mode: document.querySelector('.stat .mode')?.textContent, banner: document.getElementById('banner')?.textContent }));
  ok('twistCalled', !!tw && twv.twist && /TWIST/.test(twv.mode || '') && twv.twist.secs > 0, twv);
  await page.evaluate(() => window.__b36.game.ui.ended({ listeners: 23450, ending: '', tier: 'great', flags: [], clean: 7, wrong: 1, missed: 2, story: 0, bestCombo: 4, endedEarly: false, endingsFound: ['rough', ''], adlibs: 1, combos: 3, skill: 1, drains: 2, standby: 0 }));
  await sleep(2500);
  const nx = await page.evaluate(() => document.querySelector('.paper .next')?.textContent || '');
  ok('paperNext', /ENDING 2/.test(nx) && /COWBELL/.test(nx), { nx });
  await page.screenshot({ path: OUT + '/paper.png' });
} catch (e) { rep.errors.push('runner: ' + String(e).slice(0, 300)); }
await browser.close(); srv.close();
rep.pass = !rep.errors.length && Object.values(rep.checks).every(c => c.pass);
fs.writeFileSync(OUT + '/skill-check.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep, null, 1));
