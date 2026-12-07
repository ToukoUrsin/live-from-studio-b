// script/align/*.json -> src/data/align.json: trim points and word timings per line
import fs from 'node:fs';
const out = {};
for (const f of fs.readdirSync('script/align')) {
  const a = JSON.parse(fs.readFileSync('script/align/' + f));
  const words = []; let cur = null;
  a.chars.forEach((c, i) => {
    if (/\s/.test(c)) { if (cur) { words.push(cur); cur = null; } return; }
    if (!cur) cur = [a.start[i], a.end[i], i, i + 1]; else { cur[1] = a.end[i]; cur[3] = i + 1; }
  });
  if (cur) words.push(cur);
  const t0 = Math.max(0, (words[0]?.[0] ?? 0) - 0.03), t1 = (words.at(-1)?.[1] ?? a.end.at(-1)) + 0.12;
  out[a.id] = { t0: +t0.toFixed(3), t1: +t1.toFixed(3), w: words.map(w => [+(w[0] - t0).toFixed(3), +(w[1] - t0).toFixed(3), w[2], w[3]]) };
}
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/align.json', JSON.stringify(out));
for (const f of fs.readdirSync('script').filter(f => /^(episode\d+|generic)\.json$/.test(f))) fs.copyFileSync('script/' + f, 'src/data/' + f);
console.log(Object.keys(out).length, 'lines');
