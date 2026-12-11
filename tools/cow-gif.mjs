// The README's GIF: the cow coming true (run through drun after a build, with playwright and ffmpeg-static): node tools/cow-gif.mjs
// The page runs in real time (the backglass banners animate on the wall clock) and Chromium's screencast hands over every frame it draws,
// each stamped with its time, so the GIF plays at the pace the game was seen. Two aimed shots at the lit red COWBELL (the second sets the cow loose), then the cow on the table.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const FF = (await import('ffmpeg-static')).default;
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/gif'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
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
// a lit red COWBELL on the card, the ball in play
await page.waitForFunction(() => { const g = window.__b36.game; if (g.sim.ballOnPlunger()) g.release(0.62); const c = g.active; return c && !c.done && c.armed.includes('cowbell') && g.sim.balls.length === 1 && !g.sim.ballOnPlunger(); }, null, { timeout: 240000, polling: 250 });
// an aimed shot, played out on the table: the ball leaves the left flipper's tip straight for the target, with the shot state of a held ball just flipped
const shoot = () => page.evaluate(() => {
  const g = window.__b36.game; const all = Object.values(g.sim).filter(Array.isArray).flat().concat(Object.values(g.sim.table || {}).filter(Array.isArray).flat());
  const s = all.find(o => o && o.id === 't_cowbell' && o.ax !== undefined); const b = g.sim.balls[0]; if (!s || !b) return false;
  const f = g.sim.flippers[0]; const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2;
  const sx = f.px + f.len * 0.75, sy = f.py + 0.035; const dx = mx - sx, dy = my - sy, d = Math.hypot(dx, dy), v = 3.2;
  g.flipper(0, true); setTimeout(() => g.flipper(0, false), 180);
  b.x = sx; b.y = sy; b.vx = dx / d * v; b.vy = dy / d * v + 0.25;
  g.flipShotT = g.gt; g.touched = false; g.bounced = false; g.flipSlow = true; g.flipSpd = 0.5; g.saveUntil = g.gt + 30; return true;
});
const cdp = await page.context().newCDPSession(page); const shots0 = []; let k = 0; const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => { const f = OUT + '/f' + String(k++).padStart(4, '0') + '.jpg'; fs.writeFileSync(f, Buffer.from(data, 'base64')); frames.push({ f, ts: metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
const T0 = Date.now(); const at = s => sleep(Math.max(0, T0 + s * 1000 - Date.now()));
let shots = 0;
await at(0.8); await shoot(); shots++;
await at(3.4); await shoot(); shots++;
await at(4.6); const cowOn = await page.evaluate(() => window.__b36.game.flags.has('cow'));
if (!cowOn) await page.evaluate(() => { const g = window.__b36.game; if (g.active && !g.active.done) { g.shotClean = true; g.onObject('t_cowbell'); } });
await at(10.5);
await cdp.send('Page.stopScreencast'); await sleep(300);
const cow = await page.evaluate(() => window.__b36.game.flags.has('cow'));
frames.forEach(x => { x.t = x.ts - frames[0].ts; });
fs.writeFileSync(OUT + '/frames.json', JSON.stringify(frames, null, 1));
// ffmpeg concat with each frame's game-clock duration, then a two-pass palette GIF
const list = frames.map((x, i) => "file '" + x.f + "'\nduration " + Math.max(0.04, ((frames[i + 1]?.t ?? x.t + 0.1) - x.t)).toFixed(3)).join('\n') + "\nfile '" + frames[frames.length - 1].f + "'\n";
fs.writeFileSync(OUT + '/list.txt', list);
const W = +(process.argv[2] || 560), FPS = +(process.argv[3] || 12);
fs.mkdirSync('docs', { recursive: true });
const vf = 'crop=1110:720:170:0,fps=' + FPS + ',scale=' + W + ':-1:flags=lanczos';
execFileSync(FF, ['-y', '-f', 'concat', '-safe', '0', '-i', OUT + '/list.txt', '-vf', vf + ',palettegen=max_colors=160:stats_mode=diff', OUT + '/pal.png'], { stdio: 'ignore' });
execFileSync(FF, ['-y', '-f', 'concat', '-safe', '0', '-i', OUT + '/list.txt', '-i', OUT + '/pal.png', '-lavfi', vf + ' [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', 'docs/cow.gif'], { stdio: 'ignore' });
const rep = { frames: frames.length, secs: +frames[frames.length - 1].t.toFixed(2), shots, cow, cowByFallback: !cowOn, bytes: fs.statSync('docs/cow.gif').size, errors };
fs.writeFileSync(OUT + '/gif.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep));
await browser.close(); srv.close();
