// Checks the round-6 fixes: siren on MOTOR AND SIREN SLOWING, Veteran dares, page never scrolls, end card at 1366x768, HUD at 2560x1440
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const out = process.argv[2] || 'test-out/fix'; fs.mkdirSync(out, { recursive: true });
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const port = srv.address().port;
const KEY = { bell: '1', phone: '2', door_slam: '3', door_open: '4', knock: '5', motor: '6', motor_stop: '6', motor_up: '7', gears: '8', siren: '9', horn: '0', squeal: 'q', punch: 'w', gunshot: 'e', cowbell: 'a', coconuts: 's', thunder: 'd', wind: 'f', bird: 'g', cellophane: 'h' };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const R = { errors: [] };
async function big() {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
  page.on('pageerror', e => R.errors.push('big ' + e));
  await page.goto('http://127.0.0.1:' + port + '/index.html?test=1&ep=2');
  await page.click('button.go'); await page.waitForFunction(() => window.__sb, null, { timeout: 60000 });
  await page.waitForTimeout(25000);
  await page.screenshot({ path: out + '/big-2560.png' });
  R.big = await page.evaluate(() => ({ script: document.querySelector('.script')?.getBoundingClientRect().width, tally: document.querySelector('.toggles')?.getBoundingClientRect().height }));
  await page.close();
}
async function run() {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on('pageerror', e => R.errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('sb.mode', 'veteran'); localStorage.setItem('sb.ep', '0'); });
  await page.goto('http://127.0.0.1:' + port + '/index.html?test=1&norender=1');
  R.goLabel = await page.textContent('button.go');
  await page.click('button.go'); await page.waitForFunction(() => window.__sb, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  R.dares = await page.evaluate(() => document.querySelector('.dares')?.innerText);
  const seen = new Set(); let shift = 0; let lastH = 0;
  for (;;) {
    const st = await page.evaluate(() => { const s = window.__sb; const p = s.show.pending; return { now: s.eng.pressTime(performance.now()) + s.eng.offsetMs / 1000, p: p ? { id: p.step.id, mark: p.mark, prop: p.step.prop } : null, ended: s.log.some(e => e.t === 'end'), rides: s.show.rides.map(r => r.prop), top: Math.abs(document.querySelector('.app').getBoundingClientRect().top) + (document.scrollingElement.scrollTop || 0) + Math.abs(document.querySelector('.stage')?.getBoundingClientRect().top || 0) }; });
    shift = Math.max(shift, st.top);
    if (st.ended) break;
    if (st.p && !seen.has(st.p.id) && st.now >= st.p.mark - 0.006) { seen.add(st.p.id); await page.keyboard.press(st.p.id === 'C20' ? '9' : st.p.id === 'C05' ? 'd' : KEY[st.p.prop]); }
    else if (!st.p && Date.now() - lastH > 1200) { lastH = Date.now(); await page.keyboard.press('Space'); }
    for (const r of st.rides) await page.keyboard.press(KEY[r]);
    await page.waitForTimeout(st.p ? 2 : 120);
  }
  R.shift = shift;
  R.res = await page.evaluate(() => window.__sb.log.filter(e => e.t === 'result').map(e => e.r.id + ':' + e.r.grade + (e.r.got ? '/' + e.r.got : '')));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/end-1366.png' });
  R.head = await page.textContent('.end h2');
  await page.click('text=Ad-lib book'); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/book-1366.png' });
  R.btns = await page.evaluate(() => { const b = document.querySelector('.endbtns').getBoundingClientRect(); return { bottom: b.bottom, vh: innerHeight }; });
  R.endText = (await page.textContent('.end')).slice(0, 1500);
  await page.close();
}
await Promise.all([run(), big()]);
console.log(JSON.stringify(R));
await browser.close(); srv.close();
