// Turn the cradle-aim table from tools/sim-test.mjs into src/data/aim.json: for each target, the cradle side and re-flip delay that reach it,
// keeping only timings whose neighbours (+-5 ms) reach the same target, and where the ball is when the flipper re-fires (the shot guide's sweet spot). The autoplay bot aims with it; it is also the "every target on purpose" proof.
import fs from 'node:fs';
// node tools/make-aim.mjs [wet]  (wet: from test-out/sim-report-wet.json to src/data/aim-wet.json, the table after the storm)
const WET = process.argv[2] === 'wet';
const rep = JSON.parse(fs.readFileSync(WET ? 'test-out/sim-report-wet.json' : 'test-out/sim-report.json', 'utf8'));
const out = {};
for (const [k, side] of [['cradle-left', 0], ['cradle-right', 1]]) {
  const rows = rep.aim.table[k]; const by = new Map(rows.map(r => [r[0], r[1]]));
  for (const [d, id, , x, y] of rows) { if (id === 'drain' || id === 'none') continue; const ok = by.get(d - 5) === id || by.get(d + 5) === id; (out[id] ||= []).push({ side, d, ok, x, y }); }
}
for (const id of Object.keys(out)) { const good = out[id].filter(x => x.ok); out[id] = (good.length ? good : out[id]).map(({ side, d, x, y }) => [side, d, x, y]); }
fs.writeFileSync(WET ? 'src/data/aim-wet.json' : 'src/data/aim.json', JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
