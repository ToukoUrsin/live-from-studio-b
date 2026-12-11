import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const root = path.resolve('site');
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); s.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&norender=1');
await page.click('button.go'); await page.waitForFunction(() => window.__sb, null, { timeout: 60000 });
for (let i = 0; i < 6; i++) {
  console.log(JSON.stringify(await page.evaluate(() => { const e = window.__sb.eng; const ts = e.ctx.getOutputTimestamp(); const pn = performance.now(); return { cur: e.now, ctxT: ts.contextTime, perfT: ts.performanceTime, pn, press: e.pressTime(pn), outL: e.ctx.outputLatency, baseL: e.ctx.baseLatency, state: e.ctx.state }; })));
  await page.waitForTimeout(500);
}
// also: evaluate round-trip time
for (let k = 0; k < 10; k++) { const t = Date.now(); for (let i = 0; i < 20; i++) await page.evaluate(() => 1); const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); })); console.log('t', k * 5, 'rtt ms', (Date.now() - t) / 20, 'fps', fps); await page.waitForTimeout(4000); }
const prof = await page.evaluate(() => new Promise(r => { const o = new PerformanceObserver(l => { r(l.getEntries().slice(0, 10).map(e => [e.name, Math.round(e.duration)])); }); o.observe({ type: 'longtask', buffered: true }); setTimeout(() => r('none'), 3000); }));
console.log('longtasks', JSON.stringify(prof));
await browser.close(); srv.close();
