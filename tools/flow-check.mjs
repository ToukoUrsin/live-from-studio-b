// Title, resume and shot-guide flow (run through drun with playwright): node tools/flow-check.mjs
// 1) EVERY LINE on the title, then Space (or the GO button; a stray click on the title does nothing) starts an every-line show; 2) a drain after the last cue is saved,
// so reload + RESUME keeps the ball count and listeners; 3) a ball cradled on a held flipper during a cue shows the shot guide (screenshot).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const SITE = path.resolve('site'); const OUT = path.resolve('test-out/flow'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rep = { errors: [], checks: {} }; const ok = (k, v, info) => { rep.checks[k] = { pass: !!v, ...(info || {}) }; };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const open = async () => { const page = await ctx.newPage(); page.on('pageerror', e => rep.errors.push(String(e).slice(0, 300))); await page.goto('http://localhost:' + port + '/'); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800); return page; };
const G = p => p.evaluate(() => { const g = window.__b36.game; return { state: window.__b36.state, every: g.everyLine, cues: g.showCues(), live: g.live, ball: g.ball, lis: g.listeners, drains: g.drains, gt: +g.gt.toFixed(1) }; });
const waitFor = async (p, fn, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn)) return true; await sleep(200); } return false; };
try {
  // 1) the cut toggle: click it (focus stays on the button), then Space
  let page = await open();
  await page.evaluate(() => localStorage.clear());
  await page.click('#tCut'); const label = await page.textContent('#tCut');
  await page.keyboard.press('Space'); await sleep(1500);
  let s = await G(page); ok('everyLineBySpace', s.every && /EVERY/.test(label), { label, ...s });
  // the stored choice after the show started (Space must not toggle it back)
  ok('cutRemembered', await page.evaluate(() => localStorage.getItem('bumper36.cut')) === 'every');
  // 2) straight to air, answer the first cue, then drain: the save must follow the drain
  await page.keyboard.press('KeyS'); await waitFor(page, () => window.__b36.game.live, 30000);
  await waitFor(page, () => { const g = window.__b36.game; return g.active && !g.active.done && g.active.objId; }, 60000);
  await page.evaluate(() => { const g = window.__b36.game; g.onObject(g.active.objId, 'direct'); });
  await waitFor(page, () => !!localStorage.getItem('bumper36.resume'), 15000);
  const before = await G(page);
  // drain the ball: drop it straight down the middle with the post down
  await waitFor(page, () => window.__b36.game.sim.balls.length === 1 && !window.__b36.game.sim.ballOnPlunger(), 20000);
  await page.evaluate(() => { const g = window.__b36.game; g.saveUntil = 0; g.postT = 0; const b = g.sim.balls[0]; b.x = 0; b.y = 0.03; b.vx = 0; b.vy = -1.5; });
  await waitFor(page, () => window.__b36.game.ball >= 2 || window.__b36.game.drains > 0, 10000); await sleep(800);
  const after = await G(page); const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bumper36.resume') || 'null'));
  ok('savedOnDrain', saved && saved.ball === after.ball && saved.drains === after.drains, { before, after, saved: saved && { ball: saved.ball, drains: saved.drains, listeners: saved.listeners } });
  await page.reload(); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await sleep(800);
  await page.keyboard.press('KeyR'); await sleep(1500);
  const res = await G(page); ok('resumeKeepsBall', res.ball === after.ball && res.lis === saved?.listeners && res.every === true, { res });
  // 3) the shot guide: wait for a cue, hold the left flipper and set a ball down in its cradle
  await waitFor(page, () => { const g = window.__b36.game; return g.live && g.active && !g.active.done && g.active.objId; }, 90000);
  await waitFor(page, () => window.__b36.game.sim.balls.length === 1 && !window.__b36.game.sim.ballOnPlunger(), 20000);
  const gd = await page.evaluate(async () => {
    // round 20: a resumed first show keeps its slower table, whose aim table can reach the cue from one flipper only: cradle on a side the cue has a guide ring for
    const g = window.__b36.game; const id = g.active && g.active.objId; const rows = (g.aimT && g.aimT[id]) || []; const side = rows.some(o => o[0] === 0 && o.length >= 4) ? 0 : 1; window.__gdSide = side;
    g.flipper(side, true); const f = g.sim.flippers[side]; const b = g.sim.balls[0]; const sx = side === 0 ? 1 : -1;
    b.x = f.px + sx * 0.03; b.y = f.py + 0.04; b.vx = 0; b.vy = 0;
    await new Promise(r => setTimeout(r, 1500));
    return { guide: g.guide, side, ball: [b.x, b.y], pivot: [f.px, f.py], cue: id, first: g.firstShow };
  });
  await page.screenshot({ path: OUT + '/guide.png' });
  ok('guideShows', gd.guide && gd.guide.on > 0, gd);
  await page.evaluate(() => window.__b36.game.flipper(window.__gdSide, false)); await sleep(250); await page.screenshot({ path: OUT + '/guide-release.png' });
  // 1b) a click on the title off the buttons does nothing (clicks are flippers); the GO button starts the show with EVERY LINE on
  page = await open(); await page.evaluate(() => localStorage.removeItem('bumper36.resume'));
  const lab2 = await page.textContent('#tCut'); await page.mouse.click(640, 200); await sleep(800); const stray = await G(page);
  ok('strayClickStays', stray.state === 'title', stray);
  await page.click('#go'); await sleep(1500); s = await G(page);
  ok('everyLineByGo', s.every && /EVERY/.test(lab2) && s.state === 'play', { lab2, ...s });
  // 4) the backglass view: board fields populate during the rehearsal (plunge the rehearsal ball as a player would: it waits in the lane for the player)
  await waitFor(page, () => window.__b36.game.sim.ballOnPlunger(), 15000);
  await page.evaluate(() => { window.__fcPlunge = setInterval(() => { const g = window.__b36.game; if (window.__b36.state === 'play' && g.sim.ballOnPlunger() && !g.plungerHeld) g.release(0.66); }, 1000); });
  await waitFor(page, () => { const b = window.__b36.v.board; return b && b.line && b.call; }, 30000);
  const bd = await page.evaluate(() => { const b = window.__b36.v.board; return b && { keys: Object.keys(b), line: b.line && { who: b.line.who, words: b.line.words.length, said: b.line.said }, call: b.call && { prop: b.call.prop, label: b.call.label, rehearsal: b.call.rehearsal, demo: b.call.demo }, rehearsal: b.rehearsal, onAir: b.onAir }; });
  ok('boardFields', bd && bd.line && bd.call && bd.call.prop === 'cowbell' && bd.rehearsal, bd);
  // 4b) the foley view (FOOTSTEPS rollovers, WIND MACHINE spinner): positions from the table, the spinner turns once a ball goes round the orbit
  const spun = await waitFor(page, () => { const f = window.__b36.v.foley; return f && f.spinner.speed > 0; }, 30000);
  const fo = await page.evaluate(() => { const f = window.__b36.v.foley; return f && { steps: f.steps, rollovers: f.rollovers, spinner: f.spinner, lamps: [...window.__b36.game.lamps.keys()].filter(k => /^(step|roll|spin)/.test(k)) }; });
  ok('foleyFields', !!spun && fo && fo.rollovers.length === 2 && Math.abs(fo.rollovers[0].x) > 0.17 && fo.spinner.w > 0.04 && fo.steps.goal > 0, fo);
  // 5) nobody shoots the rehearsal cowbell: the show goes on air anyway and the first on-air call is the cowbell
  await page.evaluate(() => { window.__b36.game.bot = false; });
  const aired = await waitFor(page, () => window.__b36.game.live, 60000);
  await waitFor(page, () => { const g = window.__b36.game; return g.active && !g.active.done; }, 60000);
  const first = await page.evaluate(() => { const g = window.__b36.game; return { air: +(g.airT0 >= 0 ? g.airT0 : -1).toFixed(1), armed: g.active && g.active.armed, id: g.active && g.active.st.id }; });
  ok('cowbellStaysLit', aired && JSON.stringify(first.armed || '').includes('cowbell'), first);
  // 5b) round 12: a first show has no dare (it is set in the later show, step 8)
  const d1 = await waitFor(page, () => { const r = window.__b36.v.replay; return r && r.dare; }, 8000);
  ok('firstShowNoDare', !d1, { dare: d1 });
  // 5c) round 12: a lit red comes true only on purpose: a stray hit rattles it (its arrow blinks, the card says rung), one aimed shot puts it on the air
  await waitFor(page, () => { const g = window.__b36.game; return g.live && g.active && !g.active.done && g.active.armed.length && !g.active.st.demo && !g.active.st.pre; }, 90000);
  const red = await page.evaluate(async () => {
    const g = window.__b36.game; const c = g.active; const p = c.armed[0]; const o = g.objOfProp(p); const out = { prop: p, id: o.id };
    g.shotClean = false; g.onObject(o.id); out.afterStray = { done: c.done, rattles: g.rattles, rung: g.rung.has(p) };
    out.banner = g.lastBn && g.lastBn.text;
    await new Promise(r => setTimeout(r, 400)); out.card = (window.__b36.v.cue?.armed || []).find(a => a.id === o.id); out.red = window.__b36.v.board?.call?.red;
    return out;
  });
  await page.screenshot({ path: OUT + '/red-rung.png' });
  const red2 = await page.evaluate(() => { const g = window.__b36.game; const c = g.active; g.shotClean = true; g.onObject(red_id()); return { done: c.done }; function red_id() { return g.objOfProp(g.active.armed[0]).id; } });
  ok('redOnAimedShot', red.afterStray.done === false && red.afterStray.rattles > 0 && red.afterStray.rung && red.card && red.card.rung === true && red2.done === true, { ...red, aimed: red2 });
  // 6) the paper: input is ignored for 2 s, Space never starts AGAIN, Enter does after the lock
  await page.evaluate(() => clearInterval(window.__fcPlunge));
  await page.evaluate(() => window.__b36.game.signOffEarly());
  await waitFor(page, () => window.__b36.state === 'paper', 120000);
  await page.keyboard.press('Enter'); await page.mouse.click(640, 360); await sleep(300); const locked = await G(page);
  await sleep(2000); await page.screenshot({ path: OUT + '/paper.png' }); const paperTxt = await page.evaluate(() => document.getElementById('paperCard')?.innerText || '');
  ok('firstPaperNoDare', !/director's dare/i.test(paperTxt), { dare: (paperTxt.match(/director's dare.*/i) || [''])[0] });
  await page.keyboard.press('Space'); await sleep(400); const sp = await G(page);
  await page.keyboard.press('Enter'); await sleep(1200); const ag = await G(page);
  ok('paperLock', locked.state === 'paper' && sp.state === 'paper' && ag.state === 'play', { locked: locked.state, space: sp.state, enter: ag.state });
  // 7) round 12: AGAIN goes straight to the air (no rehearsal, no REHEARSAL goal line while the first ball waits in the plunger lane)
  await sleep(1500);
  const again = await page.evaluate(() => { const g = window.__b36.game; const v = window.__b36.v; return { live: g.live, rehearsal: g.rehearsal, skipReh: g.skipReh, goal: g.nextGoal(), boardReh: v.board && v.board.rehearsal, onAir: v.board && v.board.onAir }; });
  await page.screenshot({ path: OUT + '/again.png' });
  ok('againOnAir', again.live && !again.rehearsal && !/REHEARSAL/i.test(again.goal || '') && !again.boardReh, again);
  // 8) round 11: in a later show the director's dare is set a few seconds after the show goes on the air (view().replay.dare), and the paper prints it
  const dared = await waitFor(page, () => { const r = window.__b36.v.replay; return r && r.dare; }, 30000);
  const dr = await page.evaluate(() => ({ dare: window.__b36.v.replay && window.__b36.v.replay.dare, n: localStorage.getItem('bumper36.dare.' + window.__b36.game.ep.id) }));
  ok('dareSet', !!dared && dr.dare && dr.dare.short && dr.dare.goal > 0 && dr.n, dr);
  await page.evaluate(() => window.__b36.game.signOffEarly());
  await waitFor(page, () => window.__b36.state === 'paper', 120000); await sleep(2500);
  const paper2 = await page.evaluate(() => document.getElementById('paperCard')?.innerText || '');
  ok('paperDareLine', /director's dare (MADE|missed)/i.test(paper2), { dare: (paper2.match(/director's dare.*/i) || [''])[0], twist: (paper2.match(/twist .*/i) || [''])[0] });
} catch (e) { rep.errors.push('flow: ' + String(e).slice(0, 400)); }
fs.writeFileSync(OUT + '/flow.json', JSON.stringify(rep, null, 1));
console.log(JSON.stringify(rep));
await browser.close(); srv.close();
process.exit(rep.errors.length || Object.values(rep.checks).some(c => !c.pass) ? 1 : 0);
