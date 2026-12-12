// The morning paper against the show's own event log: every number and every claim the paper prints (tools/show-sim.mjs runs it on
// each bot show). The log is what the player saw and heard (score notices, events, banners, cast lines) plus the cue clock's results;
// the paper is the Result the game hands the UI, written out the way src/ui/ui.ts paper() prints it.
// A mismatch is a paper that says something the show did not do.
const TOY_BANNER = { 'THE COW IS IN THE SHOW': 'cow', 'THE STORM IS IN THE SHOW': 'storm', 'THE CAR IS A HORSE NOW': 'horse', 'THE FIRE BRIGADE IS IN THE SHOW': 'fire' };
const pl = (n, w) => w + (n === 1 ? '' : 's');

/** the paper's words, as ui.ts paper() writes them (head, sub, the facts column and the ending line) */
export function paperText(r) {
  const facts = [
    (r.clean - (r.both || 0)) + ' ' + pl(r.clean - (r.both || 0), 'cue') + ' on the mark',
    (r.wrong - (r.both || 0)) + ' wrong ' + pl(r.wrong - (r.both || 0), 'sound') + ' on the air' + (r.both ? ' · ' + r.both + ' wrong ' + pl(r.both, 'sound') + ' the cast saved' : ''),
    r.missed + ' ' + pl(r.missed, 'cue') + ' missed · ' + (r.drains ?? 0) + ' ' + pl(r.drains ?? 0, 'drain') + (r.standby ? ' · ' + r.standby + ' stand-by' : ''),
    r.story + ' ' + pl(r.story, 'thing') + ' came true' + (r.came?.length ? ': ' + r.came.join(', ') : ''),
    'best clean run ×' + r.bestCombo + ' · ' + r.adlibs + ' ' + pl(r.adlibs, 'ad-lib'),
  ];
  if (r.finale?.steps) facts.push('gold run at the close ' + r.finale.hits + ' of ' + r.finale.steps);
  // round 12: the director's dare and the twist
  if (r.dare) facts.push("director's dare " + (r.dare.made ? 'MADE' : 'missed') + ' · ' + (r.dare.short || r.dare.text));
  if (r.twist) facts.push('twist ' + r.twist.name + ' · ' + (r.twist.pts ? '+' + r.twist.pts.toLocaleString('en-US') : 'not paid'));
  return { head: r.head || '', sub: (r.sub || '') + (r.endedEarly ? ' Station cut to the closing early.' : ''), listeners: r.listeners, facts, ending: r.tier === 'flop' || r.tier === 'good' ? 'ENDING: ' + (r.tier === 'flop' ? 'rough' : 'none') + ' \u00b7 STAYS LOCKED: ' + (r.why || '') + (r.how ? ' (' + r.how + ')' : '') : 'ENDING: ' + r.ending, name: r.name || '' };
}

/** what the log says happened on the air */
export function fromLog(log, cueLog, labelOf) {
  const L = { both: 0, clean: 0, wrong: 0, missed: 0, drains: 0, standby: 0, story: 0, fire: 0, toys: new Set(), adlibs: 0, listeners: 0, outOfBalls: false, goldHits: 0, goldSteps: 0, onCueSeen: 0, missedSeen: 0, missedLabels: [], hitLabels: [], bestCombo: 1, wrongShots: 0, dareMade: false, paid: {} };
  let air = false, run = 0;
  for (const e of log) {
    if (e.k === 'onair') { air = e.on; continue; }
    if (e.k === 'score') { L.listeners = e.lis; if (!air) continue; if (e.why && e.d) L.paid[e.why] = (L.paid[e.why] || 0) + e.d; if (/^DEAD AIR/.test(e.why)) L.drains++; if (/^STAND-BY BALL/.test(e.why)) { L.standby++; if (L.standby > 1) L.drains++; } continue; }
    if (!air) continue;
    if (e.k === 'tilt') { if (e.drain) L.drains++; continue; }
    if (e.k === 'event') {
      if (/^(STILL )?ON CUE: /.test(e.title)) { L.onCueSeen++; L.hitLabels.push(e.title.replace(/^(STILL )?ON CUE: /, '')); }
      if (/^MISSED: /.test(e.title)) { L.missedSeen++; L.missedLabels.push(e.title.slice(8)); }
      if (e.title === 'OUT OF BALLS') { L.outOfBalls = true; L.drains++; }   // round 18: the drain past the stand-by cap signs the show off
      continue;
    }
    if (e.k === 'banner') {
      if (/^DARE MADE/.test(e.text)) L.dareMade = true;
      const toy = TOY_BANNER[e.text.replace(/^YOUR SHOT: .*? \u00b7 /, '')];   // round 18: a story the player's shot set off is announced as YOUR SHOT: COWBELL · THE COW IS IN THE SHOW
      if (toy === 'fire') { L.story++; L.fire++; } else if (toy && !L.toys.has(toy)) { L.toys.add(toy); L.story++; }
      const m = /^GOLD RUN (\d+)\//.exec(e.text); if (m) L.goldHits = Math.max(L.goldHits, +m[1]);
      // first show: later stand-by balls cost nothing more, the banner is all the player sees of them.
      // Later shows: every stand-by ball after the first is a STAND-BY BALL score (counted above), no DEAD AIR line
      if (/^STAND-BY \u00b7 /.test(e.text)) { L.standby++; L.drains++; }
      if (e.text === 'SHOOT AGAIN' && L.standby > 0) L.drains++;
      // round 13: the first show's stand-by ball says only ONE MORE BALL (no cost); the drain that ran out of balls was a DEAD AIR line, the later ones are not
      if (e.text === 'ONE MORE BALL' || /^LAST BALL \u00b7 THEN/.test(e.text)) { L.standby++; if (L.standby > 1) L.drains++; }
      continue;
    }
    if (e.k === 'line' && e.kind === 'adlib') L.adlibs++;
    // the gold run's steps the player was actually called to (its cards)
    if (e.k === 'cue') { const m = /^THE GOLD RUN (\d+) OF/.exec(e.label || ''); if (m) L.goldSteps = Math.max(L.goldSteps, +m[1]); }
  }
  // a ricochet ('r': the ball touched a bumper, sling or toy after the last flip) comes true but keeps the clean run; only aimed ones ('d') count as wrong shots
  for (const [, , out, via] of cueLog) {
    if (out === 'hit' || out === 'hit2') { L.clean++; if (out === 'hit2') L.both++; run++; L.bestCombo = Math.max(L.bestCombo, Math.min(5, run + 1)); }
    else if (out === 'wrong') { L.wrong++; if (via === 'd') L.wrongShots++; if (via !== 'r') run = 0; } else if (out === 'miss') { L.missed++; run = 0; }
  }
  return L;
}

/** claims in the headline and its subline, each with what must be true of the show for the paper to print it */
export const CLAIMS = [
  [/without a hitch|every knock on the mark|every one on the mark/i, 'no wrong sound and no missed cue', (L) => L.wrong === 0 && L.missed === 0],
  [/every cue answered|not one cue missed|not one cue left hanging|took every cue/i, 'no missed cue', (L) => L.missed === 0],
  [/every one on purpose/i, 'every story set loose on purpose', (L, r, g) => g.aimedStories >= L.toys.size],
  [/hardly a cue on the mark/i, 'at most a third of the cues on the mark', (L) => L.clean * 3 <= L.clean + L.wrong + L.missed],
  [/missed his cues|sound man nowhere|little else on cue|little else arrived on time|not much else happened when it should|cues lost|lost the cues|half silent|silent siren/i, 'two or more cues missed', (L) => L.missed >= 2],
  [/where the door knocks went/i, 'a knock cue missed', (L) => L.missedLabels.some(x => /KNOCK/.test(x))],
  [/siren never came/i, 'no siren cue on the mark', (L) => !L.hitLabels.some(x => /SIREN/.test(x))],
  [/phone rang late/i, 'a phone cue missed', (L) => L.missedLabels.some(x => /PHONE/.test(x))],
  [/never stopped/i, 'no dead air', (L) => L.drains === 0 && L.standby === 0],
  [/half of them into livestock|half of them by a cow or a horse/i, 'about half the answered cues were wrong sounds', (L) => L.wrong * 3 >= L.clean + L.wrong],
  [/most of them with weather or a cow|most of them dripping/i, 'more wrong sounds than clean ones', (L) => L.wrong >= L.clean],
  [/dead air/i, 'a drain on the air', (L) => L.drains > 0 || L.missed > 0],
  [/most of the cues never came up/i, 'fewer than 60% of the cues called', (L, r, g) => L.clean + L.wrong + L.missed < 0.6 * g.showCues()],
  [/(\d+) cues? went by unanswered/i, 'that many cues missed', (L, r, g, m) => L.missed === +m[1]],
  [/dead air (\d+) times?/i, 'that many drains on the air', (L, r, g, m) => L.drains === +m[1]],
  [/ran out of balls (\d+) times?/i, 'that many stand-by balls', (L, r, g, m) => L.standby === +m[1]],
  [/ran out of balls\./i, 'a stand-by ball', (L) => L.standby > 0],
  [/only (\d+) cues? answered/i, 'that many cues answered', (L, r, g, m) => L.clean + L.wrong === +m[1]],
  [/(\d+) wrong sounds? shot straight onto the air/i, 'that many aimed wrong sounds', (L, r, g, m) => L.wrongShots === +m[1]],
  [/never three clean cues in a row/i, 'no run of three clean cues', (L) => L.bestCombo < 4],
  [/only (\d+) cues? on the mark/i, 'that many cues on the mark', (L, r, g, m) => L.clean === +m[1]],
  [/only (\d+) of (\d+) cues? on the mark/i, 'that many of the show\'s cues on the mark', (L, r, g, m) => L.clean === +m[1] && g.showCues() === +m[2]],
  // round 13: the headline and its subline against the stories (a judge found "No cow, no horse, no rain." over "1 thing came true")
  [/no cow, no horse, no rain/i, 'no cow, horse or storm on the air', (L) => L.toys.size === 0],
  [/not a cow in sight/i, 'no cow on the air', (L) => !L.toys.has('cow')],
  // round 20: the subhead names the fire brigade beside a cow, horse or storm headline
  [/and the fire brigade came( twice| (three|four|five|\d+) times)?\./i, 'the fire brigade that many times', (L, r, g, m) => L.fire === (!m[1] ? 1 : /twice/.test(m[1]) ? 2 : ({ three: 3, four: 4, five: 5 })[m[2]] ?? +m[2])],
  [/only the fire brigade got loose/i, 'the fire brigade and nothing else came true', (L) => L.fire > 0 && L.toys.size === 0],
  [/station cut to the closing early/i, 'the station ran out of balls and cut to the closing', (L) => L.outOfBalls],
];
const WHY = [
  [/answer half the cues/, (L, r, g) => { const n = L.clean + L.wrong + L.missed - L.both; return !n || (L.clean + L.wrong - L.both) / n < 0.5 || n < 0.6 * g.showCues(); }],
  [/keep the dead air to (\d+)/, (L, r, g, m) => L.drains > +m[1]],
  [/at most one stand-by ball/, (L) => L.standby > 1],
  [/a wild show answers six cues/, (L) => L.clean + L.wrong - L.both < 6],
  [/a wild show takes (four|three) red ones|keep wrong shots to three/, (L) => L.wrongShots > 3],
  [/no stand-by ball/, (L) => L.standby > 0],
  [/three clean cues in a row/, (L) => L.bestCombo < 4],
  [/(four|five) cues on the mark/, (L, r, g, m) => L.clean < (m[1] === 'four' ? 4 : 5)],
  [/most of the cues on the mark/, (L, r, g) => L.clean * 2 <= g.showCues()],
];

/** every mismatch between the paper and the log, as short strings (empty: the paper is true) */
export function checkPaper(r, log, cueLog, g) {
  const P = paperText(r); const L = fromLog(log, cueLog);
  const bad = []; const num = (re, s) => { const m = re.exec(s); return m ? +m[1] : null; };
  const f = P.facts.join(' | ');
  const eq = (name, paper, logv) => { if (paper !== logv) bad.push(name + ': paper ' + paper + ', log ' + logv); };
  // round 16: a red that came true and was then answered (STILL ON CUE) is one line: a wrong sound the cast saved, in neither count above it
  const saved = num(/(\d+) wrong sounds? the cast saved/, f) ?? 0;
  eq('on the mark', num(/(\d+) cues? on the mark/, f), L.clean - L.both);
  eq('on the mark (notices)', num(/(\d+) cues? on the mark/, f) + saved, L.onCueSeen);
  eq('wrong sounds', num(/(\d+) wrong sounds? on the air/, f), L.wrong - L.both);
  eq('saved by the cast', saved, L.both);
  eq('missed', num(/(\d+) cues? missed/, f), L.missed);
  eq('missed (notices)', num(/(\d+) cues? missed/, f), L.missedSeen);
  eq('drains', num(/(\d+) drains?/, f), L.drains);
  eq('stand-by', num(/(\d+) stand-by/, f) ?? 0, L.standby);
  eq('came true', num(/(\d+) things? came true/, f), L.story);
  eq('best clean run', num(/best clean run ×(\d+)/, f), L.bestCombo);
  eq('ad-libs', num(/(\d+) ad-libs?/, f), L.adlibs);
  if (r.finale?.steps) { eq('gold run hits', num(/gold run at the close (\d+)/, f), L.goldHits); eq('gold run steps', num(/gold run at the close \d+ of (\d+)/, f), L.goldSteps); }
  eq('listeners', P.listeners, L.listeners);
  if (r.dare) eq("director's dare made", /director's dare MADE/.test(f), L.dareMade);
  if (r.twist) { const tp = /twist .*? \+([\d,]+)/.exec(f); eq('twist paid', tp ? +tp[1].replace(/,/g, '') : 0, L.paid[r.twist.name] || 0); }
  const toys = ['cow', 'horse', 'storm'].filter(t => L.toys.has(t)).join('-'); eq('ending (stories on the air)', r.ending, toys);
  eq('cut to the closing early', !!r.endedEarly, L.outOfBalls);
  // what came true, by name: the stories on the air and the fire brigade once per multiball
  const came = ['cow', 'horse', 'storm'].filter(t => L.toys.has(t)).map(t => 'the ' + t).concat(L.fire ? ['the fire brigade' + (L.fire > 1 ? ' \u00d7' + L.fire : '')] : []).join(', ');
  eq('came true (names)', (r.came || []).join(', '), came);
  // the clean ending's subline must say so when the fire brigade came true (it is a story too)
  if (L.story > 0 && L.toys.size === 0 && r.tier !== 'flop' && !/fire brigade/i.test(P.sub)) bad.push('sub says nothing came true but ' + L.story + ' did (the fire brigade)');
  // the ending's own name: a name that promises every cue needs every cue
  if (/\bevery (bell|cue|one)\b/i.test(P.name) && L.missed > 0) bad.push('ending name "' + P.name + '" with ' + L.missed + ' missed');
  const text = P.head + ' ' + P.sub;
  for (const [re, what, ok] of CLAIMS) if (re.test(text) && !ok(L, r, g, re.exec(text))) bad.push('claim "' + re.exec(text)[0] + '" needs ' + what + ' (' + r.tier + ' ' + (r.ending || 'clean') + ')');
  // round 16: the how-close numbers on the ending line match the log
  if (r.how) { const h = r.how; const c = (re, v, name) => { const m = re.exec(h); if (m && +m[1] !== v) bad.push('how ' + name + ': paper ' + m[1] + ', log ' + v); };
    c(/(?:^|; )(\d+)(?: of \d+)? on the mark/, L.clean - L.both, 'on the mark'); c(/(\d+) drains?;/, L.drains, 'drains'); c(/(\d+) stand-by/, L.standby, 'stand-by'); c(/best run \u00d7(\d+)/, L.bestCombo, 'best run'); c(/(\d+) red shots/, L.wrongShots, 'red shots'); }
  if (r.tier === 'flop' && !/^answer half|dead air/.test(r.why || '')) bad.push('a rough night for a show that only missed: ' + r.why);
  if (r.why) { const w = WHY.find(([re]) => re.test(r.why || '')); if (!w) bad.push('why: no rule for "' + r.why + '"'); else if (!w[1](L, r, g, w[0].exec(r.why))) bad.push('why "' + r.why + '" is not what held it back'); }
  return { bad, text: P };
}
