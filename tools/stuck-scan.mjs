// Wedge scan: drop a resting ball on a grid over the whole playfield, flippers down, and look for spots where it stays put.
// A real table has none: every ball must reach the drain, the plunger or a flipper. node tools/stuck-scan.mjs
import { Sim, DT, DEFAULT_PARAMS } from '../src/sim/physics.ts';
import { TABLE_OPTS } from '../src/sim/table.ts';
const A2 = process.argv[2] || ''; const VAR = A2 === 'post' ? { post: 1 } : A2.startsWith('b64:') ? JSON.parse(Buffer.from(A2.slice(4), 'base64').toString()) : JSON.parse(A2 || '{}'); Object.assign(TABLE_OPTS, VAR.table || {}); Object.assign(DEFAULT_PARAMS, VAR.sim || {});
const stuck = []; const pinned = []; let n = 0, rests = 0;
for (let y = 0.06; y < 1.04; y += 0.01) for (let x = -0.23; x < 0.27; x += 0.01) {
  const s = new Sim(1); const T = s.table; if (VAR.post) T.circles.find(c => c.id === 'upPost').on = true;
  // skip spots inside solids
  const R = T.ballR; let inside = false;
  for (const q of T.segs) { if (q.on === false) continue; const dx = q.bx - q.ax, dy = q.by - q.ay, L2 = dx * dx + dy * dy || 1e-9; let t = ((x - q.ax) * dx + (y - q.ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - (q.ax + t * dx), y - (q.ay + t * dy)) < q.r + R) { inside = true; break; } }
  if (!inside) for (const c of T.circles) if (Math.hypot(x - c.x, y - c.y) < c.r + R) { inside = true; break; }
  if (inside) continue;
  if (Math.hypot(x - T.arc.cx, y - T.arc.cy) > T.arc.r - R && y > T.arc.cy) continue;
  n++;
  const b = s.addBall(x, y, 0, 0); if (x > 0.235 && y < 0.76) b.inLane = true;
  let still = 0;
  for (let i = 0; i < 960 * 6 && s.balls.length; i++) { s.step(DT); if (Math.hypot(b.vx, b.vy) < 0.01) still++; else still = 0; if (still > 960) break; }
  if (!s.balls.length) continue;
  const atPlunger = b.x > 0.235 && b.y < 0.1; const onFlipper = b.y < 0.2 && Math.abs(b.x) < 0.17;
  if (still > 960 && !atPlunger && !onFlipper) stuck.push([+x.toFixed(3), +y.toFixed(3), +b.x.toFixed(3), +b.y.toFixed(3)]);
  // a ball resting by the flippers must leave when they fire (e.g. nestled between the up-post and a flipper tip)
  if (still > 960 && onFlipper) { rests++; const x0 = b.x, y0 = b.y; s.flippers.forEach(f => (f.pressed = true)); for (let i = 0; i < 960 * 0.3; i++) s.step(DT); s.flippers.forEach(f => (f.pressed = false)); for (let i = 0; i < 960 * 1.5 && s.balls.length; i++) s.step(DT); if (s.balls.length && Math.hypot(b.x - x0, b.y - y0) < 0.02) pinned.push([+b.x.toFixed(3), +b.y.toFixed(3)]); }
}
// resting scan of the flipper area: a dead ball (flippers down, nobody flipping) dropped anywhere between and over the flippers
// must roll off (drain) or be kicked back into play by the up-post; it may never sit still for 1 s
const deadRests = []; let deadN = 0, kicked = 0;
for (let y = 0.085; y < 0.24; y += 0.004) for (let x = -0.16; x <= 0.16; x += 0.004) {
  const s = new Sim(1); const T = s.table; if (VAR.post) T.circles.find(c => c.id === 'upPost').on = true;
  const R = T.ballR; let inside = false;
  for (const q of T.segs) { if (q.on === false) continue; const dx = q.bx - q.ax, dy = q.by - q.ay, L2 = dx * dx + dy * dy || 1e-9; let t = ((x - q.ax) * dx + (y - q.ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - (q.ax + t * dx), y - (q.ay + t * dy)) < q.r + R) { inside = true; break; } }
  if (!inside) for (const c of T.circles) if (c.on !== false && Math.hypot(x - c.x, y - c.y) < c.r + R) { inside = true; break; }
  if (!inside) for (const f of s.flippers) { const ex = Math.cos(f.a) * f.len, ey = Math.sin(f.a) * f.len; let u = ((x - f.px) * ex + (y - f.py) * ey) / (f.len * f.len); u = Math.max(0, Math.min(1, u)); if (Math.hypot(x - f.px - ex * u, y - f.py - ey * u) < f.r0 + R) { inside = true; break; } }
  if (inside) continue;
  deadN++; const b = s.addBall(x, y, 0, 0); let still = 0, worst = 0;
  for (let i = 0; i < 960 * 8 && s.balls.length; i++) { s.step(DT); if (Math.hypot(b.vx, b.vy) < 0.01) still++; else still = 0; worst = Math.max(worst, still); }
  if (s.events.some(e => e.type === 'hit' && e.kind === 'postkick')) kicked++;
  if (worst > 960) deadRests.push([+x.toFixed(3), +y.toFixed(3), +b.x.toFixed(3), +b.y.toFixed(3)]);
}
const spots = {}; for (const s of stuck) { const k = s[2].toFixed(2) + ',' + s[3].toFixed(2); spots[k] = (spots[k] || 0) + 1; }
const res = { variant: process.argv[2] || 'base', dropped: n, stuck: stuck.length, restingSpots: spots, flipperRests: rests, pinned: pinned.length, pinnedAt: pinned.slice(0, 8), flipperAreaDrops: deadN, flipperAreaRests: deadRests.length, flipperAreaRestAt: deadRests.slice(0, 8), postKicked: kicked };
console.log(JSON.stringify(res));
const fsm = await import('node:fs'); fsm.mkdirSync('test-out', { recursive: true }); fsm.writeFileSync('test-out/stuck-scan-' + (VAR.post ? 'post' : 'base') + '.json', JSON.stringify(res, null, 1));
