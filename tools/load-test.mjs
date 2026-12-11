// Cold load on a throttled link (run through drun): no cache, CDP network emulation (default 10 Mbit/s down, 40 ms RTT).
// Reports time to the page 'load' event, to the first drawn frames (play-ready), to the first rehearsal line after Space,
// bytes before play-ready, and how many lines fell back to captions in the first N seconds of a bot show.
// node tools/load-test.mjs [siteDir=site] [mbit=10] [rttMs=40] [showSecs=60]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { chromium } from 'playwright';
const ARG = process.argv[2] || 'site'; const REMOTE = /^https?:/.test(ARG) ? ARG.replace(/\/$/, '') : null; const SITE = path.resolve(REMOTE ? 'site' : ARG); const MBIT = +(process.argv[3] || 10); const RTT = +(process.argv[4] || 40); const SHOW = +(process.argv[5] || 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
// like the nginx in deploy/: gzip for text, plain for media
const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(SITE, u === '/' ? 'index.html' : u); if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  const ext = path.extname(f); const gz = ['.html', '.js', '.css', '.json'].includes(ext) && /gzip/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', ...(gz ? { 'content-encoding': 'gzip' } : {}) }); (gz ? fs.createReadStream(f).pipe(zlib.createGzip()) : fs.createReadStream(f)).pipe(res); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BASE = REMOTE || 'http://localhost:' + port;
const rep = { site: REMOTE || SITE, mbit: MBIT, rttMs: RTT, runs: [] };
for (let run = 0; run < 2; run++) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: MBIT * 1e6 / 8, uploadThroughput: 5e6 / 8 });
  const reqs = new Map(); let bytes = 0; const done = [];
  cdp.on('Network.requestWillBeSent', e => reqs.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; done.push([Date.now(), e.encodedDataLength, (reqs.get(e.requestId) || '').split('/').pop()]); });
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000, polling: 50 });
  const tReady = Date.now() - t0; const bytesReady = bytes;
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), frame2: Math.round(window.__boot.frame2) }; });
  await page.waitForFunction(() => performance.getEntriesByType('navigation')[0].loadEventEnd > 0, null, { timeout: 120000, polling: 100 }).catch(() => {});
  const nav2 = await page.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd));
  await page.keyboard.press('Space'); const tSpace = Date.now();
  await page.evaluate(() => { window.__b36.game.bot = true; });
  const first = await page.waitForFunction(() => { const a = window.__b36.game.audio; return a.played.find(f => /^K?RL1\.mp3$/.test(f)) || (a.late.length ? 'late:' + a.late[0] : null); }, null, { timeout: 30000, polling: 20 }).then(h => h.jsonValue()).catch(() => 'none');
  const tFirstLine = Date.now() - tSpace;
  await sleep(SHOW * 1000);
  const st = await page.evaluate(() => { const g = window.__b36.game; return { gt: +g.gt.toFixed(1), step: g.stepId, late: (g.audio.late || []).slice(), played: g.audio.played.length, loadedKB: Math.round((g.audio.loadedBytes || 0) / 1024) }; });
  rep.runs.push({ readyMs: tReady, navLoadEventMs: nav2, domContentLoadedMs: nav.dcl, firstFrameMs: nav.frame2, kBBeforeReady: Math.round(bytesReady / 1024), firstLine: first, spaceToFirstLineMs: tFirstLine, afterShowSecs: SHOW, ...st, kBTotal: Math.round(bytes / 1024), errors });
  console.log(JSON.stringify(rep.runs.at(-1)));
  await ctx.close();
}
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/load-test.json', JSON.stringify(rep, null, 1));
await browser.close(); srv.close();
