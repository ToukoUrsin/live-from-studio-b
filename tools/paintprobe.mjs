// Which DOM nodes repaint every frame during play (SwiftShader). node tools/paintprobe.mjs [qs]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SITE = path.resolve(process.argv[3] || 'site'); const QS = process.argv[2] || '?tier=low&pr=0.7';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:' + port + '/' + QS); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); await new Promise(r => setTimeout(r, 5000));
const cdp = await page.context().newCDPSession(page); await cdp.send('DOM.getDocument', { depth: -1 });
let prof = null; if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
await new Promise(r => setTimeout(r, 3000));
if (process.env.PROFILE) { const { profile } = await cdp.send('Profiler.stop'); const tot = {}; const dt = (profile.endTime - profile.startTime) / 1000 / profile.samples.length; const byId = new Map(profile.nodes.map(n => [n.id, n])); const cnt = {}; for (const s of profile.samples) cnt[s] = (cnt[s] || 0) + 1; for (const [id, c] of Object.entries(cnt)) { const n = byId.get(Number(id)); const f = n.callFrame; const k = (f.functionName || '(anon)') + ' ' + f.url.split('/').pop() + ':' + f.lineNumber + ':' + f.columnNumber; tot[k] = (tot[k] || 0) + c * dt; } prof = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ' ' + v.toFixed(1)); }
const buf = await browser.stopTracing(); const ev = JSON.parse(buf.toString()).traceEvents;
const count = {}; const dur = {}; for (const e of ev) { if (e.ph === 'X' || e.ph === 'B') { count[e.name] = (count[e.name] || 0) + 1; dur[e.name] = (dur[e.name] || 0) + (e.dur || 0) / 1000; } }
const paints = {}; for (const e of ev.filter(e => e.name === 'Paint')) { const d = e.args?.data || {}; const k = d.nodeId; paints[k] = paints[k] || { n: 0, ms: 0, clip: d.clip }; paints[k].n++; paints[k].ms += (e.dur || 0) / 1000; }
const named = [];
for (const [id, p] of Object.entries(paints)) { let desc = id; try { const r = await cdp.send('DOM.describeNode', { backendNodeId: Number(id) }); const n = r.node; desc = n.nodeName + (n.attributes ? ' ' + n.attributes.join(' ').slice(0, 80) : ''); } catch {} named.push({ desc, ...p }); }
named.sort((a, b) => b.n - a.n);
const top = Object.entries(dur).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, count[k], +v.toFixed(1)]);
const fr = count['FireAnimationFrame'] || 1; console.log('PROBE ' + JSON.stringify({ site: SITE, qs: QS, frames: fr, perFrame: Object.fromEntries(top.slice(0, 12).map(([k, n, ms]) => [k, +(ms / fr).toFixed(2)])), layers: count['UpdateLayer'] / fr, paints: named.slice(0, 6).map(p => [p.desc.slice(0, 50), p.n]), prof }));
await browser.close(); process.exit(0);
