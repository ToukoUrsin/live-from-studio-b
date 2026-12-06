// Quick looks: node tools/shot.mjs outdir w h t1,t2,... [keys]  (screenshots at seconds after Go; presses keys at 1s spacing from 3s)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [out = 'test-out/shot', W = '1280', H = '800', ts = '2,6', keys = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, hasTouch: +H > +W, isMobile: +H > +W });
const errors = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); }); page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1');
await page.waitForTimeout(1500);
await page.screenshot({ path: out + '/title.png' });
await page.click('button.go');
await page.waitForFunction(() => window.__sb, null, { timeout: 60000 });
const t0 = Date.now(); const times = ts.split(',').map(Number); const ks = keys.split('');
let ki = 0, si = 0;
while (si < times.length) {
  const el = (Date.now() - t0) / 1000;
  if (ki < ks.length && el > 3 + ki) { await page.keyboard.press(ks[ki]); ki++; }
  if (el > times[si]) { await page.screenshot({ path: out + '/t' + times[si] + '.png' }); si++; }
  await page.waitForTimeout(20);
}
const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
console.log(JSON.stringify({ errors: errors.slice(0, 10), fps }));
await browser.close(); srv.close();
