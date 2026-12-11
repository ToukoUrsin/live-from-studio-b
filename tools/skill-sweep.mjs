// Plunger strength -> where the launched ball goes first (pure physics): node tools/skill-sweep.mjs
// For each power 0..1 (step 0.01), serve a ball, launch it and record the first top lane (A, I, R) it rolls through within 5 s,
// or what else it hit first. Used to map hold time to a lane for the skill shot.
import { Sim, DT } from '../src/sim/physics.ts';
import { buildTable, TABLE_OPTS } from '../src/sim/table.ts';
const rows = [];
for (let k = 0; k <= 100; k++) {
  const p = k / 100; const s = new Sim(1, buildTable(TABLE_OPTS)); s.serveBall();
  for (let i = 0; i < 200; i++) s.step(DT);
  s.events.length = 0; s.launch(p); let first = '', hit = '', t = 0;
  for (; t < 5 && !first; t += DT) { s.step(DT); for (const e of s.events) { if (e.type === 'sensor' && /^lane[AIR]$/.test(e.id)) { first = e.id[4]; break; } if (!hit && e.type !== 'launch' && e.type !== 'flip') hit = (e.type === 'sensor' ? 's:' : e.type + ':') + (e.id || e.kind || ''); } s.events.length = 0; if (!s.balls.some(b => b.live)) break; }
  rows.push([p, first || '-', hit, +t.toFixed(2)]);
}
console.log(JSON.stringify(rows));
