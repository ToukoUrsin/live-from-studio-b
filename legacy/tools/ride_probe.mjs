// screenshots a ride in progress (Episode 1, Pro): node tools/ride_probe.mjs outdir [w] [h]
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2] || 'test-out/ride'; fs.mkdirSync(out, { recursive: true }); const W = +(process.argv[3] || 1366), H = +(process.argv[4] || 768);
const root = path.resolve('site'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&norender=1&ep=1');
await p.waitForTimeout(1200); await p.click('button.go'); await p.waitForFunction(() => window.__sb, null, { timeout: 60000 });
const KEY = { bird: 'g', cellophane: 'h', siren: '9', wind: 'f', coconuts: 's' };
let shot = 0; const t0 = Date.now();
while (Date.now() - t0 < 80000 && shot < 2) {
  const st = await p.evaluate(() => { const s = window.__sb.show; return { p: s.pending && { prop: s.pending.step.prop, mark: s.pending.mark }, now: window.__sb.eng.now, rides: s.rides.map(r => ({ prop: r.prop, e: r.e })) }; });
  if (st.p && st.now >= st.p.mark - 0.005) await p.keyboard.press(st.p.prop === 'bell' ? '1' : st.p.prop === 'phone' ? '2' : st.p.prop === 'door_slam' ? '3' : KEY[st.p.prop] || '5');
  if (st.rides.length) { for (const r of st.rides) await p.keyboard.press(KEY[r.prop]); await p.waitForTimeout(500);
    if (Date.now() - t0 > 4000) { await p.evaluate(() => window.__studio?.comp.render()); await p.screenshot({ path: out + '/ride' + shot + '.png' }); shot++; await p.waitForTimeout(4000); } }
  await p.waitForTimeout(st.p ? 4 : 40);
}
console.log(JSON.stringify({ shot, errs })); await b.close(); srv.close();
