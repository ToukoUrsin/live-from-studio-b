// Round 18: two frames of a first-show red coming true on a late, ricocheting shot (the ball reaches the red COWBELL 3 s after
// the flip, having touched the table on the way, inside the first show's 5 s window): it must still read as the player's shot.
// node tools/shot-frames.mjs   (after npm run build:test; playwright). Writes test-out/shot/a-hit.png, b-after.png and shot.json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/shot'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto('http://localhost:' + port + '/'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
await page.evaluate(() => localStorage.clear());
await page.keyboard.press('Space'); await sleep(1500); await page.keyboard.press('KeyS');
await page.waitForFunction(() => window.__b36.game.live, null, { timeout: 120000 });
await page.waitForFunction(() => { const g = window.__b36.game; if (g.sim.ballOnPlunger()) g.release(0.62); const c = g.active; return c && !c.done && c.armed.includes('cowbell') && g.sim.balls.length === 1 && !g.sim.ballOnPlunger(); }, null, { timeout: 240000, polling: 250 });
// the ball heads for the red from beside the left flipper; the shot state says: flipped 3 s ago, and it touched the table on the way
const n0 = await page.evaluate(() => {
  const g = window.__b36.game; const all = Object.values(g.sim).filter(Array.isArray).flat().concat(Object.values(g.sim.table || {}).filter(Array.isArray).flat());
  const s = all.find(o => o && o.id === 't_cowbell' && o.ax !== undefined); const b = g.sim.balls[0]; const f = g.sim.flippers[0];
  const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2; const sx = f.px + f.len * 0.75, sy = f.py + 0.035; const dx = mx - sx, dy = my - sy, d = Math.hypot(dx, dy), v = 3.2;
  b.x = sx; b.y = sy; b.vx = dx / d * v; b.vy = dy / d * v + 0.25;
  g.flipShotT = g.gt - 3; g.touched = true; g.bounced = true; g.flipSlow = false; g.flipHeld = 0; g.saveUntil = g.gt + 30; return g.shotN;
});
await page.waitForFunction(n0 => window.__b36.game.shotN > n0, n0, { timeout: 8000, polling: 'raf' });
const st = () => page.evaluate(() => { const g = window.__b36.game; return { gt: +g.gt.toFixed(2), sinceFlip: +(g.gt - g.flipShotT).toFixed(2), flags: [...g.flags], banner: document.querySelector('#banner, .banner')?.textContent || '', ev: (document.querySelector('#evT')?.textContent || '') }; });
const a = await st(); await page.screenshot({ path: OUT + '/a-hit.png' });
await sleep(1000); const b = await st(); await page.screenshot({ path: OUT + '/b-after.png' });
const rep = { a, b, errors }; fs.writeFileSync(OUT + '/shot.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep));
await browser.close(); srv.close();
