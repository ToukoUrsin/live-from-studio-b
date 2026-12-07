// Picking probe: for each prop, aim at points inside its drawn shape on screen and check that the click fires that prop. node tools/pick_probe.mjs [w h]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [W = '1366', H = '768'] = process.argv.slice(2);
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1&ep=1');
await page.waitForTimeout(2500); await page.click('button.go');
await page.waitForFunction(() => window.__sb && window.__studio, null, { timeout: 90000 }); await page.waitForTimeout(2500);
const r = await page.evaluate(() => {
  const st = window.__studio; const cam = st.cam; const rc = st.canvas.getBoundingClientRect(); const out = {}; let bad = 0, n = 0;
  const V = cam.position.constructor;
  const scr = v => { const p = v.clone().project(cam); return [rc.left + (p.x + 1) / 2 * rc.width, rc.top + (1 - p.y) / 2 * rc.height]; };
  for (const [id, rig] of st.props) {
    // the prop's drawn pixels: the projected vertices of its visible meshes; aim at their centroid and at points between it and the vertices
    const pts = []; rig.group.updateMatrixWorld(true);
    rig.group.traverse(o => { if (!o.isMesh || o === rig.hit) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 40))) pts.push(scr(new V().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld))); });
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const aims = [[cx, cy], ...pts.filter((_, i) => i % 7 === 0).slice(0, 12).map(p => [cx + (p[0] - cx) * 0.6, cy + (p[1] - cy) * 0.6])];
    const got = aims.map(([x, y]) => st.pick({ clientX: x, clientY: y }));
    // count only aims that land on this prop's own drawn mesh first (others are legitimately in front)
    const wrong = got.filter(g => g && g !== id); n += got.length; bad += wrong.length;
    out[id] = { at: [Math.round(cx), Math.round(cy)], center: got[0], wrong: [...new Set(wrong)] };
  }
  out.judge_point = st.pick({ clientX: 705 * rc.width / 1366, clientY: 485 * rc.height / 768 });
  return { n, bad, out };
});
console.log(JSON.stringify({ W, H, errors, ...r }));
await browser.close(); srv.close();
