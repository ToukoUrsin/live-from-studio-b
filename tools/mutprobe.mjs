// round 16: what the page's DOM changes per second in play (style and class writes by element), the repaint sources on soft GL.
// node tools/mutprobe.mjs TAG SITE WxH secs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'mut', SITED = 'site', SIZE = '1366x768', SECS = '40'] = process.argv.slice(2); const SITE = path.resolve(SITED);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [w, h] = SIZE.split('x').map(Number);
const page = await browser.newPage({ viewport: { width: w, height: h } });
await page.goto('http://localhost:' + port + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200);
await page.keyboard.press('Space'); await page.waitForFunction(() => window.__b36.game?.started, null, { timeout: 20000 }).catch(() => {});
await page.evaluate(() => { window.__b36.game.bot = true;
  const C = window.__mc = {}; const nm = e => { let s = e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''); const c = (e.getAttribute('class') || '').split(' ')[0]; if (!e.id && c) s += '.' + c; const p = e.closest('[id]'); return (p && p !== e ? '#' + p.id + ' ' : '') + s; };
  let prevStyle = new Map();
  new MutationObserver(ms => { for (const m of ms) { const e = m.target; if (e.nodeType !== 1) { const k = 'text ' + nm(e.parentElement); C[k] = (C[k] || 0) + 1; continue; }
    let k; if (m.type === 'attributes' && m.attributeName === 'style') { const o = m.oldValue || '', n = e.getAttribute('style') || ''; const props = new Set(); const pa = s => Object.fromEntries(s.split(';').map(x => x.split(':').map(y => y.trim())).filter(x => x[0])); const A = pa(o), B = pa(n); for (const q of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[q] !== B[q]) props.add(q); k = 'style ' + nm(e) + ' ' + [...props].sort().join(','); }
    else if (m.type === 'attributes') k = m.attributeName + ' ' + nm(e); else k = m.type + ' ' + nm(e);
    C[k] = (C[k] || 0) + 1; } }).observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, childList: true, characterData: true }); });
await sleep(Number(SECS) * 1000);
const C = await page.evaluate(() => window.__mc);
const top = Object.entries(C).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => k + '  ' + (v / Number(SECS)).toFixed(1) + '/s');
console.log(top.join('\n')); await browser.close(); srv.close(); process.exit(0);
