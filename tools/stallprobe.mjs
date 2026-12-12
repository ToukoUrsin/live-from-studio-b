// round 16 stall hunt (u10: soft GL p99 frame time 267-333 ms over 10 min): a whole show on software GL with the bot
// playing, every frame's interval, and for each long one what happened in it (shader programs, textures, canvas resizes,
// tier/pixel changes, heap drop = GC, long tasks, the show's event). node tools/stallprobe.mjs TAG SITE WxH [secs] [query]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'stall', SITED = 'site', SIZE = '1366x768', SECS = '600', QX = ''] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [w, h] = SIZE.split('x').map(Number); const R = { size: SIZE, errors: [], console: [] };
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', e => R.errors.push(String(e).slice(0, 300))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(m.text().slice(0, 200)); });
await page.goto('http://localhost:' + port + '/?show=ep1' + QX); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1500);
await page.evaluate(() => {
  const S = window.__st = { fr: [], ev: [], lt: [], cur: [] };
  const B = window.__b36, view = B.view, ren = view.renderer;
  const note = s => S.cur.push(s);
  for (const k of ['resize', 'setTier', 'setPixelRatio', 'setRenderEvery']) { const f = view[k].bind(view); view[k] = (...a) => { const t0 = performance.now(); const r = f(...a); note(k + '(' + a.map(x => typeof x === 'number' ? +x.toFixed(2) : String(x)).join(',') + ') ' + (performance.now() - t0).toFixed(1) + 'ms'); return r; }; }
  const rf = view.render.bind(view); let renMs = 0; view.render = (...a) => { const t0 = performance.now(); const r = rf(...a); renMs += performance.now() - t0; return r; };
  const rr = ren.render.bind(ren); let glMs = 0, glN = 0; ren.render = (...a) => { const t0 = performance.now(); const r = rr(...a); glMs += performance.now() - t0; glN++; return r; };
  new PerformanceObserver(l => { for (const e of l.getEntries()) S.lt.push([+e.startTime.toFixed(0), +e.duration.toFixed(0)]); }).observe({ type: 'longtask', buffered: true });
  let last = performance.now(), prog = ren.info.programs?.length || 0, tex = ren.info.memory.textures, geo = ren.info.memory.geometries, heap = performance.memory?.usedJSHeapSize || 0;
  const txt = id => (document.getElementById(id)?.textContent || '').slice(0, 40);
  const loop = t => {
    const dt = t - last; last = t;
    const p = ren.info.programs?.length || 0, x = ren.info.memory.textures, g = ren.info.memory.geometries, hp = performance.memory?.usedJSHeapSize || 0;
    const f = [+t.toFixed(0), +dt.toFixed(1), +renMs.toFixed(1), +glMs.toFixed(1), glN];
    S.fr.push(f);
    const ctx = [];
    if (p !== prog) ctx.push('programs ' + prog + '->' + p); if (x !== tex) ctx.push('textures ' + tex + '->' + x); if (g !== geo) ctx.push('geoms ' + geo + '->' + g);
    if (hp < heap - 1.5e6) ctx.push('heap -' + ((heap - hp) / 1e6).toFixed(1) + 'MB');
    ctx.push(...S.cur);
    if (dt > 45 || ctx.length) S.ev.push({ t: +t.toFixed(0), dt: +dt.toFixed(0), ren: +renMs.toFixed(1), gl: +glMs.toFixed(1), ctx, evT: txt('evT'), ban: document.getElementById('banner')?.classList.contains('show') ? txt('banner') : '', cue: B.v?.board?.call?.prop || '', cast: document.getElementById('cast')?.className || '' });
    prog = p; tex = x; geo = g; heap = hp; S.cur = []; renMs = 0; glMs = 0; glN = 0;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
await page.keyboard.press('Space'); await page.waitForFunction(() => window.__b36.game?.started, null, { timeout: 20000 }).catch(() => {});
await page.evaluate(() => { window.__b36.game.bot = true; });
const t0 = Date.now(); let over = false;
while (Date.now() - t0 < Number(SECS) * 1000) { await sleep(10000); over = await page.evaluate(() => !!window.__b36.game?.over || window.__b36.state !== 'play'); if (over) break; }
const st = await page.evaluate(() => { const S = window.__st; return { fr: S.fr, ev: S.ev, lt: S.lt, perf: window.__perf, crop: window.__crop, programs: window.__b36.view.renderer.info.programs?.length }; });
// frames from the moment play starts (skip the first 3 s of warm-up after Space)
const fr = st.fr.filter(f => f[0] > st.fr[0][0] + 3000); const dts = fr.map(f => f[1]).sort((a, b) => a - b);
const pct = q => dts[Math.min(dts.length - 1, Math.floor(q * dts.length))];
const drawn = fr.filter(f => f[4] > 0).length; const secs = (fr[fr.length - 1][0] - fr[0][0]) / 1000;
R.summary = { secs: +secs.toFixed(0), over, frames: fr.length, rafFps: +(fr.length / secs).toFixed(1), drawFps: +(drawn / secs).toFixed(1), p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), p999: pct(0.999), max: dts[dts.length - 1], n50: dts.filter(d => d > 50).length, n100: dts.filter(d => d > 100).length, n250: dts.filter(d => d > 250).length, longtasks: st.lt.length, perf: st.perf, crop: st.crop, programs: st.programs };
R.worst = [...st.ev].sort((a, b) => b.dt - a.dt).slice(0, 40);
R.events = st.ev.filter(e => e.ctx.length).slice(0, 300);
fs.writeFileSync(OUT + '/stall-' + SIZE + '.json', JSON.stringify({ ...R, lt: st.lt }, null, 1));
console.log('SUMMARY ' + SIZE + ' ' + JSON.stringify(R.summary));
for (const e of R.worst.slice(0, 25)) console.log('W ' + JSON.stringify(e));
console.log('ERRS', JSON.stringify(R.errors), 'CONSOLE', JSON.stringify(R.console.slice(0, 5)));
await browser.close(); srv.close(); process.exit(0);
