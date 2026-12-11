// Wedge scan: drop a resting ball on a grid over the whole playfield, flippers down, and look for spots where it stays put.
// A real table has none: every ball must reach the drain, the plunger or a flipper. node tools/stuck-scan.mjs
import { Sim, DT } from '../src/sim/physics.ts';
const stuck = []; let n = 0;
for (let y = 0.06; y < 1.04; y += 0.01) for (let x = -0.23; x < 0.27; x += 0.01) {
  const s = new Sim(1); const T = s.table;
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
}
const spots = {}; for (const s of stuck) { const k = s[2].toFixed(2) + ',' + s[3].toFixed(2); spots[k] = (spots[k] || 0) + 1; }
console.log(JSON.stringify({ dropped: n, stuck: stuck.length, restingSpots: spots }));
