// script/align/*.json -> src/data/align.json: trim points and word timings per line
import fs from 'node:fs';
const out = {};
// where speech really ends: the last character's timestamp plus one constant offset, fitted against
// ElevenLabs Scribe word times on every line that has them (the 'with timestamps' method in numbers.json)
const STT = fs.existsSync('script/stt_scribe.json') ? JSON.parse(fs.readFileSync('script/stt_scribe.json')) : {};
const lastChar = a => { let k = a.chars.length - 1; while (k > 0 && /\s/.test(a.chars[k])) k--; return a.end[k]; };
const diffs = [];
for (const f of fs.readdirSync('script/align')) { const a = JSON.parse(fs.readFileSync('script/align/' + f)); const w = STT[a.id]?.words; if (w?.length) diffs.push(w.at(-1)[2] - lastChar(a)); }
const B = diffs.length ? diffs.reduce((s, x) => s + x, 0) / diffs.length : 0;
// when the speaker's mouth is open: runs of vowel characters, timed by the character timestamps (at least 60 ms each)
function mouth(a, t0) {
  const m = []; let cur = null;
  a.chars.forEach((c, i) => {
    if (/[aeiouyAEIOUY]/.test(c)) { if (cur && a.start[i] - cur[1] < 0.03) cur[1] = a.end[i]; else { if (cur) m.push(cur); cur = [a.start[i], a.end[i]]; } }
  });
  if (cur) m.push(cur);
  return m.map(([s, e]) => [+(s - t0).toFixed(2), +(Math.max(e, s + 0.06) - t0).toFixed(2)]).flat();
}
for (const f of fs.readdirSync('script/align')) {
  const a = JSON.parse(fs.readFileSync('script/align/' + f));
  const words = []; let cur = null;
  a.chars.forEach((c, i) => {
    if (/\s/.test(c)) { if (cur) { words.push(cur); cur = null; } return; }
    if (!cur) cur = [a.start[i], a.end[i], i, i + 1]; else { cur[1] = a.end[i]; cur[3] = i + 1; }
  });
  if (cur) words.push(cur);
  const t0 = Math.max(0, (words[0]?.[0] ?? 0) - 0.03), t1 = (words.at(-1)?.[1] ?? a.end.at(-1)) + 0.12;
  out[a.id] = { t0: +t0.toFixed(3), t1: +t1.toFixed(3), e: +Math.min(t1 - t0, Math.max(0.05, lastChar(a) + B - t0)).toFixed(3), w: words.map(w => [+(w[0] - t0).toFixed(3), +(w[1] - t0).toFixed(3), w[2], w[3]]), m: mouth(a, t0) };
}
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/align.json', JSON.stringify(out));
for (const f of fs.readdirSync('script').filter(f => /^(episode\d+|generic)\.json$/.test(f))) fs.copyFileSync('script/' + f, 'src/data/' + f);
console.log(Object.keys(out).length, 'lines; speech-end offset', B.toFixed(3), 's over', diffs.length);
