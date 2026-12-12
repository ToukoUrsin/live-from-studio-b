// Sim proof: node tools/sim-test.mjs [shots=10000]
// 1) Tunnelling: fires N random shots (random spot, direction, speed up to the cap, flippers flapping) and checks every
//    step with an independent test: the ball centre may never cross a solid wall's centre line, sink deep into a wall,
//    post, bumper or flipper, or leave the cabinet. Must report 0.
// 2) Cradle-aim table: from a ball cradled on a held flipper, drop the flipper and re-flip after d ms; which target the
//    shot hits first. Every target must be reachable on purpose.
// 3) Plunger table: launch power -> where the ball goes (skill shot lanes).
import fs from 'node:fs';
import { Sim, DT, MAX_SPEED, WET_PARAMS, FIRST_GRAV } from '../src/sim/physics.ts';
import { mulberry32 } from '../src/sim/rng.ts';
const N = +(process.argv[2] || 10000);
// a table variant for tuning: node tools/sim-test.mjs 0 dry b64:<base64 JSON of TABLE_OPTS overrides>
{ const { TABLE_OPTS } = await import('../src/sim/table.ts'); const tv = process.argv[4] || ''; if (tv.startsWith('b64:')) Object.assign(TABLE_OPTS, JSON.parse(Buffer.from(tv.slice(4), 'base64').toString())); }
// node tools/sim-test.mjs 0 wet: the cradle-aim table on the wet table (after the storm), written to test-out/sim-report-wet.json
// round 18: node tools/sim-test.mjs 0 slow | slowwet: the same on a first show's slower table (gravity × FIRST_GRAV), to test-out/sim-report-slow[wet].json
const MODE = process.argv[3] || 'dry'; const WET = /wet/.test(MODE), SLOW = /slow/.test(MODE);
const aimSim = seed => { const s = new Sim(seed); if (WET) Object.assign(s.p, WET_PARAMS); if (SLOW) s.p.gravity *= FIRST_GRAV; return s; };
const out = { tunnelling: {}, aim: {}, plunger: [] };

function insideCabinet(T, x, y) {
  const a = T.arc; if (x < T.bounds.x0 - 0.001 || x > T.bounds.x1 + 0.001) return false;
  if (y > a.cy && Math.hypot(x - a.cx, y - a.cy) > a.r + 0.001) return false;
  return y > T.bounds.y0 - 0.2;
}
function clearSpot(sim, x, y, m) {
  const T = sim.table, R = T.ballR;
  if (!insideCabinet(T, x, y)) return false;
  if (y > T.arc.cy && Math.hypot(x - T.arc.cx, y - T.arc.cy) > T.arc.r - R - m) return false;
  for (const s of T.segs) { if (!s.on) continue; const ex = s.bx - s.ax, ey = s.by - s.ay; let u = ((x - s.ax) * ex + (y - s.ay) * ey) / (s.len * s.len); u = Math.max(0, Math.min(1, u)); if (Math.hypot(x - s.ax - ex * u, y - s.ay - ey * u) < s.r + R + m) return false; }
  for (const c of T.circles) if (c.on !== false && Math.hypot(x - c.x, y - c.y) < c.r + R + m) return false;
  for (const f of sim.flippers) { const ex = Math.cos(f.a) * f.len, ey = Math.sin(f.a) * f.len; let u = ((x - f.px) * ex + (y - f.py) * ey) / (f.len * f.len); u = Math.max(0, Math.min(1, u)); if (Math.hypot(x - f.px - ex * u, y - f.py - ey * u) < f.r0 + R + m + 0.01) return false; }
  return true;
}
function segCross(ax, ay, bx, by, cx, cy, dx, dy) { // proper intersection of p0p1 and q0q1
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
function checkStep(sim, b, log) {
  const T = sim.table, R = T.ballR;
  for (const s of T.segs) {
    if (!s.on) continue;
    if (segCross(b.px, b.py, b.x, b.y, s.ax, s.ay, s.bx, s.by)) {
      if (s.oneWay) { const h0 = (b.px - s.ax) * s.nx + (b.py - s.ay) * s.ny; if (h0 < 0) continue; }
      log.push({ why: 'crossed ' + s.kind + (s.id ? ':' + s.id : ''), at: [b.px, b.py, b.x, b.y], v: Math.hypot(b.vx, b.vy) }); return;
    }
    if (s.oneWay) continue;
    const ex = s.bx - s.ax, ey = s.by - s.ay; let u = ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / (s.len * s.len); u = Math.max(0, Math.min(1, u));
    if (Math.hypot(b.x - s.ax - ex * u, b.y - s.ay - ey * u) < s.r + R * 0.5) { log.push({ why: 'deep in ' + s.kind, at: [b.x, b.y] }); return; }
  }
  for (const c of T.circles) if (c.on !== false && Math.hypot(b.x - c.x, b.y - c.y) < c.r + R * 0.5) { log.push({ why: 'deep in ' + c.kind, at: [b.x, b.y] }); return; }
  for (const f of sim.flippers) { const ex = Math.cos(f.a) * f.len, ey = Math.sin(f.a) * f.len; let u = ((b.x - f.px) * ex + (b.y - f.py) * ey) / (f.len * f.len); u = Math.max(0, Math.min(1, u)); const rad = f.r0 + (f.r1 - f.r0) * u; if (Math.hypot(b.x - f.px - ex * u, b.y - f.py - ey * u) < rad) { log.push({ why: 'inside flipper', at: [b.x, b.y] }); return; } }
  if (!insideCabinet(T, b.x, b.y)) log.push({ why: 'left the cabinet', at: [b.x, b.y] });
}

// ---------- 1) tunnelling ----------
{
  const t0 = Date.now(); const rnd = mulberry32(12345); const fails = []; let steps = 0, fastSteps = 0, maxV = 0;
  for (let n = 0; n < N; n++) {
    const sim = new Sim(1000 + n); if (n % 2) { const up = sim.table.circles.find(c => c.id === 'upPost'); if (up) up.on = true; }   // half the shots with the up-post raised
    let x, y, tries = 0; do { x = sim.table.bounds.x0 + rnd() * (sim.table.bounds.x1 - sim.table.bounds.x0); y = 0.05 + rnd() * (sim.table.bounds.y1 - 0.05); tries++; } while (!clearSpot(sim, x, y, 0.001) && tries < 1000);
    const ang = rnd() * Math.PI * 2; const v = rnd() < 0.5 ? MAX_SPEED : MAX_SPEED * (0.3 + 0.7 * rnd());
    const b = sim.addBall(x, y, Math.cos(ang) * v, Math.sin(ang) * v);
    const flipT = [rnd() * 0.5, rnd() * 0.5];
    const log = [];
    for (let k = 0; k < 960 && b.live && !log.length; k++) {
      const t = k * DT;
      sim.setFlipper(0, ((t + flipT[0]) % 0.5) < 0.18); sim.setFlipper(1, ((t + flipT[1]) % 0.4) < 0.15);
      // re-energise now and then so the ball keeps hitting things at speed
      if (k % 240 === 239) { const a2 = rnd() * Math.PI * 2; b.vx = Math.cos(a2) * MAX_SPEED; b.vy = Math.sin(a2) * MAX_SPEED; }
      sim.step(); steps++; if (Math.hypot(b.vx, b.vy) > 4) fastSteps++; maxV = Math.max(maxV, Math.hypot(b.vx, b.vy));
      if (b.live) checkStep(sim, b, log);
    }
    if (log.length) fails.push({ shot: n, start: [x, y, ang, v], ...log[0] });
  }
  out.tunnelling = { shots: N, steps, fastSteps, maxSpeed: +maxV.toFixed(2), stepHz: 1 / DT, tunnels: fails.length, first: fails.slice(0, 8), secs: (Date.now() - t0) / 1000 };
  console.log('tunnelling', JSON.stringify(out.tunnelling));
}

// ---------- 2) cradle-aim table ----------
const SCORING = id => id.startsWith('t_') || id.startsWith('bumper') || id === 'orbitL' || id === 'gallop' || id.startsWith('lane');
function cradle(side) {
  const sim = aimSim(7); const f = sim.flippers[side];
  sim.setFlipper(side, true); for (let i = 0; i < 100; i++) sim.step();
  // drop a ball onto the middle of the held flipper and let it settle into the cradle
  const ex = f.px + Math.cos(f.a) * f.len * 0.6, ey = f.py + Math.sin(f.a) * f.len * 0.6 + 0.03;
  const b = sim.addBall(ex, ey, 0, 0);
  for (let i = 0; i < 960 * 2.5; i++) sim.step();
  sim.drainEvents();
  return { sim, b };
}
function inlane(side) {
  const sim = aimSim(7); const sx = side === 0 ? -1 : 1;
  const b = sim.addBall(sx * 0.172, 0.345, 0, 0); sim.drainEvents();
  return { sim, b };
}
function aimShot(side, delayMs, holdMs = 400, mode = 'cradle') {
  const { sim, b } = mode === 'cradle' ? cradle(side) : inlane(side); if (!b.live) return { first: 'lost-cradle' };
  const start = [b.x, b.y]; const trace = [[b.x, b.y]];
  sim.setFlipper(side, false);
  const tRe = delayMs / 1000; let first = null, firstT = 0, at = null;
  for (let k = 0; k < 960 * 4 && !first; k++) {
    const t = k * DT;
    if (t >= tRe && t < tRe + holdMs / 1000) { if (!at && sim.balls[0]) at = [+sim.balls[0].x.toFixed(4), +sim.balls[0].y.toFixed(4)]; sim.setFlipper(side, true); } else if (t >= tRe + holdMs / 1000) sim.setFlipper(side, false);
    sim.step(); if (k % 8 === 0 && sim.balls[0]) trace.push([sim.balls[0].x, sim.balls[0].y]);
    for (const e of sim.drainEvents()) {
      if (e.type === 'drain') { first = 'drain'; firstT = t; }
      if ((e.type === 'hit' && SCORING(e.id)) || (e.type === 'sensor' && SCORING(e.id) && e.dir !== 0)) { first = e.id; firstT = t; }
    }
    if (!sim.balls.length) break;
  }
  return { first: first || 'none', t: +firstT.toFixed(2), start, trace, at };
}
{
  const table = {}; const reach = {}; const traces = [];
  for (const mode of ['cradle', 'inlane']) for (const side of [0, 1]) {
    const name = mode + '-' + (side === 0 ? 'left' : 'right'); table[name] = [];
    for (let d = (mode === 'cradle' ? 0 : 850); d <= (mode === 'cradle' ? 520 : 1250); d += 5) {
      const r = aimShot(side, d, 400, mode); table[name].push([d, r.first, r.t, ...(r.at || [])]);
      if (!reach[r.first]) reach[r.first] = []; reach[r.first].push(name + '@' + d);
      if (d % 50 === 0 && mode === 'inlane') traces.push(r.trace);
    }
  }
  // a target is aimable when some feed hits it first on two neighbouring timings (a 10 ms window or wider)
  const windows = {};
  for (const [name, rows] of Object.entries(table)) for (let i = 1; i < rows.length; i++) if (rows[i][1] === rows[i - 1][1]) { const id = rows[i][1]; (windows[id] = windows[id] || []).push(name + '@' + rows[i - 1][0] + '-' + rows[i][0]); }
  out.aim_windows = windows;
  const sim = new Sim(1); const all = [...sim.table.targets.map(t => t.id), ...sim.table.bumperIds, 'orbitL'];
  out.aim = { table, reach, unreachable: all.filter(id => !reach[id]), notAimable: all.filter(id => !windows[id]) };
  fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync('test-out/aim-traces.json', JSON.stringify(traces));
  const compact = Object.fromEntries(Object.entries(reach).map(([k, v]) => [k, v.length + ' timings, e.g. ' + v.slice(0, 3).join(' ')]));
  console.log('aim reach', JSON.stringify(compact, null, 1));
  console.log('unreachable', out.aim.unreachable, 'no 10ms window', out.aim.notAimable);
}
// ---------- 3) plunger ----------
{
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const sim = new Sim(3); sim.serveBall(); for (let i = 0; i < 200; i++) sim.step(); sim.drainEvents(); sim.launch(p);
    const seen = [];
    for (let k = 0; k < 960 * 4; k++) { sim.step(); for (const e of sim.drainEvents()) if ((e.type === 'sensor' || e.type === 'hit') && (SCORING(e.id) || e.id === 'laneExit')) seen.push(e.id); if (!sim.balls.length) { seen.push('drain'); break; } }
    out.plunger.push([+p.toFixed(2), seen.slice(0, 4).join(' > ')]);
  }
  console.log('plunger', out.plunger.map(r => r.join(': ')).join('\n'));
}
fs.writeFileSync(process.argv[5] ? 'test-out/sim-report-' + process.argv[5] + '.json' : MODE !== 'dry' ? 'test-out/sim-report-' + MODE + '.json' : 'test-out/sim-report.json', JSON.stringify(out, null, 1));
