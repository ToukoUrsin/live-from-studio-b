// The director's cut: marks steps with "dc": true in the episode files. The game skips them unless the player picks EVERY LINE.
// The cut list is chosen by hand (the slowest stretches: chatter between cues, doubled cue beats, the director's pencil extras);
// this tool checks it never cuts a line a cue or a branch hangs on, then writes the flags and prints the talk time saved.
// node tools/make-cut.mjs
import fs from 'node:fs';
const AL = JSON.parse(fs.readFileSync('src/data/align.json', 'utf8'));
const CUT = {
  // The Lost Mine: the knock and the door slam told once, Kyger's small talk, the second half of the Bess/Jim debate, Tom's slip told once, the paying-thanks exchange
  2: ['K012', 'K013', 'K03', 'K019', 'K022', 'K025', 'K026', 'K027', 'K030', 'K043', 'K044', 'K069', 'K070', 'K01', 'KP2', 'KP3', 'KP4', 'KP5', 'K08',
    // round 13 (a four-minute show): the greetings at Tom's
    'K033', 'K034',
    // round 13: three beats out (Kyger's door slam, the motor on the way back, the motor stopping at the end)
    'K04', 'K09', 'K074', 'K11'],
  // The Stolen Car: the second phone bell, the brakes before the motor dies, the punch before the shot, Bert's hang-up, the truck warming twice, the horn chase told once, the drive home, Bess and Mary's worry told once
  1: ['C05', 'P02', 'L007', 'C09', 'C10', 'L030', 'C11', 'C13', 'C16', 'L044', 'C17', 'L028', 'L029', 'L043', 'L042', 'L047', 'L048', 'L053', 'C23', 'C24', 'P03', 'P04', 'L064', 'C02', 'C19', 'C21',
    // round 13 (a four-minute show): Mary's fear and Jim's answer, the arrival home
    'L031', 'L032', 'L056',
    // round 13: three beats out (the door slam as Jim comes to the phone, the horn in the chase, the motor stopping by the bridge)
    'C04', 'L006', 'L008', 'C18', 'L046', 'C20'],
};
const sec = s => (AL[s.id] ? AL[s.id].t1 + 0.45 : 0);
const keepSec = s => { const a = AL[s.id]; if (!s.keep || !a?.w) return sec(s); return s.keep.reduce((t, [x, y]) => t + a.w[y][1] - a.w[x][0] + 0.08, 0.45); };
let bad = 0; const report = {};
for (const no of [1, 2]) {
  const path = 'src/data/episode' + no + '.json'; const ep = JSON.parse(fs.readFileSync(path, 'utf8')); const S = ep.steps;
  const cut = new Set(CUT[no]);
  for (const id of cut) if (!S.some(s => s.id === id)) { console.error('ep' + no + ': no step ' + id); bad++; }
  const live = i => S[i] && !S[i].pre && !S[i].cut;
  const lines = S.map((s, i) => i).filter(i => live(i) && S[i].k === 'line');
  const why = (i, w) => { if (cut.has(S[i].id)) { console.error('ep' + no + ': ' + S[i].id + ' is protected (' + w + ')'); bad++; } };
  why(lines[0], 'opening line'); why(lines[lines.length - 1], 'closing line');
  S.forEach((s, i) => {
    if (s.pre || s.cut) return;
    if (s.alt || s.k === 'flagline') why(i, 'a branch line');
    if (s.k === 'music' || s.k === 'scene') why(i, 'music or scene');
    if (s.k !== 'cue') return;
    if (s.flag) why(i, 'a branch cue');
    if (s.ride && !s.pencil) why(i, 'a scripted bed');
    let skip = s.miss?.skip || 0; for (const w of Object.values(s.wrong || {})) skip = Math.max(skip, w.skip || 0);
    if (skip) why(i, 'a cue whose miss skips lines');
    if (cut.has(s.id)) return;
    // a kept cue keeps the line it follows and the line(s) its miss or wrong sound replaces
    let j = i - 1; while (j >= 0 && !['line', 'cue', 'scene', 'music', 'flagline'].includes(S[j].k) || (j >= 0 && S[j].cut)) j--;
    if (S[j]?.k === 'line' && live(j)) why(j, 'the line cue ' + s.id + ' follows');
    for (let k = i + 1, c = 0; k < S.length && c < 1 + skip; k++) { if (S[k].k === 'line' && live(k) && !cut.has(S[k].id)) c++; else if (S[k].k === 'line' && live(k)) { why(k, 'the line after cue ' + s.id); c++; } else if (['cue', 'scene', 'music'].includes(S[k].k) && !cut.has(S[k].id)) break; }
  });
  let before = 0, after = 0, cues = 0, cuesAfter = 0;
  for (const s of S) {
    if (s.pre || s.cut) { delete s.dc; continue; }
    if (cut.has(s.id)) s.dc = true; else delete s.dc;
    if (s.k === 'line') { before += sec(s); if (!s.dc) after += keepSec(s); }
    if (s.k === 'cue' && !s.flag) { cues++; if (!s.dc) cuesAfter++; }
  }
  report['ep' + no] = { talkEveryLine: Math.round(before), talkDirectorsCut: Math.round(after), cuesEveryLine: cues, cuesDirectorsCut: cuesAfter };
  if (!bad) fs.writeFileSync(path, JSON.stringify(ep, null, 1) + '\n');
}
console.log(JSON.stringify(report));
if (bad) { console.error(bad + ' problems: nothing written'); process.exit(1); }
