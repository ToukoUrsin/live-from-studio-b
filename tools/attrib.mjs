// Frame-cost attribution on SwiftShader: hides one group of meshes at a time during bot play and measures the fps.
// node tools/attrib.mjs [qs] [site]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const QS = process.argv[2] || '?tier=low&pr=0.7'; const SITE = path.resolve(process.argv[3] || 'site');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:' + port + '/' + QS); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await new Promise(r => setTimeout(r, 4000));
const res = await page.evaluate(async () => {
  const v = window.__b36.view; const groups = new Map();
  v.scene.traverse(o => { if (!o.isMesh && !o.isSprite) return; const m = [].concat(o.material)[0]; const k = m.type + (m.userData.kind ? ':' + m.userData.kind : '') + (m.transparent ? ':T' : '') + (o.renderOrder ? ':r' + o.renderOrder : ''); if (!groups.has(k)) groups.set(k, { objs: [], tris: 0 }); const g = groups.get(k); g.objs.push(o); const ge = o.geometry; g.tris += ge.index ? ge.index.count / 3 : (ge.attributes.position?.count || 0) / 3; });
  const fps = secs => new Promise(r => { const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r(+(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)); }; requestAnimationFrame(f); });
  const out = { base: await fps(3) };
  for (const [k, g] of groups) { const was = g.objs.map(o => o.visible); g.objs.forEach(o => { o.visible = false; o.onBeforeRender = () => {}; }); const keep = []; for (const o of g.objs) { const d = Object.getOwnPropertyDescriptor(o, 'visible'); keep.push(d); Object.defineProperty(o, 'visible', { get: () => false, set: () => {}, configurable: true }); } await fps(0.4); out[k + ' (' + g.objs.length + ' obj, ' + Math.round(g.tris) + ' tris)'] = await fps(2.5); g.objs.forEach((o, i) => { delete o.visible; o.visible = was[i]; }); }
  out.base2 = await fps(3); return out;
});
console.log('ATTRIB ' + JSON.stringify(res, null, 1));
await browser.close(); process.exit(0);
