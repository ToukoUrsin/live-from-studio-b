// The paper never traps the player (run through drun with playwright): ends a show early, then checks a click off the buttons,
// Esc and OTHER EPISODE all reach the title, and that a session's second show skips the rehearsal. node tools/paper-flow.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rep = { errors: [], steps: [] }; const ok = (what, v, extra) => rep.steps.push({ what, ok: !!v, ...(extra || {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300)));
await page.goto('http://localhost:' + port + '/'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
const S = () => page.evaluate(() => ({ st: window.__b36.state, show: window.__b36.show, reh: window.__b36.game.rehearsal, skip: window.__b36.game.skipReh, first: window.__b36.game.firstShow, live: window.__b36.game.live, step: window.__b36.game.stepId, ends: document.getElementById('tEndN')?.textContent }));
async function endShow() { await page.evaluate(() => window.__b36.game.signOffEarly()); await page.waitForFunction(() => window.__b36.state === 'paper', null, { timeout: 90000 }); await sleep(2500); }   // the paper ignores input for its first 2 s
await page.keyboard.press('Space'); await sleep(1500); let s = await S(); ok('first show plays the rehearsal', s.st === 'play' && s.reh && !s.skip && s.first, s);
await endShow(); await page.screenshot({ path: OUT + '/paper-flow-1.png' });
// round 18: an episode's first show is never A Rough Night (it prints a good-show or story headline)
const endTxt = await page.evaluate(() => document.querySelector('#paper .ending')?.textContent || ''); ok('a first show is never a rough night', !/ROUGH NIGHT/i.test(endTxt) && /GOOD SHOW/i.test(endTxt), { endTxt });
await page.mouse.click(60, 60); await sleep(800); s = await S(); ok('click off the buttons goes to the title', s.st === 'title', s);
ok('a first show unlocks no rough ending', /^0\/9$/.test(s.ends || ''), { ends: s.ends });
await page.keyboard.press('Space'); await sleep(2500); s = await S(); ok('second show skips the rehearsal', s.st === 'play' && s.skip && !s.first, s);
await endShow(); { const t2 = await page.evaluate(() => document.querySelector('#paper .ending')?.textContent || ''); ok('a later flop names the rough ending', /ROUGH NIGHT/i.test(t2), { endTxt: t2 }); }
await page.keyboard.press('Escape'); await sleep(800); s = await S(); ok('Esc on the paper goes to the title', s.st === 'title', s);
await page.keyboard.press('Space'); await sleep(1500); await endShow();
const before = (await S()).show; await page.click('#pOther'); await sleep(1500); s = await S(); ok('OTHER EPISODE on the paper switches the show', s.st === 'title' && s.show !== before, { before, ...s });
await page.screenshot({ path: OUT + '/paper-flow-2.png' });
rep.pass = rep.steps.every(x => x.ok) && !rep.errors.length;
fs.writeFileSync(OUT + '/paper-flow.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify(rep));
await browser.close(); srv.close(); process.exit(rep.pass ? 0 : 1);
