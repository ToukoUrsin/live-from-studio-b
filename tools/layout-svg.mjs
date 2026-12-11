// Draws the table layout (and optional ball traces) to an SVG: node tools/layout-svg.mjs out.svg [traces.json]
import fs from 'node:fs';
import { buildTable } from '../src/sim/table.ts';
const [out = 'test-out/layout.svg', traceFile] = process.argv.slice(2);
const T = buildTable();
const S = 1400; // px per metre
const X = x => ((x - T.bounds.x0 + 0.02) * S).toFixed(1), Y = y => ((T.bounds.y1 + 0.02 - y) * S).toFixed(1);
const W = (T.bounds.x1 - T.bounds.x0 + 0.04) * S, H = (T.bounds.y1 - T.bounds.y0 + 0.04) * S;
let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" style="background:#1d2a26">';
const col = { wall: '#d8b25a', rubber: '#c8432b', sling: '#ff6a3c', target: '#f1e6c8', flap: '#7fd', gate: '#f0f', plunger: '#aaa' };
for (const g of T.segs) s += '<line x1="' + X(g.ax) + '" y1="' + Y(g.ay) + '" x2="' + X(g.bx) + '" y2="' + Y(g.by) + '" stroke="' + col[g.kind] + '" stroke-width="' + (g.r * 2 * S).toFixed(1) + '" stroke-linecap="round"/>';
for (const c of T.circles) s += '<circle cx="' + X(c.x) + '" cy="' + Y(c.y) + '" r="' + (c.r * S).toFixed(1) + '" fill="' + (c.kind === 'bumper' ? '#c8432b' : '#e6d6b0') + '"/>';
for (const z of T.sensors) s += '<line x1="' + X(z.ax) + '" y1="' + Y(z.ay) + '" x2="' + X(z.bx) + '" y2="' + Y(z.by) + '" stroke="#5f5" stroke-dasharray="4 4" stroke-width="1"/><text x="' + X(z.ax) + '" y="' + Y(z.ay) + '" fill="#5f5" font-size="11">' + z.id + '</text>';
for (const t of T.targets) s += '<text x="' + X(t.x + t.nx * 0.03) + '" y="' + Y(t.y + t.ny * 0.03) + '" fill="#fff" font-size="12" text-anchor="middle">' + t.id.slice(2) + '</text>';
for (const f of T.flippers) for (const a of [f.rest, f.up]) { const ex = f.px + Math.cos(a) * f.len, ey = f.py + Math.sin(a) * f.len; s += '<line x1="' + X(f.px) + '" y1="' + Y(f.py) + '" x2="' + X(ex) + '" y2="' + Y(ey) + '" stroke="' + (a === f.rest ? '#e6d6b0' : '#6a6') + '" stroke-width="' + (f.r0 * 2 * S) + '" stroke-linecap="round" opacity="0.8"/>'; }
s += '<circle cx="' + X(T.plungeRest.x) + '" cy="' + Y(T.plungeRest.y) + '" r="' + (T.ballR * S) + '" fill="#ccc"/>';
if (traceFile) { const tr = JSON.parse(fs.readFileSync(traceFile, 'utf8')); const cols = ['#0ff', '#ff0', '#f0f', '#0f0', '#f80', '#8af', '#fff']; tr.forEach((p, i) => { s += '<polyline fill="none" stroke="' + cols[i % cols.length] + '" stroke-width="1.5" opacity="0.8" points="' + p.map(q => X(q[0]) + ',' + Y(q[1])).join(' ') + '"/>'; }); }
s += '</svg>';
fs.mkdirSync('test-out', { recursive: true }); fs.writeFileSync(out, s); console.log(out, W, H);
