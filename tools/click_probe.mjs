import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = {};
for (const [W, H] of [[1366, 768], [1920, 1080]]) {
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&ep=1');
await page.waitForTimeout(2000); await page.click('button.go');
await page.waitForFunction(() => window.__sb && window.__studio, null, { timeout: 90000 }); await page.waitForTimeout(3000);
const aims = await page.evaluate(() => { const st = window.__studio; const cam = st.cam; const rc = st.canvas.getBoundingClientRect(); const V = cam.position.constructor; const res = {};
  for (const [id, rig] of st.props) { const pts = []; rig.group.updateMatrixWorld(true); rig.group.traverse(o => { if (!o.isMesh || o === rig.hit) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 40))) { const p = new V().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).project(cam); pts.push([rc.left + (p.x + 1) / 2 * rc.width, rc.top + (1 - p.y) / 2 * rc.height]); } });
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; const el = document.elementFromPoint(cx, cy);
    res[id] = { x: Math.round(cx), y: Math.round(cy), top: el ? el.tagName + '.' + el.className : null, pick: st.pick({ clientX: cx, clientY: cy }) }; }
  return res; });
const fired = {};
for (const [id, a] of Object.entries(aims)) { const n0 = await page.evaluate(() => window.__sb.log.filter(e => e.t === 'sound').length); await page.mouse.click(a.x, a.y); await page.waitForTimeout(400); const ev = await page.evaluate(n => window.__sb.log.filter(e => e.t === 'sound').slice(n).map(e => e.action), n0); fired[id] = ev.join(',') || 'NONE'; }
out[W + 'x' + H] = Object.fromEntries(Object.entries(aims).map(([id, a]) => [id, a.top + ' pick=' + a.pick + ' fired=' + fired[id]]));
await page.close(); }
console.log(JSON.stringify(out)); await browser.close(); srv.close();