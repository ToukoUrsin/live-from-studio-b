// close look at the cast: node tools/cast_probe.mjs outdir [w] [h]. Pauses the show, sets the scene, speaker and pose by hand, and screenshots each.
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2] || 'test-out/cast'; const W = +(process.argv[3] || 1920), H = +(process.argv[4] || 1080); fs.mkdirSync(out, { recursive: true });
const root = path.resolve('site'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&ep=1&hq');
await p.waitForTimeout(1500); await p.click('button.go'); await p.waitForFunction(() => window.__sb && window.__sb.studio, null, { timeout: 60000 });
await p.waitForTimeout(3000); await p.evaluate(() => { window.__sb.show.stop(); });
const shots = [['S4', 'JIM', 0, 0], ['S4', 'BESS', 0, 0], ['S2', 'JERRY', 0, 1], ['S4', 'MARY', 1, 0], ['S1', 'ANNOUNCER', 0, 0]];
for (const [sc, who, startle, push] of shots) {
  await p.evaluate(([sc, who, startle, push]) => { const st = window.__sb.studio; window.__sb.show.stop?.(); st.setScene(sc); clearInterval(window.__f); window.__f = setInterval(() => { st.speaker = who; st.setOnAir(true); }, 30); st.talkLine = { who, at: st.now(), m: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4] }; if (push) st.cover(st.now() + 30); if (startle) setTimeout(() => st.startle(), 1700); }, [sc, who, startle, push]);
  await p.waitForTimeout(startle ? 1900 : 2600); await p.screenshot({ timeout: 180000, path: out + '/' + who + (startle ? '-startle' : '') + (push ? '-push' : '') + '.png' });
}
console.log(JSON.stringify({ errs })); await b.close(); srv.close();
