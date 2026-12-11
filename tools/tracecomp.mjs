// where a 1920x1080 software-GL frame goes outside the 3D draw: composited layers (with reasons and sizes) and a trace
// aggregated by thread and event, with the GL draw on and off. node tools/tracecomp.mjs TAG [W H] [extra css]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'tc', WW = '1920', HH = '1080', CSS = ''] = process.argv.slice(2); const SITE = path.resolve(process.env.SITE || 'site'); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const rep = { errors: [] };
const W = +WW, H = +HH;
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300)));
await page.goto('http://localhost:' + port + '/?show=ep1' + (process.env.Q || '')); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(1500);
await page.keyboard.press('Space'); await page.evaluate(css => { window.__b36.game.bot = true; const s = document.createElement('style'); s.id = 'vv'; s.textContent = css; document.head.append(s); }, CSS); await sleep(7000);
// layers
const cdp = await page.context().newCDPSession(page); let layers = null;
cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers; }); await cdp.send('DOM.enable'); await cdp.send('LayerTree.enable'); await sleep(1500);
const L = [];
for (const l of layers || []) { if (!l.drawsContent) continue; let reasons = []; try { reasons = (await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId })).compositingReasonIds || []; } catch {}
  let node = ''; if (l.backendNodeId) { try { const d = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId }); const n = d.node; const at = n.attributes || []; const g = k => { const i = at.indexOf(k); return i >= 0 ? at[i + 1] : ''; }; node = n.nodeName + (g('id') ? '#' + g('id') : '') + (g('class') ? '.' + g('class').split(' ').join('.') : ''); } catch {} }
  L.push({ node, w: Math.round(l.width), h: Math.round(l.height), mpx: +(l.width * l.height / 1e6).toFixed(2), x: Math.round(l.offsetX), y: Math.round(l.offsetY), paints: l.paintCount, reasons: reasons.slice(0, 4) }); }
L.sort((a, b) => b.mpx - a.mpx); rep.layers = L; rep.layerMpx = +L.reduce((s, l) => s + l.mpx, 0).toFixed(2);
await cdp.send('LayerTree.disable');
const fps = secs => page.evaluate(secs => new Promise(r => { const v = window.__b36.view, d0 = v.draws; const ts = []; const f = t => { ts.push(t); if (t - ts[0] < secs * 1000) requestAnimationFrame(f); else r({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1), draws: +((v.draws - d0) / secs).toFixed(1), perf: window.__perf }); }; requestAnimationFrame(f); }), secs);
async function trace(label, js) {
  if (js) await page.evaluate(js); await sleep(600);
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'viz', 'cc', 'gpu', 'benchmark', 'toplevel', 'blink', 'disabled-by-default-devtools.timeline.frame', 'disabled-by-default-devtools.timeline.invalidationTracking'] });
  const t0 = Date.now(); const f = await fps(3); const buf = await browser.stopTracing(); const secs = (Date.now() - t0) / 1000;
  const ev = JSON.parse(buf.toString()); const evs = ev.traceEvents || ev; const tn = {}; for (const e of evs) if (e.ph === 'M' && e.name === 'thread_name') tn[e.pid + ':' + e.tid] = e.args.name;
  const agg = {}; const thr = {};
  for (const e of evs) { if (e.ph !== 'X' || !e.dur) continue; const th = tn[e.pid + ':' + e.tid] || '?'; const k = th + ' | ' + e.name; agg[k] = (agg[k] || 0) + e.dur / 1000; }
  // self time per thread from toplevel tasks
  for (const e of evs) { if (e.ph !== 'X' || !e.dur) continue; if (e.name !== 'ThreadControllerImpl::RunTask' && e.name !== 'RunTask') continue; const th = tn[e.pid + ':' + e.tid] || '?'; thr[th] = (thr[th] || 0) + e.dur / 1000; }
  // what repaints: Paint events per node (count, area), invalidations per node and reason
  const pn = {}, inv = {};
  for (const e of evs) { const d = e.args && e.args.data; if (!d) continue;
    if (e.name === 'Paint' && e.ph === 'X') { const k = d.nodeId || d.layerId || '?'; const c = d.clip || []; const ar = c.length >= 8 ? Math.abs((c[2] - c[0]) * (c[5] - c[3])) : 0; const o = pn[k] || (pn[k] = { n: 0, px: 0, ms: 0 }); o.n++; o.px += ar; o.ms += (e.dur || 0) / 1000; }
    if (e.name === 'PaintInvalidationTracking' || e.name === 'StyleRecalcInvalidationTracking' || e.name === 'LayoutInvalidationTracking') { const k = e.name.replace('InvalidationTracking', '') + ' ' + (d.nodeName || '?') + ' ' + (d.reason || ''); inv[k] = (inv[k] || 0) + 1; } }
  const paints = []; for (const [k, o] of Object.entries(pn)) { let node = k; try { const dd = await cdp.send('DOM.describeNode', { backendNodeId: +k }); const n = dd.node; const at = n.attributes || []; const g = q => { const i = at.indexOf(q); return i >= 0 ? at[i + 1] : ''; }; node = n.nodeName + (g('id') ? '#' + g('id') : '') + (g('class') ? '.' + g('class').split(' ').join('.') : ''); } catch {} paints.push([node, +(o.n / secs).toFixed(1), Math.round(o.px / secs / 1000) + 'kpx/s', +(o.ms / secs).toFixed(1)]); }
  paints.sort((a, b) => b[1] - a[1]); const invs = Object.entries(inv).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, +(v / secs).toFixed(1)]);
  console.log('paints ' + label + ' ' + JSON.stringify(paints.slice(0, 14))); console.log('inv ' + label + ' ' + JSON.stringify(invs.slice(0, 14)));
  const top = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => [k, +(v / secs).toFixed(1)]);
  const busy = Object.entries(thr).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / secs).toFixed(1)]);
  rep[label] = { ...f, paints, invs, msPerSec: { busy, top } }; console.log('step ' + label + ' ' + JSON.stringify(f) + ' busy ' + JSON.stringify(busy.slice(0, 6)));
}
await trace('draw', '');
await trace('noDraw', 'window.__b36.view.draw = function () { this.draws++; }');
rep.info = await page.evaluate(() => { const c = window.__b36.view.renderer.domElement; const r = c.getBoundingClientRect(); return { gl: c.width + 'x' + c.height, css: Math.round(r.width) + 'x' + Math.round(r.height), dpr: devicePixelRatio, perf: window.__perf, ctxAlpha: c.getContext('webgl2')?.getContextAttributes?.() }; });
fs.writeFileSync(OUT + '/report.json', JSON.stringify(rep, null, 1)); console.log('LAYERS ' + rep.layerMpx + ' ' + JSON.stringify(L.slice(0, 14).map(l => l.node + ' ' + l.w + 'x' + l.h))); console.log('ERRS ' + JSON.stringify(rep.errors));
await browser.close(); process.exit(0);
