// screenshots the camera pushed in on a cover after a missed cue: node tools/cover_probe.mjs out.png [w] [h]
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2] || 'test-out/cover.png'; const W = +(process.argv[3] || 1366), H = +(process.argv[4] || 768);
const root = path.resolve('site'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&ep=1&hq');
await p.waitForTimeout(1500); await p.evaluate(() => localStorage.setItem('sb.mode', 'veteran')); await p.reload(); await p.waitForTimeout(1500);
await p.click('button.go'); await p.waitForFunction(() => window.__sb, null, { timeout: 60000 });
await p.waitForFunction(() => window.__sb.log.some(e => e.t === 'line' && e.kind === 'adlib'), null, { timeout: 120000, polling: 200 });
const at = await p.evaluate(() => window.__sb.log.find(e => e.t === 'line' && e.kind === 'adlib').at);
await p.waitForFunction(t => window.__sb.eng.now > t, at + (+process.env.AFTER || 2.2), { timeout: 60000, polling: 50 }); await p.screenshot({ path: out });
console.log(JSON.stringify({ errs })); await b.close(); srv.close();
