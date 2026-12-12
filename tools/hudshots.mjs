// round 16 HUD shots (u10: six text channels at once): between balls, a live cue with a line, the rehearsal's red demo.
// Counts the text channels on screen in each. node tools/hudshots.mjs TAG SITE sizes
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [TAG = 'hudshots', SITED = 'site', PARTS = '1366x768,1920x1080,1280x720,390x844'] = process.argv.slice(2); const SITE = path.resolve(SITED); const OUT = path.resolve('test-out/' + TAG); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = { errors: [], console: [], shots: {} }; const parts = PARTS.split(',');
const CH = { event: '#event .ev-t', eventSub: '#event .ev-s', lineWho: '#line .who', lineText: '#line .text', bandCue: '#cue', goal: '#stat .mode', hint: '#stat .mhint', chips: '#stat .flag.on', plg: '#stat .plg', banner: '#banner', dare: '#bdare', twist: '#btwist', apline: '#apline', apcue: '#apcue', callout: '#callout', delta: '#delta', sign: '#cast .sign', castcap: '#castcap', launch: '#launch', skip: '#rehskip' };
async function channels(page) {
  return page.evaluate(CH => {
    const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
      let op = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; op *= +cs.opacity; } return op > 0.15 && (e.textContent || '').trim().replace(/\u00a0/g, '').length > 0; };
    const out = {}; const rects = {};
    for (const [k, s] of Object.entries(CH)) { const els = [...document.querySelectorAll(s)].filter(vis); if (els.length) { out[k] = els.map(e => (e.textContent || '').trim().slice(0, 50)).join(' | '); const b = els[0].getBoundingClientRect(); rects[k] = [b.left, b.top, b.right, b.bottom].map(Math.round); } }
    // the window's edges: anything with text running off it
    const off = Object.entries(rects).filter(([, r]) => r[0] < -1 || r[2] > innerWidth + 1).map(([k, r]) => k + ':' + r.join(','));
    // the band's right column: the stat's lines against the score and delta
    const ov = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
    const sc = document.querySelector('#bg .score'); const st = [...document.querySelectorAll('#stat > span')].filter(vis);
    const dl = document.querySelector('#delta'); const bandOv = st.filter(e => ov(e.getBoundingClientRect(), sc && [...sc.children].filter(vis).map(c => c.getBoundingClientRect()).find(b => ov(e.getBoundingClientRect(), b)))).map(e => e.textContent.slice(0, 30));
    return { n: Object.keys(out).length, out, off, bandOv, cls: document.documentElement.className };
  }, CH);
}
for (const [w, h] of parts.map(s => s.split('x').map(Number))) {
  const mob = w < 600 ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {};
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...mob });
  page.on('pageerror', e => R.errors.push(w + 'x' + h + ' ' + String(e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') R.console.push(w + 'x' + h + ' ' + m.text()); });
  await page.goto('http://localhost:' + port + '/?show=ep1'); await page.waitForFunction(() => window.__ready, null, { timeout: 40000 }); await sleep(1200);
  if (mob.hasTouch) await page.touchscreen.tap(w / 2, h * 0.8); else await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__b36.game?.started, null, { timeout: 20000 }).catch(() => {});
  await sleep(1800); const tag = w + 'x' + h;
  await page.screenshot({ path: OUT + '/wait-' + tag + '.png' }); R.shots['wait-' + tag] = await channels(page);
  await page.evaluate(() => { window.__b36.game.bot = true; });
  // the rehearsal's red demo (the wrong one)
  const dm = await page.waitForFunction(() => window.__b36.v.board?.call?.demo && document.documentElement.classList.contains('ballup'), null, { timeout: 60000 }).then(() => true).catch(() => false);
  if (dm) { await sleep(1500); await page.screenshot({ path: OUT + '/demo-' + tag + '.png' }); R.shots['demo-' + tag] = await channels(page); }
  // a live cue with a line on the air, after the rehearsal
  await page.evaluate(() => { window.__b36.game.skipReh = true; });
  const ok = await page.waitForFunction(() => { const b = window.__b36.v.board; return b?.call && !b.call.demo && !b.call.rehearsal && b.line && b.line.age > 0.8 && document.documentElement.classList.contains('ballup'); }, null, { timeout: 90000 }).then(() => true).catch(() => false);
  if (ok) { await page.screenshot({ path: OUT + '/play-' + tag + '.png' }); R.shots['play-' + tag] = await channels(page); }
  console.log('step ' + tag + ' demo=' + dm + ' play=' + ok); await page.close();
}
console.log('RESULT ' + JSON.stringify(R.shots, null, 1));
console.log('ERRS', JSON.stringify(R.errors), 'CONSOLE', JSON.stringify(R.console)); await browser.close(); srv.close(); process.exit(0);
