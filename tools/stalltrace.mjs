// round 16 stall trace: which thread holds a long software-GL frame. Plays from Space with the bot under a Chrome trace,
// then for every frame over 120 ms sums the busy time of each thread's top-level tasks (and its biggest events) inside it.
// node tools/stalltrace.mjs TAG SITE WxH secs [query]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'stalltr', SITED = 'site', SIZE = '1366x768', SECS = '40', QX = ''] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [w, h] = SIZE.split('x').map(Number);
const page = await browser.newPage({ viewport: { width: w, height: h } }); const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.goto('http://localhost:' + port + '/?show=ep1' + QX); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1500);
await page.evaluate(() => { const S = window.__st = { fr: [], loaf: [] }; let last = performance.now();
  const loop = t => { S.fr.push([t, t - last]); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) S.loaf.push({ s: e.startTime, d: e.duration, rs: e.renderStart, sl: e.styleAndLayoutStart, blk: e.blockingDuration, sc: (e.scripts || []).map(x => [x.invoker, +x.duration.toFixed(0)]).slice(0, 3) }); }).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) { S.loafErr = String(e); } });
await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline', 'gpu', 'viz', 'disabled-by-default-devtools.timeline.frame', 'disabled-by-default-devtools.timeline'] });
const mark = await page.evaluate(() => { console.timeStamp('B36MARK'); return performance.now(); });
await page.keyboard.press('Space'); await page.waitForFunction(() => window.__b36.game?.started, null, { timeout: 20000 }).catch(() => {});
await page.evaluate(() => { window.__b36.game.bot = true; });
await sleep(Number(SECS) * 1000);
const st = await page.evaluate(() => window.__st);
const buf = await browser.stopTracing(); const ev = JSON.parse(buf.toString()); const evs = ev.traceEvents || ev;
const tn = {}; for (const e of evs) if (e.ph === 'M' && e.name === 'thread_name') tn[e.pid + ':' + e.tid] = e.args.name;
const pn = {}; for (const e of evs) if (e.ph === 'M' && e.name === 'process_name') pn[e.pid] = e.args.name;
const mk = evs.find(e => e.name === 'TimeStamp' && e.args?.data?.message === 'B36MARK');
if (!mk) { console.log('no mark'); process.exit(1); }
const toTr = t => mk.ts + (t - mark) * 1000;   // page ms -> trace us
const X = evs.filter(e => e.ph === 'X' && e.dur > 0);
const thName = e => (pn[e.pid] || e.pid) .toString().replace(/ Process/, '') + '/' + (tn[e.pid + ':' + e.tid] || e.tid);
const top = X.filter(e => e.name === 'ThreadControllerImpl::RunTask' || e.name === 'RunTask' || e.name === 'ThreadPool_RunTask');
const sumIn = (list, a, b) => { const o = {}; for (const e of list) { const s = Math.max(a, e.ts), f = Math.min(b, e.ts + e.dur); if (f > s) { const k = thName(e); o[k] = (o[k] || 0) + (f - s) / 1000; } } return o; };
const evIn = (a, b) => { const o = {}; for (const e of X) { if (e.name === 'ThreadControllerImpl::RunTask' || e.name === 'RunTask' || e.name === 'ThreadPool_RunTask') continue; const s = Math.max(a, e.ts), f = Math.min(b, e.ts + e.dur); if (f > s && e.dur > 8000) { const k = thName(e) + ' | ' + e.name; o[k] = Math.max(o[k] || 0, e.dur / 1000); } } return o; };
// the DOM painted just before a stall (raster runs on the GPU thread after the commit): Paint events by node and area
const cdp = await page.context().newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('DOM.getDocument', { depth: -1 }); const nodeNm = {};
const nodeName = async id => { if (nodeNm[id] !== undefined) return nodeNm[id]; let s = String(id); try { const d = await cdp.send('DOM.describeNode', { backendNodeId: +id }); const n = d.node; const at = n.attributes || []; const g = q => { const i = at.indexOf(q); return i >= 0 ? at[i + 1] : ''; }; s = n.nodeName + (g('id') ? '#' + g('id') : '') + (g('class') ? '.' + g('class').split(' ').slice(0, 3).join('.') : ''); } catch {} return (nodeNm[id] = s); };
const PA = X.filter(e => e.name === 'Paint' && e.args?.data);
const paintsIn = async (a, b) => { const o = {}; for (const e of PA) { if (e.ts < a || e.ts > b) continue; const d = e.args.data; const c = d.clip || []; const ar = c.length >= 8 ? Math.abs((c[2] - c[0]) * (c[5] - c[3])) : 0; const k = await nodeName(d.nodeId || d.layerId || 0); const q = o[k] || (o[k] = [0, 0]); q[0]++; q[1] += ar; } return Object.entries(o).sort((x, y) => y[1][1] - x[1][1]).slice(0, 6).map(([k, v]) => k + ' x' + v[0] + ' ' + (v[1] / 1e3).toFixed(0) + 'kpx'); };
const longF = st.fr.filter(f => f[1] > 120 && f[0] > mark + 2000);
const allP = {}; for (const e of PA) { const d = e.args.data; const c = d.clip || []; const ar = c.length >= 8 ? Math.abs((c[2] - c[0]) * (c[5] - c[3])) : 0; const k = await nodeName(d.nodeId || d.layerId || 0); const q = allP[k] || (allP[k] = [0, 0, 0]); q[0]++; q[1] += ar; q[2] += e.dur / 1000; }
const R = { size: SIZE, frames: st.fr.length, long: longF.length, loafErr: st.loafErr, stalls: [] };
const agg = {}, aggN = {};
for (const [t, dt] of longF) { const a = toTr(t - dt), b = toTr(t); const busy = sumIn(top, a, b); const big = evIn(a, b);
  const lf = st.loaf.filter(l => l.s < t && l.s + l.d > t - dt).map(l => ({ d: +l.d.toFixed(0), render: +(l.s + l.d - l.rs).toFixed(0), style: l.sl ? +(l.s + l.d - l.sl).toFixed(0) : 0, blk: +l.blk.toFixed(0), sc: l.sc }));
  for (const [k, v] of Object.entries(busy)) { agg[k] = (agg[k] || 0) + v; }
  const paints = await paintsIn(a - 250000, b);
  R.stalls.push({ t: +(t - mark).toFixed(0), dt: +dt.toFixed(0), busy: Object.fromEntries(Object.entries(busy).filter(([, v]) => v > 15).sort((x, y) => y[1] - x[1]).map(([k, v]) => [k, +v.toFixed(0)])), big: Object.fromEntries(Object.entries(big).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => [k, +v.toFixed(0)])), loaf: lf, paints }); }
// a baseline: the same sums over 30 ordinary frames
const norm = st.fr.filter(f => f[1] < 45 && f[0] > mark + 2000).slice(0, 300); const nAgg = {}; for (const [t, dt] of norm) { for (const [k, v] of Object.entries(sumIn(top, toTr(t - dt), toTr(t)))) nAgg[k] = (nAgg[k] || 0) + v; }
R.stallBusyPerFrame = Object.fromEntries(Object.entries(agg).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => [k, +(v / Math.max(1, longF.length)).toFixed(0)]));
R.normalBusyPerFrame = Object.fromEntries(Object.entries(nAgg).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => [k, +(v / Math.max(1, norm.length)).toFixed(1)]));
R.paintsAll = Object.entries(allP).sort((x, y) => y[1][1] - x[1][1]).slice(0, 25).map(([k, v]) => k + ' x' + v[0] + ' ' + (v[1] / 1e6).toFixed(1) + 'Mpx ' + v[2].toFixed(0) + 'ms');
console.log('PAINTS ' + JSON.stringify(R.paintsAll));
fs.writeFileSync(OUT + '/stalltrace-' + SIZE + '.json', JSON.stringify(R, null, 1));
console.log('LONG ' + R.long + ' of ' + R.frames + ' loafErr=' + R.loafErr);
console.log('STALL busy/frame ' + JSON.stringify(R.stallBusyPerFrame)); console.log('NORMAL busy/frame ' + JSON.stringify(R.normalBusyPerFrame));
for (const s of R.stalls.slice(0, 30)) console.log('S ' + JSON.stringify({ t: s.t, dt: s.dt, gpu: s.busy['GPU/CrGpuMain'], paints: s.paints }));
console.log('ERRS ' + JSON.stringify(errs)); await browser.close(); srv.close(); process.exit(0);
