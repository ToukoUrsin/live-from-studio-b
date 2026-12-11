// Every number in the README, measured in one go and written to numbers.json (run through drun: it builds, runs the physics,
// the bot shows and a throttled browser load). node tools/make-numbers.mjs   (needs playwright: see README "Checks")
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const run = (cmd, args) => new Promise((res, rej) => { const t0 = Date.now(); const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (out += d)); p.on('close', c => (c === 0 ? res({ out, secs: (Date.now() - t0) / 1000 }) : rej(new Error(cmd + ' ' + args.join(' ') + ' exit ' + c + '\n' + out.slice(-2000))))); });
const pool = async (jobs, n) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const LATER = JSON.stringify({ game: { firstShow: false, skipReh: true } });
// the voices first (Chromium decodes every line), then the bot shows that use their onsets; the credits card reads src/data/proof.json,
// written before the build so the site shows these same numbers
await run('node', ['tools/voice-proof.mjs']);
await pool([
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '2']),
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '1']),
  () => run('node', ['tools/show-sim.mjs', '8', 'aim', 'both', '-', 'every']),
  // round 12: the same bots in a later show of the session (no rehearsal, no first-show help): AGAIN, or an episode played before
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '2', '-', LATER]),
  () => run('node', ['tools/show-sim.mjs', '24', 'all', '1', '-', LATER]),
  // round 14: a jittery human in a first show, with the moments that would feel unfair logged per show
  () => run('node', ['tools/show-sim.mjs', '24', 'human', 'both']),
], 6);
const vp = J('test-out/voice-proof.json');
const simAll = [J('test-out/show-sim-all-2.json'), J('test-out/show-sim-all-1.json')];
const runsAll = ['flail', 'dumb', 'track', 'curious', 'aim', 'chaos'].flatMap(b => [1, 2].map(e => J('test-out/runs-' + b + '-ep' + e + '.json'))).flat();
const qs = a => { const s = [...a].sort((x, y) => x - y); const at = p => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3); return { n: s.length, med: at(0.5), p95: at(0.95), max: +s[s.length - 1].toFixed(3) }; };
const voice = {
  note: 'cover: audio-clock seconds from a wrong-target hit to the first audible sample (|x| > 0.02) of the cast cover line, over every wrong hit with a cover in the director-cut bot shows (the onsets are decoded in Chromium by tools/voice-proof.mjs). highlight: seconds between the lit caption word and the same word in ElevenLabs Scribe word times of the same file, |error|, on lines where both agree on every word; even = words spread evenly over the clip',
  cover: { ...qs(runsAll.flatMap(r => r.cover || [])), shows: runsAll.length },
  highlight: vp.highlight, lines: vp.lines, leadFromSpeechStart: vp.leadFromSpeechStart, waveformCheck: vp.waveformCheck,
};
fs.writeFileSync('src/data/proof.json', JSON.stringify({ voice: { cover: voice.cover, highlight: { words: vp.highlight.words, timestamps: vp.highlight.timestamps, even: vp.highlight.even }, lines: vp.lines } }) + '\n');
await run('npm', ['run', 'build']);
await pool([
  () => run('node', ['tools/sim-test.mjs', '10000']),
  () => run('node', ['tools/stuck-scan.mjs']),
  () => run('node', ['tools/stuck-scan.mjs', '{"post":1}']),
], 3);
await run('node', ['tools/load-test.mjs', 'site', '10', '40', '45']);
const sim = J('test-out/sim-report.json'); const load = J('test-out/load-test.json');
const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } }; walk('site');
const size = (re) => files.filter(f => re.test(f)).reduce((s, f) => s + fs.statSync(f).size, 0);
const js = files.filter(f => /\.js$/.test(f)); const kb = b => Math.round(b / 1024);
const bots = (f, keys) => { const o = J(f); return Object.fromEntries(Object.entries(o).filter(([k]) => !keys || keys.some(x => k.startsWith(x))).map(([k, v]) => [k, {
  shows: v.shows, ballLifeSecs: v.ballLife, onAirSecs: v.airSecs, naturalSignOff: +v.naturalEnd.toFixed(3), tiers: v.tiers, endings: v.endings, headlines: v.headlines,
  listeners: v.listeners, perShow: { clean: v.clean.med, wrong: v.wrong.med, missed: v.missed.med, thingsCameTrue: v.stories.med, storiesOnPurpose: v.aimed.med, standByBalls: v.standby.med, drainsOnAir: v.airDrains.med }, showSecs: v.showSecs, coverMs: v.coverMs, finaleSecs: v.finaleSecs, finaleReached: v.finaleReached, finaleGoldRunHits: v.finaleHits, finaleGoldRunSteps: v.finaleSteps, finaleToys: v.finaleToys, rehearsalCowAtSecs: v.demoAt, rehearsalSecs: v.airAt, closingSharePct: v.wizShare, listenersBySource: v.lisBy, ballSearches: v.ballSearches, postKicks: v.postKicks, cueHitSecs: v.cueHitSecs, missingAudio: v.missingAudio, funAudit: v.fun, combosPerShow: v.combos, outlaneSavesPerShow: v.outlaneSaves, footstepsAwardsPerShow: v.footsteps, footstepSaveRelightsPerShow: v.stepRelights, windMachineTurnsPerShow: v.spins, spinnerSoundsPerShow: v.spinSounds, spinnerSoundsPeakPerSec: v.spinSoundsPeakPerSec, spinnerTurnsPeakPerSec: v.spinTurnsPeakPerSec, daresMadeShare: v.daresMade, daresMadeOfSet: v.dares, twistShare: v.twistRate, twists: v.twists, paperCheck: v.paper ? { checked: v.paper.checked, untrue: v.paper.untrue } : null, storyShows: v.flagShows, storyShowsShare: +(v.flagShows / v.shows).toFixed(3), redRattlesPerShow: v.rattles.med, multiballShows: v.mbShows, longestSilenceSecs: v.silentMax, longestVoiceGapSecs: v.silentVoice, comesTruePerShow: v.comesTrue, comesTrueGapSecs: v.comesTrueGap, aimedShotsAtRed: v.aimShots, celebrated: (v.tiers.great || 0) + (v.tiers.wild || 0) }])); };
const numbers = {
  generated: new Date().toISOString(), tool: 'tools/make-numbers.mjs',
  build: { jsKB: kb(js.reduce((s, f) => s + fs.statSync(f).size, 0)), jsGzipKB: kb(js.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(f)).length, 0)), audioKB: kb(size(/\.mp3$/)), siteKB: kb(size(/./)), files: files.length },
  tunnelTest: sim.tunnelling,
  aimTable: { reachable: Object.keys(sim.aim.reach || {}).length, unreachable: sim.aim.unreachable, noTenMsWindow: sim.aim.notAimable },
  stuckScan: { postDown: J('test-out/stuck-scan-base.json'), postUp: J('test-out/stuck-scan-post.json') },
  bots: {
    note: 'show-sim: the real game rules and script, stubbed audio with real clip lengths, five balls then stand-by balls (every show reaches the sign-off). flail = random flailing (presses at random moments, more often while a ball is low, never timed to it), dumb = a late beginner (watches the ball, flips 70-150 ms late, sometimes 300 ms), track = flips as the ball reaches a flipper (30-80 ms) but never cradles or aims (a decent first-timer), curious = track, but on about a third of the cues with a lit red whose story is not on yet it catches the ball and aims at the red, aim = catches and aims at the called target, chaos = aims at lit temptations whose story is not on yet, else the cue. funAudit (round 10): the first 180 game-seconds of each show, deadSecs = seconds with no hit, no live cue and no line playing; quiet = the same without counting lines (no hit, lane or live cue); byState = where the quiet seconds were (between balls, plunger lane, ball low or high on the table, multiball); combosPerShow = named combos per show (QUICK DRAW, BACK TO BACK, ROUND TRIP; the bots launch blind, so no SKILL SHOT). outlaneSavesPerShow = outlane SAVE kickers fired; footstepsAwardsPerShow = FOOTSTEPS awards (every stepGoal rollover passes); footstepSaveRelightsPerShow = those that relit an unlit SAVE; windMachineTurnsPerShow = spinner turns; spinnerSounds = whirs and slow-turn ticks the spinner starts (round 11; before it, one tick per turn), PeakPerSec = the most starting in any one second; daresMadeShare = shows whose director\'s dare was made, daresMadeOfSet = [made, set] per dare; twistShare = shows that reached the twist call, twists = per twist: shows, listeners it paid in total, targets found in total. Round 13: storyShows = shows where a lit red came true (the cow, the storm, the horse, the coconuts...: a lit red comes true on one aimed shot: a ball held on a raised flipper for 0.3 s or more, flipped within 1.5 s of letting it go, a flip slower than 1.5 m/s at the ball, the hit inside 2 s of the flip with nothing but rubber touched on the way; any other hit only rattles it); longestSilenceSecs = per show, the longest stretch on the air with no voice and no music (the director whispers "stand by" after 5.5 s of quiet); longestVoiceGapSecs = the same counting only voices; comesTruePerShow = reds that came true plus multiball; comesTrueGapSecs = seconds between those, from the start of the broadcast; aimedShotsAtRed = the bot\'s cradle-and-flip shots at a lit red on the air: attempts, rate = share that came true, rateWhenHit = share that came true when the ball reached the red; redRattlesPerShow = stray hits that rattled a lit red; multiballShows = shows with fire-truck multiball; celebrated = great + wild endings; laterShows = the same bots in a later show of the session (no rehearsal, no first-show help; round 14: 3 s more on the cue clock and 6 drains per 10 cues). Round 14: human = a jittery human in a first show (flip timing ±0.1 s, a 250 ms look before it tries a catch, 0.75 s on the flipper before an aimed shot, a double flip about one time in seven, a lit red tempts it on about a third of the cues); humanFeel.moments counts, over those shows, the moments that would feel unfair or confusing: strayRattle = a stray hit rattles a lit red, aimedAtCueSetOffRed = a red sets off within 3 s of an aimed shot at the called cue, hitJustAfterClockRanOut = the cue\'s target hit within 1.5 s after the cue missed, bannerFlood = 5 or more banners within 10 s, drainSoonAfterLaunch = a ball lost within 6 s of its launch, drainJustAfterSaveEnded = a ball lost within 2.5 s after its ball save ran out, drainDuringCue = a ball lost while a cue is lit, drainRightAfterAimedFlip = a ball lost within 2.5 s of an aimed flip (a lost ball is a counted drain, not a saved one), aimedAtRedOnlyRattled = an aimed shot at a lit red that only rattled it',
    directorsCut: { ...bots('test-out/show-sim-all-2.json'), ...bots('test-out/show-sim-all-1.json') },
    everyLine: bots('test-out/show-sim-aim-both-every.json'),
    laterShows: { ...bots('test-out/show-sim-all-2-later.json'), ...bots('test-out/show-sim-all-1-later.json') },
    humanFeel: Object.fromEntries([1, 2].map(e => { const R = J('test-out/runs-human-ep' + e + '.json'); const c = {}; for (const r of R) for (const x of r.od || []) { const k = (c[x.k] ||= { count: 0, shows: new Set() }); k.count++; k.shows.add(r.seed); } return ['ep' + e, { shows: R.length, tiers: R.reduce((t, r) => ((t[r.tier] = (t[r.tier] || 0) + 1), t), {}), moments: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { count: v.count, shows: v.shows.size }])) }]; })),
  },
  voice,
  load: { mbit: load.mbit, rttMs: load.rttMs, runs: load.runs },
};
fs.writeFileSync('numbers.json', JSON.stringify(numbers, null, 1) + '\n');
console.log(JSON.stringify({ build: numbers.build, tunnel: numbers.tunnelTest, stuck: [numbers.stuckScan.postDown.stuck, numbers.stuckScan.postUp.stuck] }));
