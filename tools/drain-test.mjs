// Ball life with a simple reactive flipper player (flip when the ball is over a flipper): how long a ball lasts and where it drains.
// node tools/drain-test.mjs [balls]
import { Sim, DT, DEFAULT_PARAMS } from '../src/sim/physics.ts';
import { TABLE_OPTS } from '../src/sim/table.ts';
const VAR = JSON.parse(process.argv[3] || '{}'); Object.assign(TABLE_OPTS, VAR.table || {}); Object.assign(DEFAULT_PARAMS, VAR.sim || {});
const N = +(process.argv[2] || 40); const SEEDS = 7; const lives = []; const where = { outlane: 0, centre: 0, timeout: 0 };
for (let n = 0; n < N; n++) {
  const s = new Sim(100 + n); s.serveBall(); s.launch(0.42 + ((n * 7919) % 97) / 97 * 0.58);
  let lastOut = -9, hold = [0, 0], cool = [0, 0], t = 0, drained = false;
  for (let k = 0; k < 960 * 300 && !drained; k++) {
    t = k * DT;
    if ((k & 3) === 0) for (let i = 0; i < 2; i++) {
      const f = s.flippers[i]; hold[i] -= DT * 4; cool[i] -= DT * 4; let near = false;
      for (const b of s.balls) { const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; if (along > -0.01 && along < f.len + 0.012 && dy > -0.03 && dy < 0.05 && b.vy < 0.3) near = true; }
      if (near && cool[i] <= 0) { s.setFlipper(i, true); hold[i] = 0.15; cool[i] = 0.32; }
      if (hold[i] <= 0 && f.pressed) s.setFlipper(i, false);
    }
    s.step();
    for (const e of s.drainEvents()) { if (e.type === 'sensor' && (e.id === 'outL' || e.id === 'outR') && e.dir < 0) lastOut = t; if (e.type === 'drain') { drained = true; if (t - lastOut < 2) where.outlane++; else where.centre++; } }
  }
  if (!drained) where.timeout++;
  lives.push(+t.toFixed(1));
}
lives.sort((a, b) => a - b);
console.log(JSON.stringify({ variant: process.argv[3] || 'base', balls: N, medianLife: lives[N >> 1], meanLife: +(lives.reduce((a, b) => a + b, 0) / N).toFixed(1), where }));
