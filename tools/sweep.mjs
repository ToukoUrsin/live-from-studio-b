// Run tuning variants in parallel (4 at a time): node tools/sweep.mjs variants.json [balls=200] [shows=6]
// each variant: dumb-flipper drain test (pure physics) + aiming-bot shows with endless balls (ball life with the rules)
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const vars = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); const BALLS = process.argv[3] || '200'; const SHOWS = process.argv[4] || '6';
const run = args => new Promise(r => { let o = ''; const p = spawn('node', args); p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); p.on('close', () => r(o)); });
const jobs = vars.flatMap(v => [['tools/drain-test.mjs', BALLS, JSON.stringify(v)], ['tools/show-sim.mjs', SHOWS, process.env.SKILL || 'aim', '2', process.env.INF === '0' ? 'x' : 'inf', JSON.stringify(v)]]);
const res = new Array(jobs.length); let next = 0;
await Promise.all([0, 1, 2, 3].map(async () => { while (next < jobs.length) { const i = next++; res[i] = await run(jobs[i]); } }));
const rows = [];
vars.forEach((v, k) => {
  const d = JSON.parse((res[2 * k].trim().split('\n').filter(l => l.startsWith('{')).pop()) || '{}');
  const sl = res[2 * k + 1].trim().split('\n').filter(l => l.startsWith('aim') || l.startsWith('dumb')).pop() || ''; const s = sl.includes('{"shows"') ? JSON.parse(sl.slice(sl.indexOf('{"shows"'))) : {};
  rows.push({ v: JSON.stringify(v), dumbMed: d.medianLife, dumbMean: d.meanLife, where: d.where, aimLife: s.ballLife && s.ballLife.med, aimLifeP25: s.ballLife && s.ballLife.p25, aimLifeP75: s.ballLife && s.ballLife.p75, aimFlight: s.drainInterval && s.drainInterval.med, drains: s.drains, clean: s.clean && s.clean.mean, show: s.showSecs && s.showSecs.med, natural: s.naturalEnd });
});
for (const r of rows) console.log(JSON.stringify(r));
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/sweep.json', JSON.stringify(rows, null, 1));
