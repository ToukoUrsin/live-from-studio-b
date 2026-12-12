// label overlap check (u8): no plaque plate may touch another plate or another target's disc, at any window size, in play
// and on the title. node tools/label-overlap.mjs [TAG] [SITE] [sizes]. Exits 1 on any overlap.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'overlap', SITED = 'site', PARTS = '1280x720,1366x768,1440x900,1536x864,1920x1080,2560x1440,1024x768,1180x820,844x390,390x844'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = { errors: [], console: [] }; const parts = PARTS.split(',');
async function open(w, h, q = '?show=ep1', opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...opts });
  page.on('pageerror', e => R.errors.push(w + 'x' + h + ' ' + String(e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(w + 'x' + h + ' ' + m.text()); });
  await page.goto('http://localhost:' + port + '/' + q); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200); return page;
}
const gaps = () => { const v = window.__b36.view, H = innerHeight; const o = {}; for (const y of [0.16, 0.1, 0.05, 0]) { const p = v.screenOf(0, y, 0); o['y' + y] = Math.round(H - p.y); } const T = v.table; const fl = (T.flippers || []); let lo = -1e9; for (const f of fl) { const p = v.screenOf(f.x ?? f.px ?? 0, f.y ?? f.py ?? 0.15, 0); lo = Math.max(lo, p.y); } o.flipPivot = fl.length ? Math.round(H - lo) : null; o.z = +v.view.z.toFixed(3); return o; };
async function play(page) { await page.keyboard.press('Space'); await page.evaluate(() => { window.__b36.game.bot = true; }); }
const measure = page => page.evaluate(() => {
  const vis = e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && !e.classList.contains('hid'); };
  const R = e => { const b = e.getBoundingClientRect(); return { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }; };
  const box = document.getElementById('plq'); if (!box || getComputedStyle(box).display === 'none') return { n: 0, bad: [] };
  const pp = [...box.querySelectorAll('.pp')], pl = [...box.querySelectorAll('span.pl')], ic = [...box.querySelectorAll('canvas.ic')];
  const plates = pp.map((e, i) => ({ e, r: R(e), name: pl[i]?.textContent || '?', on: vis(e) })).filter(q => q.on && q.r.x1 - q.r.x0 > 2);
  const discs = ic.filter(vis).map(e => ({ r: R(e) }));
  const hit = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
  const inside = (a, b) => a.x0 >= b.x0 - 1.5 && a.x1 <= b.x1 + 1.5 && a.y0 >= b.y0 - 1.5 && a.y1 <= b.y1 + 1.5;
  const bad = [];
  for (let i = 0; i < plates.length; i++) for (let j = i + 1; j < plates.length; j++) if (hit(plates[i].r, plates[j].r)) bad.push(plates[i].name + ' x ' + plates[j].name);
  // a name's text must stay inside its own plate
  pl.forEach((e, i) => { if (!vis(e) || !pp[i] || !vis(pp[i])) return; if (!inside(R(e), R(pp[i]))) bad.push(e.textContent + ' spills its plate'); });
  for (const p of plates) for (const d of discs) if (!inside(d.r, p.r) && hit(p.r, d.r)) bad.push(p.name + ' x disc');
  const fs = pl.filter(vis).map(e => parseFloat(getComputedStyle(e).fontSize));
  return { n: plates.length, dropped: window.__b36.view.plqOv, minFs: Math.min(...fs), bad };
});
let total = 0; R.ov = {};
for (const ep of ['ep1', 'ep2', 'ep3']) for (const sz of parts) { const [w, h] = sz.split('x').map(Number);
  const page = await open(w, h, '?show=' + ep); const o = {}; o.title = await measure(page);
  await play(page); await page.evaluate(() => { const g = window.__b36.game; g.skipReh = true; g.bot = true; }); await sleep(3500); o.play = await measure(page);
  await sleep(2500); o.play2 = await measure(page);
  // every name called in turn: the called one keeps its plate and its name, and touches no other plate or disc
  o.called = await page.evaluate(async () => { const v = window.__b36.view; window.__plqDebug = 1; const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const bad = [];
    for (const L of v.plq) { window.__plqCue = L.id; await raf(); await raf(); const q = window.__plqDbg?.q.find(q => q.id === L.id); if (!q) { bad.push(L.id + ' no data'); continue; } if (q.bare) bad.push(L.label + ' called but bare'); if (q.why.length) bad.push(L.label + ' called x ' + q.why.join('+'));
      // and as drawn: its name inside its plate, its plate clear of every other shown plate and disc
      const R = e => e.getBoundingClientRect(), a = R(L.pp), t = R(L.el), shown = e => !e.classList.contains('hid') && getComputedStyle(e).display !== 'none';
      if (t.left < a.left - 1.5 || t.right > a.right + 1.5 || t.top < a.top - 1.5 || t.bottom > a.bottom + 1.5) bad.push(L.label + ' called spills its plate');
      for (const o of v.plq) if (o !== L && shown(o.pp)) { const b = R(o.pp); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(L.label + ' called x plate ' + o.label); }
      for (const I of v.plqIc) if (I.id !== L.id && shown(I.el)) { const b = R(I.el); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(L.label + ' called x disc ' + I.id); } }
    window.__plqCue = undefined; window.__plqDebug = 0; return { n: v.plq.length, bad }; });
  if (ep === 'ep2' && (w === 390 || w === 1280)) { await page.evaluate(() => { window.__plqDebug = 1; window.__plqCue = window.__b36.view.plq.find(L => /^MOTOR/.test(L.label))?.id; }); await sleep(300); await page.screenshot({ path: OUT + '/called-motor-ep2-' + w + '.png' });
    if (process.env.CALLDBG) console.log('step calldbg ' + w + ' ' + JSON.stringify(await page.evaluate(() => { const v = window.__b36.view; const box = document.getElementById('plq'); const pp = [...box.querySelectorAll('.pp')], pl = [...box.querySelectorAll('span.pl')];
      const Lm = v.plq.find(L => L.id === 'm' + 'x') || v.plq.find(L => L.id === window.__plqCue); return { tr: Lm && Lm.pp.style.transform, pk: Lm && Lm.pk, w: Lm && Lm.pp.style.width, cue: window.__plqCue, dbg: window.__plqDbg?.q.filter(q => /motor|cow|brake|gear/i.test(q.id)), dom: pl.map((e, i) => ({ t: e.textContent, cls: e.className, pp: pp[i] && pp[i].className, r: pp[i] && [...Object.values(pp[i].getBoundingClientRect().toJSON())].slice(0, 4).map(Math.round) })).filter(o => /MOTOR|COW|BRAKE|GEAR/.test(o.t)) }; }))); await page.evaluate(() => { window.__plqCue = undefined; window.__plqDebug = 0; }); }
  for (const k of ['title', 'play', 'play2', 'called']) total += o[k].bad.length;
  if (o.play.bad.length || o.title.bad.length) await page.screenshot({ path: OUT + '/overlap-' + ep + '-' + w + '.png' });
  if (ep === 'ep2' && w === 1280) await page.screenshot({ path: OUT + '/labels-ep2-1280.png', clip: { x: 300, y: 250, width: 680, height: 330 } });
  R.ov[ep + '-' + sz] = o; console.log('step overlap ' + ep + ' ' + sz + ' ' + JSON.stringify(o)); await page.close();
}
console.log('OVERLAPS ' + total + ' ERRS ' + JSON.stringify(R.errors) + ' CONSOLE ' + JSON.stringify(R.console));
fs.writeFileSync(OUT + '/overlap.json', JSON.stringify(R, null, 1));
await browser.close(); srv.close(); process.exit(total ? 1 : 0);
