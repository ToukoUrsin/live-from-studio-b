// Frame-time probe: node tools/fps_probe.mjs [w] [h]: software GL (SwiftShader), the worst case a judge without a GPU sees. Prints frame times while a show runs.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [W = '1366', H = '768'] = process.argv.slice(2);
const root = path.resolve('site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H } });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?test=1' + (process.env.NR ? '&norender=1' : ''));
await page.click('button.go'); await page.waitForFunction(() => window.__sb, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const r = await page.evaluate(() => new Promise(res => { const t = []; let last = performance.now(); const f = () => { const n = performance.now(); t.push(n - last); last = n; if (t.length < 120 && n - t[0] < 20000) requestAnimationFrame(f); else res(t); }; requestAnimationFrame(f); }));
const s = r.slice(5).sort((a, b) => a - b); const q = p => s[Math.floor(p * (s.length - 1))];
const st = await page.evaluate(() => { const s = window.__studio; const i = s.r.info.render; let lights = 0, meshes = 0; s.scene.traverse(o => { if (o.isLight) lights++; if (o.isMesh) meshes++; }); return { sw: s.software, pr: s.r.getPixelRatio(), calls: i.calls, tris: i.triangles, lights, meshes }; });
if (process.env.EXP) { // time one direct render per variant
  const v = await page.evaluate(() => { const s = window.__studio; const T = () => { const t = performance.now(); for (let k = 0; k < 5; k++) { s.r.render(s.scene, s.cam); s.r.getContext().finish(); } return +((performance.now() - t) / 5).toFixed(1); };
    const out = { base: T() }; const L = []; s.scene.traverse(o => { if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) L.push(o); });
    L.forEach(l => l.visible = false); out.no_lights = T(); L.forEach(l => l.visible = true);
    const pr = s.r.getPixelRatio(); s.r.setPixelRatio(0.25); out.pr025 = T(); s.r.setPixelRatio(pr);
    const mats = []; s.scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) mats.push(o); }); out.std_meshes = mats.length; out.light_types = L.map(l => l.type).join(',');
    return out; }); console.log('EXP ' + JSON.stringify(v)); }
console.log(JSON.stringify({ w: +W, h: +H, frames: s.length, median_ms: +q(0.5).toFixed(1), p90_ms: +q(0.9).toFixed(1), ...st, errors }));
await browser.close(); srv.close();
