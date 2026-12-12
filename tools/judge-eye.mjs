// Round 18: the judges' stranger, from the screen. Plays an episode's first show in Chromium (SwiftShader, 1280x720) the way a headless
// judge bot does: it sees only screenshots of the table (as fast as they come, ~5-15 a second on software GL), finds the moving ball by
// frame differences, and presses Shift keys 150-250 ms after a frame shows the ball low on its side; Space launches when nothing moves.
// Round 20: it also reads the banner text, as a judge reads the screen, and flips the side a STAGE MAGNET banner names. It never reads the game's state to play; the game's own numbers are read only at the end to report (drains, what came true, the paper).
// node tools/judge-eye.mjs [ep1|ep2] [maxMinutes=9]   (after npm run build:test; playwright). Writes test-out/judge-eye-<ep>.json and a few frames.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { chromium } from 'playwright';
const EP = process.argv[2] || 'ep2', MAXMIN = +(process.argv[3] || 9);
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/judge-eye'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
// a PNG decoder for the screenshots (8-bit RGB or RGBA, not interlaced): grey levels
function grey(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break; p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp; const cur = Buffer.alloc(stride), prev = Buffer.alloc(stride); const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255; }
    for (let x = 0; x < w; x++) g[y * w + x] = (cur[x * bpp] * 3 + cur[x * bpp + 1] * 6 + cur[x * bpp + 2]) / 10; cur.copy(prev); }
  return { w, h, g };
}
await page.goto('http://localhost:' + port + '/?show=' + EP); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
await page.evaluate(() => localStorage.clear());
await page.keyboard.press('Space'); await sleep(1200);
// the table's lower half, where a judge looks for the ball; the left and right halves are the two flippers
const CLIP = { x: 380, y: 420, width: 520, height: 300 }, MIDX = 640 - CLIP.x;
const T0 = Date.now(); let prevG = null, still = 0, frames = 0, presses = 0, launches = 0, lastShot = 0, lastBall = null, stillPresses = 0, lastRead = 0, readPresses = 0; const shots = [];
const st = () => page.evaluate(() => ({ state: window.__b36.state, live: window.__b36.game.live }));
while (Date.now() - T0 < MAXMIN * 60000) {
  if (frames % 40 === 0) { const s = await st(); if (s.state === 'paper') break; }
  const t = Date.now(); const png = await page.screenshot({ type: 'png', clip: CLIP }); frames++; const G = grey(png);
  if (frames % 300 === 1 && shots.length < 4) { const f = OUT + '/' + EP + '-' + shots.length + '.png'; fs.writeFileSync(f, png); shots.push(f); }
  // round 20: it reads the banner the way a judge reads the screen, and follows a STAGE MAGNET call (FLIP LEFT / FLIP RIGHT) once
  const bnText = await page.evaluate(() => { const b = document.querySelector('#banner'); return b && b.classList.contains('show') ? b.textContent || '' : ''; });
  if (/^STAGE MAGNET/.test(bnText) && Date.now() - lastRead > 4000) { lastRead = Date.now(); const key = /FLIP LEFT/.test(bnText) ? 'ShiftLeft' : 'ShiftRight'; presses++; readPresses++; lastShot = Date.now();
    const react = 400 + Math.random() * 600; setTimeout(async () => { try { await page.keyboard.down(key); await sleep(90 + Math.random() * 160); await page.keyboard.up(key); } catch {} }, react); }
  let n = 0, sx = 0, sy = 0;
  if (prevG && prevG.g.length === G.g.length) for (let i = 0; i < G.g.length; i += 2) { if (Math.abs(G.g[i] - prevG.g[i]) > 45 && G.g[i] > 120) { n++; sx += i % G.w; sy += (i / G.w) | 0; } }
  prevG = G;
  if (n > 6 && n < 900) {
    still = 0; const bx = sx / n, by = sy / n; lastBall = { bx, by };
    // low on the table (the last 30% of the clip) and not just after a flip of our own: press that side's flipper after a human-ish delay
    if (by > G.h * 0.7 && Date.now() - lastShot > 450) {
      const key = bx < MIDX ? 'ShiftLeft' : 'ShiftRight'; lastShot = Date.now(); presses++;
      const react = 150 + Math.random() * 100, hold = Math.random() < 0.12 ? 600 + Math.random() * 900 : 90 + Math.random() * 160;
      setTimeout(async () => { try { await page.keyboard.down(key); await sleep(hold); await page.keyboard.up(key); } catch {} }, react - (Date.now() - t));
    }
  } else if (++still >= 2 && still <= 12 && lastBall && lastBall.by > G.h * 0.7 && Date.now() - lastShot > 1500) {
    // round 20: the ball was last seen low and nothing has moved since: a judge sees a ball sitting on a flipper and flips that side
    const key = lastBall.bx < MIDX ? 'ShiftLeft' : 'ShiftRight'; lastShot = Date.now(); presses++; stillPresses++;
    await page.keyboard.down(key); await sleep(90 + Math.random() * 160); await page.keyboard.up(key);
  } else if (still > 25) { still = 0; launches++; await page.keyboard.down('Space'); await sleep(700 + Math.random() * 500); await page.keyboard.up('Space'); }
}
const g = await page.evaluate(() => { const g = window.__b36.game; return { state: window.__b36.state, first: g.firstShow, drains: g.drains, flags: [...g.flags], story: g.story, clean: g.clean, wrong: g.wrongs, missed: g.missed, demoAt: g.demoAt, demoAssists: g.demoAssists, demoRung: g.demoRung, airStoryLog: g.airStoryLog, dareN: g.dareN, dareAssists: g.dareAssists, storyDareLog: g.storyDareLog, magnetN: g.magnetN, magnetFlips: g.magnetFlips, guideLog: g.guideLog, redHits: g.redHits, saveOverBns: g.saveOverBns, shotN: g.shotN, cheers: g.cheers, tier: g.lastResult?.tier, head: document.querySelector('#paper .head')?.textContent || '', ending: document.querySelector('#paper .ending')?.textContent || '' }; });
const rep = { ep: EP, secs: Math.round((Date.now() - T0) / 1000), frames, fps: +(frames / ((Date.now() - T0) / 1000)).toFixed(1), presses, stillPresses, readPresses, launches, ...g, shots, errors };
fs.writeFileSync(path.resolve('test-out/judge-eye-' + EP + '.json'), JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep));
await browser.close(); srv.close();
