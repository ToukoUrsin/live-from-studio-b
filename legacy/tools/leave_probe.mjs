// renders the studio mid-line and crops the speaker: node tools/fig_probe.mjs out.png
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('site'); const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(fs.statSync(f, { throwIfNoEntry: false })?.isDirectory() ? f + '/index.html' : f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&norender=1&ep=1');
await p.waitForTimeout(1500); await p.click('button.go'); await p.waitForTimeout(6000);
await p.keyboard.press('p'); await p.waitForTimeout(300); const pausedShown = await p.isVisible('.paused');
await p.click('.paused button.link'); await p.waitForTimeout(800);
const title = await p.isVisible('button.go'); const t0 = await p.evaluate(() => window.__sb.show.stopped);
await p.click('button.go'); await p.waitForTimeout(5000); const live = await p.evaluate(() => !window.__sb.show.stopped && window.__sb.log.length);
console.log(JSON.stringify({ pausedShown, title, oldStopped: t0, live, errs }));
await b.close(); srv.close();