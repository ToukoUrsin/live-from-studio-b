// Headless playthrough: node tools/play.mjs <mode> [outdir]; modes: perfect | miss | wrong | human
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const mode = process.argv[2] || 'perfect'; const out = process.argv[3] || 'test-out/' + mode;
fs.mkdirSync(out, { recursive: true });
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const port = srv.address().port;
const KEY = { bell: '1', phone: '2', door_slam: '3', door_open: '4', knock: '5', motor: '6', motor_stop: '6', motor_up: '7', gears: '8', siren: '9', horn: '0', squeal: 'q', punch: 'w', gunshot: 'e', cowbell: 'a', coconuts: 's', thunder: 'd', wind: 'f', bird: 'g', cellophane: 'h' };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e)));
const t0 = Date.now();
await page.goto('http://127.0.0.1:' + port + '/index.html?test=1&norender=1' + (process.env.EP ? '&ep=' + process.env.EP : '') + (process.env.FULL ? '&full=1' : ''));
await page.evaluate(() => window.__studio?.comp.render()); await page.screenshot({ path: out + '/0-title.png' });
await page.click('button.go');
try { await page.waitForFunction(() => window.__sb, null, { timeout: 60000 }); } catch (e) { await page.evaluate(() => window.__studio?.comp.render()); await page.screenshot({ path: out + '/err.png' }); console.log(JSON.stringify({ mode, stuck: true, errors, body: (await page.textContent('body')).slice(0, 100), dbg: await page.evaluate(() => ({ s: location.search, has: typeof window.__sb, scripts: [...document.scripts].map(s => s.src) })) })); process.exit(1); }
if (process.env.STALL) await page.evaluate(ms => { setInterval(() => { const t = performance.now(); while (performance.now() - t < ms); }, 20); }, +process.env.STALL);
let lastStray = Date.now(); let lastHurry = Date.now(); let lastRide = 0;
const dbg = []; const presses = []; const jit = new Map(); const shots = [20, 60, 120, 200]; let si = 0; let done = false; let seen = new Set(); let k = 0; let prevP = false; let justDone = 0;
const human = () => { const u = Math.random(); return (u < 0.5 ? 1 : -1) * Math.pow(Math.random(), 1.5) * 0.12 + 0.03; };
while (!done) {
  const st = await page.evaluate(() => { const s = window.__sb; const p = s.show.pending; const ended = s.log.some(e => e.t === 'end'); return { now: s.eng.pressTime(performance.now()) + s.eng.offsetMs / 1000, p: p ? { id: p.step.id, mark: p.mark, prop: p.step.prop } : null, ended, rides: s.show.rides.map(r => r.prop) }; });
  if (st.ended) break;
  if (process.env.DBG && st.p) dbg.push([((Date.now() - t0) / 1000).toFixed(2), st.p.id, st.now.toFixed(3), st.p.mark.toFixed(3)]);
  if (process.env.MAXT && (Date.now() - t0) / 1000 > +process.env.MAXT) { console.log(JSON.stringify(dbg.filter((d, i) => i % 10 === 0).slice(-30))); console.log(JSON.stringify(await page.evaluate(() => window.__sb.log.filter(e => e.t !== 'line').map(e => e.t + ':' + (e.id || e.action || (e.r && e.r.id + e.r.grade) || '') + '@' + (e.at ?? e.mark ?? 0).toFixed?.(3))))); console.log(JSON.stringify(presses)); process.exit(0); }
  if (st.p && !seen.has(st.p.id)) {
    if (!jit.has(st.p.id)) jit.set(st.p.id, human());
    const target = (mode === 'human' ? st.p.mark + jit.get(st.p.id) : st.p.mark) + (+process.env.OFF || 0);
    if (mode === 'miss') seen.add(st.p.id);
    else if (st.now >= target - 0.006) { seen.add(st.p.id); presses.push([st.p.id, st.now.toFixed(3), ((Date.now() - t0) / 1000).toFixed(2)]); await page.keyboard.press(mode === 'wrong' ? (process.env.WRONGKEY || 'a') : KEY[st.p.prop]); if (process.env.DOUBLE) { await page.waitForTimeout(30); await page.keyboard.press(mode === 'wrong' ? 'a' : KEY[st.p.prop]); } }
  }
  // rides: on the mark and human players keep each ride going with a tap every ~0.4 s (RIDEGAP to change it); missed and wrong-prop runs leave rides alone
  if (st.rides.length && (mode === 'perfect' || mode === 'human') && Date.now() - lastRide > (+process.env.RIDEGAP || 400)) { lastRide = Date.now(); for (const r of st.rides) if (!st.p || KEY[st.p.prop] !== KEY[r]) await page.keyboard.press(KEY[r]); }
  if (process.env.HURRY && !st.p && Date.now() - lastHurry > 1200) { lastHurry = Date.now(); await page.keyboard.press(' '); }
  if (process.env.STRAY && !st.p && Date.now() - lastStray > 9000) { lastStray = Date.now(); await page.keyboard.press('g'); }
  const el = (Date.now() - t0) / 1000;
  // screenshots only just after a cue resolves, so a slow software-GL render never covers a cue window
  if (prevP && !st.p) justDone = Date.now(); prevP = !!st.p;
  if (si < shots.length && el > shots[si] && !st.p && Date.now() - justDone > 400 && Date.now() - justDone < 1500) { await page.evaluate(() => window.__studio?.comp.render()); await page.screenshot({ path: out + '/' + (si + 1) + '-t' + shots[si] + '.png' }); si++; }
  if (el > 900) { errors.push('timeout'); break; }
  await page.waitForTimeout(st.p ? 4 : 30);
}
await page.waitForTimeout(800);
await page.evaluate(() => window.__studio?.comp.render()); await page.screenshot({ path: out + '/9-end.png' });
if (process.env.STRAY) console.log('STRAY ' + JSON.stringify(await page.evaluate(() => { const L = window.__sb.log.filter(e => e.t === 'line'); const rows = {}; for (const e of L) if (e.kind === 'script') rows[e.row || e.id] = (rows[e.row || e.id] || 0) + 1; return { reactions: L.filter(e => e.kind === 'reaction').length, resumed: Object.values(rows).filter(n => n > 1).length, noises: window.__sb.show.noises }; })));
const log = await page.evaluate(() => window.__sb.log);
const end = log.find(e => e.t === 'end');
fs.writeFileSync(out + '/log.json', JSON.stringify(log));
const res = { mode, hurried: await page.evaluate(() => window.__sb.show.hurried), seconds: Math.round((Date.now() - t0) / 1000), errors, results: end?.results?.map(r => r.id + ':' + r.grade + (r.dms !== undefined ? '(' + r.dms + ')' : '') + (r.fresh ? '+new' : '')), score: await page.evaluate(() => Number((document.querySelector('.paper .score b')?.textContent || '').replace(/,/g, '')) || null), rides: end?.rides?.map(r => r.id + ':' + r.ride), gags: end?.gags?.length, noises: end?.noises };
fs.writeFileSync(out + '/summary.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close(); srv.close();
