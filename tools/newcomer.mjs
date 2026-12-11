// First 90 seconds as a stranger (run through drun with playwright): node tools/newcomer.mjs [secs=90] [eps=2,1]
// Presses Space on the title, then plays like a newcomer: flips 150-300 ms late when the ball is already at a flipper, mashes now and
// then, never reads the strip, only touches the plunger if a ball has sat there 6 s. A screenshot every second, the on-screen text
// every time it changes, and contact sheets (3x3) in test-out/newcomer/. Report: test-out/newcomer/<ep>.json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SECS = +(process.argv[2] || 90); const EPS = (process.argv[3] || '2,1').split(','); const SIZE = process.argv[4] || '1280x720'; const [VW, VH] = SIZE.split('x').map(Number);
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/newcomer' + (SIZE === '1280x720' ? '' : '-' + SIZE)); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (const ep of EPS) {
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  await page.goto('http://localhost:' + port + '/' + (ep === '1' ? '?show=ep1' : ''));
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await sleep(1200);
  // every change of on-screen text, with the game clock
  await page.evaluate(() => {
    window.__txt = []; const t0 = performance.now(); const last = {};
    const ids = ['banner', 'event', 'cue', 'callout', 'who', 'text', 'stat', 'onair', 'scene', 'delta', 'launch', 'rehskip'];
    setInterval(() => { for (const id of ids) { const el = document.getElementById(id); if (!el) continue; const vis = (el.offsetParent !== null || getComputedStyle(el).position === 'fixed') && el.getClientRects().length > 0 && getComputedStyle(el).opacity !== '0' && getComputedStyle(el).visibility !== 'hidden'; const s = vis ? (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 200) + (id === 'cue' || id === 'onair' || id === 'banner' || id === 'event' || id === 'callout' ? ' [' + el.className + ']' : '') : ''; if (s !== last[id]) { last[id] = s; window.__txt.push([+((performance.now() - t0) / 1000).toFixed(2), id, s]); } } }, 100);
  });
  const state = () => page.evaluate(() => { const g = window.__b36.game; const b = g.sim.balls; return { st: window.__b36.state, gt: +g.gt.toFixed(1), step: g.stepId, live: g.live, reh: g.rehearsal, plunger: !!g.sim.ballOnPlunger(), balls: b.map(q => [+q.x.toFixed(3), +q.y.toFixed(3), +q.vx.toFixed(2), +q.vy.toFixed(2), q.inLane ? 1 : 0]), ball: g.ball, lis: g.listeners, clean: g.clean, wrong: g.wrongs, missed: g.missed, flags: [...g.flags], active: g.active ? { obj: g.active.objId, armed: g.active.armed } : null, paused: g.paused, demoAt: g.demoAt, post: +g.postT.toFixed(1) }; });
  const t0 = Date.now(); const frames = []; const log = []; let nextShot = 0; let onPlungerSince = -1; const keyDown = { KeyZ: 0, Slash: 0 }; const pend = { KeyZ: -1, Slash: -1 };
  await page.keyboard.press('Space');
  while (Date.now() - t0 < SECS * 1000) {
    const now = (Date.now() - t0) / 1000; const s = await state();
    if (now >= nextShot) { const f = OUT + '/ep' + ep + '-' + String(Math.round(now)).padStart(3, '0') + '.jpg'; await page.screenshot({ path: f, type: 'jpeg', quality: 70 }); frames.push([+now.toFixed(1), path.basename(f)]); log.push({ t: +now.toFixed(1), ...s }); nextShot = Math.floor(now) + 1; }
    // plunger: a newcomer does not know the ball needs launching; after 6 s of it sitting there, they press Space
    if (s.plunger && s.st === 'play') { if (onPlungerSince < 0) onPlungerSince = now; if (now - onPlungerSince > 6) { log.push({ t: +now.toFixed(1), act: 'newcomer presses Space for the plunger after ' + (now - onPlungerSince).toFixed(1) + ' s' }); await page.keyboard.down('Space'); await sleep(500); await page.keyboard.up('Space'); onPlungerSince = -1; } } else onPlungerSince = -1;
    // late flipping
    for (const [key, side] of [['KeyZ', -1], ['Slash', 1]]) {
      const near = s.balls.some(([x, y, , vy, lane]) => !lane && x * side > 0 && Math.abs(x) < 0.14 && y < 0.22 && y > 0.08);
      if (near && pend[key] < 0 && !keyDown[key]) pend[key] = now + 0.15 + rnd() * 0.15;
      if (pend[key] > 0 && now >= pend[key]) { pend[key] = -1; await page.keyboard.down(key); keyDown[key] = now; }
      if (keyDown[key] && now - keyDown[key] > 0.12) { await page.keyboard.up(key); keyDown[key] = 0; }
    }
    if (rnd() < 0.01) { const k = rnd() < 0.5 ? 'KeyZ' : 'Slash'; await page.keyboard.down(k); await sleep(80); await page.keyboard.up(k); }
    await sleep(40);
  }
  const txt = await page.evaluate(() => window.__txt);
  fs.writeFileSync(OUT + '/ep' + ep + '.json', JSON.stringify({ ep, errors, frames, log, txt }, null, 1));
  // contact sheets, 3x3 at 640x360 with the second written on each
  const imgs = frames.map(([t, f]) => [t, 'data:image/jpeg;base64,' + fs.readFileSync(OUT + '/' + f).toString('base64')]);
  const sheet = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  for (let k = 0; k < imgs.length; k += 9) {
    const part = imgs.slice(k, k + 9);
    await sheet.setContent('<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(3,640px);grid-auto-rows:360px">' + part.map(([t, src]) => '<div style="position:relative"><img src="' + src + '" style="width:640px;height:360px;display:block"><b style="position:absolute;left:6px;top:4px;color:#ff0;background:#000;font:bold 22px monospace;padding:0 6px">' + t.toFixed(0) + 's</b></div>').join('') + '</body>');
    await sleep(200); await sheet.screenshot({ path: OUT + '/ep' + ep + '-sheet-' + String(k / 9).padStart(2, '0') + '.png' });
  }
  await sheet.close(); await page.close();
  console.log('ep' + ep, 'frames', frames.length, 'errors', errors.length);
}
await browser.close(); srv.close();
