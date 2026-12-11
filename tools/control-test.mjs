// Ball control on the flippers (pure physics, no rules): node tools/control-test.mjs [feeds=600]
// Feeds: a ball coming down at the flippers from y=0.32 (x, vx, vy drawn from what reaches the flippers in play).
// For each feed, three ways to meet it, each judged after 4 s:
//   holdUp: raise the flipper on the ball's side as soon as the ball is below y=0.30 and keep it up (a live catch / cradle);
//   dead:   leave both flippers down (the dead bounce: how far does the ball bounce, where does it end);
//   late:   the random player: flips 70-150 ms after the ball is near a flipper, 0.1-0.25 s holds.
// Also: the post pass (from a cradle, tap the flipper for t ms: does the ball reach the other flipper's cradle) and shot speed off a cradle.
import fs from 'node:fs';
import { Sim, DT } from '../src/sim/physics.ts';
import { buildTable, TABLE_OPTS } from '../src/sim/table.ts';
import { mulberry32 } from '../src/sim/rng.ts';
const N = +(process.argv[2] || 600);
const V = process.argv[3] ? JSON.parse(process.argv[3]) : {};   // physics param overrides for tuning
const rng = mulberry32(7);
const TV = V.table || {}; delete V.table;   // {"table":{...}}: table layout overrides (TABLE_OPTS), the rest are physics params
const mk = () => { const s = new Sim(1, buildTable({ ...TABLE_OPTS, ...TV })); Object.assign(s.p, V); return s; };
function crook(s, b) { // ball at rest on a raised flipper
  for (let i = 0; i < 2; i++) { const f = s.flippers[i]; if (!f.pressed) continue; const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; if (along > -0.005 && along < f.len + 0.01 && dy > -0.01 && dy < 0.06) return i; }
  return -1;
}
function run(feed, mode, seed) {
  const s = mk(); const r = mulberry32(seed); const b = s.addBall(feed.x, feed.y, feed.vx, feed.vy);
  let still = 0, pend = [-1, -1], hold = [0, 0], cool = [0, 0], minY = 9, bounceTop = -9, hitFlip = false;
  for (let k = 0; k < 4 / DT; k++) {
    const t = k * DT;
    if (mode === 'holdUp' && b.y < 0.30) { const i = b.x < 0 ? 0 : 1; if (!s.flippers[i].pressed && !s.flippers[1 - i].pressed) s.setFlipper(i, true); }
    if (mode === 'bothUp' && b.y < 0.30 && !s.flippers[0].pressed) { s.setFlipper(0, true); s.setFlipper(1, true); }
    if (mode === 'late') for (let i = 0; i < 2; i++) {
      const f = s.flippers[i]; const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; const near = along > -0.01 && along < f.len + 0.012 && dy > -0.02 && dy < 0.045 && b.vy < 0.3;
      hold[i] -= DT; cool[i] -= DT;
      if (near && pend[i] < 0 && cool[i] <= 0) pend[i] = r() < 0.12 ? 0.3 : 0.07 + r() * 0.08;
      if (pend[i] >= 0) { pend[i] -= DT; if (pend[i] < 0) { s.setFlipper(i, true); hold[i] = 0.1 + r() * 0.15; cool[i] = 0.3; } }
      if (hold[i] <= 0 && f.pressed) s.setFlipper(i, false);
    }
    s.step();
    for (const e of s.drainEvents()) if (e.type === 'hit' && e.kind === 'flipper') hitFlip = true;
    if (!s.balls.length) return { out: Math.abs(b.x) < 0.06 ? 'drainCentre' : 'drainOutlane', t };
    if (b.y < minY) minY = b.y;
    if (hitFlip && b.vy > 0) bounceTop = Math.max(bounceTop, b.y);
    if (mode === 'holdUp' || mode === 'bothUp') { if (Math.hypot(b.vx, b.vy) < 0.03 && crook(s, b) >= 0) still += DT; else still = 0; if (still > 0.3) return { out: 'cradle', t }; }
  }
  return { out: b.y > 0.3 ? 'up' : 'alive', t: 4 };
}
const feeds = [];
for (let n = 0; n < N; n++) feeds.push({ x: -0.19 + 0.38 * rng(), y: 0.32, vx: (rng() - 0.5) * 1.2, vy: -(0.2 + rng() * 2.0) });
const out = { feeds: N, params: V };
// where would the feed go untouched: outlane or inlane side (|x| at y=0.36 beyond the separator posts means outlane)
for (const mode of ['holdUp', 'bothUp', 'dead', 'late']) {
  const c = {}; const ts = [];
  feeds.forEach((f, k) => { const r = run(f, mode, 100 + k); c[r.out] = (c[r.out] || 0) + 1; if (r.out === 'cradle') ts.push(r.t); });
  ts.sort((a, b) => a - b);
  out[mode] = { ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v / N).toFixed(3)])), cradleSecsMed: ts.length ? +ts[ts.length >> 1].toFixed(2) : null };
}
// by feed speed: does a fast ball still get caught?
const bands = [[0.2, 0.9], [0.9, 1.6], [1.6, 2.2]];
out.holdUpBySpeed = bands.map(([a, z]) => { const fs2 = feeds.filter(f => -f.vy >= a && -f.vy < z); let cr = 0, dr = 0; fs2.forEach((f, k) => { const r = run(f, 'holdUp', 900 + k); if (r.out === 'cradle') cr++; if (r.out.startsWith('drain')) dr++; }); return { vy: a + '-' + z, n: fs2.length, cradle: +(cr / fs2.length).toFixed(3), drain: +(dr / fs2.length).toFixed(3) }; });
// cradle a ball on the left flipper, then: tap for t ms (post pass) and flip (shot speed)
function cradled(side = 0) {
  const s = mk(); s.setFlipper(side, true); for (let k = 0; k < 200; k++) s.step();
  const f = s.flippers[side]; const b = s.addBall(f.px + (side === 0 ? 1 : -1) * 0.05, f.py + 0.06, 0, 0);
  for (let k = 0; k < 2 / DT; k++) s.step(); return { s, b };
}
out.postPass = [];
for (const ms of [20, 30, 40, 50, 60, 80, 100]) {
  const { s, b } = cradled(0); s.setFlipper(0, false); let k = 0; for (; k < ms / 1000 / DT; k++) s.step(); s.setFlipper(0, true);
  let got = 'none'; for (let j = 0; j < 3 / DT; j++) { if (j === Math.round(0.25 / DT)) s.setFlipper(1, true); s.step(); s.drainEvents(); if (!s.balls.length) { got = 'drain'; break; } if (Math.hypot(b.vx, b.vy) < 0.03 && b.x > 0.02) { got = 'right'; break; } }
  if (got === 'none' && s.balls.length) got = b.x < 0 ? 'left' : 'right?';
  out.postPass.push({ tapMs: ms, ends: got });
}
{ const { b } = cradled(0); out.cradleSpot = { x: +b.x.toFixed(4), y: +b.y.toFixed(4) }; }
// shot off a cradle: drop the flipper, flip again after d ms as the ball rolls down it; ball speed leaving the flipper and how high it gets
out.shots = [];
for (const d of [60, 180, 300, 400, 450, 500, 550, 600, 650, 700, 750]) {
  const { s, b } = cradled(0); s.setFlipper(0, false); for (let k = 0; k < d / 1000 / DT; k++) s.step(); const along = b.x - s.flippers[0].px; s.setFlipper(0, true);
  let v = 0, top = 0; for (let k = 0; k < 1.5 / DT; k++) { s.step(); s.drainEvents(); if (!s.balls.length) break; if (k < 0.1 / DT) v = Math.max(v, Math.hypot(b.vx, b.vy)); top = Math.max(top, b.y); }
  out.shots.push({ dMs: d, alongMm: Math.round(along * 1000), exitSpeed: +v.toFixed(2), topY: +top.toFixed(2) });
}
console.log(JSON.stringify(out));
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/control-test.json', JSON.stringify(out, null, 1));
