// Every number in the README, measured in one go and written to numbers.json (run through drun: it builds, runs the physics,
// the bot shows and a throttled browser load). node tools/make-numbers.mjs   (needs playwright: see README "Checks")
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const run = (cmd, args) => new Promise((res, rej) => { const t0 = Date.now(); const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d)); p.on('close', c => (c === 0 ? res({ out, secs: (Date.now() - t0) / 1000 }) : rej(new Error(cmd + ' ' + args.join(' ') + ' exit ' + c + '\n' + out.slice(-2000))))); });
const pool = async (jobs, n) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
await run('npm', ['run', 'build']);
await pool([
  () => run('node', ['tools/sim-test.mjs', '10000']),
  () => run('node', ['tools/stuck-scan.mjs']),
  () => run('node', ['tools/stuck-scan.mjs', '{"post":1}']),
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '2']),
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '1']),
  () => run('node', ['tools/show-sim.mjs', '8', 'aim', 'both', '-', 'every']),
], 4);
await run('node', ['tools/load-test.mjs', 'site', '10', '40', '45']);
const sim = J('test-out/sim-report.json'); const load = J('test-out/load-test.json');
const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } }; walk('site');
const size = (re) => files.filter(f => re.test(f)).reduce((s, f) => s + fs.statSync(f).size, 0);
const js = files.filter(f => /\.js$/.test(f)); const kb = b => Math.round(b / 1024);
const bots = (f, keys) => { const o = J(f); return Object.fromEntries(Object.entries(o).filter(([k]) => !keys || keys.some(x => k.startsWith(x))).map(([k, v]) => [k, {
  shows: v.shows, ballLifeSecs: v.ballLife, onAirSecs: v.airSecs, naturalSignOff: +v.naturalEnd.toFixed(3), tiers: v.tiers, endings: v.endings, headlines: v.headlines,
  listeners: v.listeners, perShow: { clean: v.clean.med, wrong: v.wrong.med, missed: v.missed.med, thingsCameTrue: v.stories.med, storiesOnPurpose: v.aimed.med, standByBalls: v.standby.med, drainsOnAir: v.airDrains.med }, showSecs: v.showSecs, rehearsalCowAtSecs: v.demoAt, closingSharePct: v.wizShare, listenersBySource: v.lisBy, ballSearches: v.ballSearches, postKicks: v.postKicks, cueHitSecs: v.cueHitSecs, missingAudio: v.missingAudio }])); };
const numbers = {
  generated: new Date().toISOString(), tool: 'tools/make-numbers.mjs',
  build: { jsKB: kb(js.reduce((s, f) => s + fs.statSync(f).size, 0)), jsGzipKB: kb(js.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(f)).length, 0)), audioKB: kb(size(/\.mp3$/)), siteKB: kb(size(/./)), files: files.length },
  tunnelTest: sim.tunnelling,
  aimTable: { reachable: Object.keys(sim.aim.reach || {}).length, unreachable: sim.aim.unreachable, noTenMsWindow: sim.aim.notAimable },
  stuckScan: { postDown: J('test-out/stuck-scan-base.json'), postUp: J('test-out/stuck-scan-post.json') },
  bots: {
    note: 'show-sim: the real game rules and script, stubbed audio with real clip lengths, five balls then stand-by balls (every show reaches the sign-off). dumb = random late flipping, aim = catches and aims at the called target, chaos = aims at lit temptations whose story is not on yet, else the cue',
    directorsCut: { ...bots('test-out/show-sim-all-2.json'), ...bots('test-out/show-sim-all-1.json') },
    everyLine: bots('test-out/show-sim-aim-both-every.json'),
  },
  load: { mbit: load.mbit, rttMs: load.rttMs, runs: load.runs },
};
fs.writeFileSync('numbers.json', JSON.stringify(numbers, null, 1) + '\n');
console.log(JSON.stringify({ build: numbers.build, tunnel: numbers.tunnelTest, stuck: [numbers.stuckScan.postDown.stuck, numbers.stuckScan.postUp.stuck] }));
