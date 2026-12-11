// renders the studio mid-line and crops the speaker: node tools/fig_probe.mjs out.png
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('site'); const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(fs.statSync(f, { throwIfNoEntry: false })?.isDirectory() ? f + '/index.html' : f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&hq=1&ep=1');
await p.waitForTimeout(1500);
await p.click('.md:has(b:text-is("Veteran"))').catch(() => {}); await p.click('text=Go on the air').catch(() => p.keyboard.press('Enter'));
const out = process.argv[2];
const t0 = Date.now(); for (let i = 0; i < 10; i++) { await p.waitForTimeout(i ? 150 : 9000); await p.screenshot({ path: out.replace('.png', '-' + i + '.png'), clip: { x: 520, y: 120, width: 420, height: 300 }, timeout: 120000 }); }
console.log(JSON.stringify(await p.evaluate(async () => { const s = window.__studio; const r = []; for (let i = 0; i < 60; i++) { r.push(s.speaker ? (s.mouthOpen(s.speaker) ? 1 : 0) : -1); await new Promise(f => setTimeout(f, 50)); } return r.join(''); })));
await b.close(); srv.close();
