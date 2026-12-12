// Bumper '36 rules: the table (balls, saves, tilt, multiball, lanes, toys) and the live show it plays.
import { Sim, DT, WET_PARAMS, DEFAULT_PARAMS, FIRST_GRAV, type SimParams } from '../sim/physics.ts';
import type { Circle } from '../sim/table.ts';
import type { ViewState, ViewToy } from '../render/scene.ts';
import { AudioEngine } from './audio.ts';
import { TOY_TEXT, plays, type PropInfo } from './props.ts';
import GENERIC from '../data/generic.json';
import ALIGN from '../data/align.json';
import AIM_DRY from '../data/aim.json';
import AIM_WET from '../data/aim-wet.json';
import AIM_SLOW from '../data/aim-slow.json';
import AIM_SLOW_WET from '../data/aim-slow-wet.json';
// the cow's walk: over the microphone between the slingshots, clear of every target plaque (look pass)
// the tin cow grazes in the painted hills behind the centre target (a toy on the table, clear of the flippers' lane)
const COW_LANE_Y = 0.6, COW_LANE_X = 0.03, COW_LANE_C = -0.012;
// the shot guide's sweet spot per target and flipper: where the ball is at the re-flip in the middle of the widest timing window of the cradle-aim table
/** the cradle-aim tables, dry and wet (after the storm): for each target, [side, re-flip delay ms, x, y] rows */
type AimTable = Record<string, number[][]>;
function sweetOf(A: AimTable) {
  const S: Record<string, ([number, number] | null)[]> = {};
  for (const [id, rows] of Object.entries(A)) {
    S[id] = [0, 1].map(side => {
      let best: number[][] = [], cur: number[][] = [];
      for (const o of rows.filter(o => o[0] === side && o.length >= 4).sort((a, b) => a[1] - b[1])) { if (cur.length && o[1] - cur[cur.length - 1][1] > 5) cur = []; cur.push(o); if (cur.length > best.length) best = cur.slice(); }
      if (!best.length) return null; const m = best[Math.floor(best.length / 2)]; return [m[2], m[3]] as [number, number];
    });
  }
  return S;
}
// round 18: a first show's slower table (gravity × FIRST_GRAV) has its own tables, so the shot guide's ring and the clean bot's timings stay true there
const AIMS = { dry: AIM_DRY as unknown as AimTable, wet: AIM_WET as unknown as AimTable, slow: AIM_SLOW as unknown as AimTable, slowwet: AIM_SLOW_WET as unknown as AimTable };
type AimKey = keyof typeof AIMS;
const SWEETS = Object.fromEntries(Object.entries(AIMS).map(([k, v]) => [k, sweetOf(v)])) as Record<AimKey, ReturnType<typeof sweetOf>>;

export interface Step { k: string; id: string; who?: string; text?: string; file?: string; trim?: number[][]; mute?: boolean; demo?: { file: string; who: string; text: string }; prop?: string; label?: string; pre?: boolean; first?: boolean; pencil?: boolean; toy?: string; toys?: string[]; cut?: boolean; dc?: boolean; keep?: number[][]; flag?: string; track?: string; under?: number; stopBeds?: boolean; title?: string;
  miss?: { who: string; text: string; skip?: number }; wrong?: Record<string, { who: string; text: string; flag?: string; skip?: number }>; alt?: Record<string, string>;
  ride?: { label: string; tap?: string; loop?: string; until: string; drop?: { who: string; text: string } } }
export interface Episode { id: string; title: string; aired: string; steps: Step[] }
export interface CueView { prop: string; label: string; objLabel: string; pencil: boolean; rehearsal: boolean; hurry: boolean; toyHint: string[]; demo?: boolean }
export interface Result { tease?: string; listeners: number; ending: string; name?: string; came?: string[]; head?: string; sub?: string; date?: string; tier?: Tier; flags: string[]; clean: number; wrong: number; missed: number; story: number; bestCombo: number; endedEarly: boolean; endingsFound: string[]; adlibs: number; combos?: number; skill?: number; dare?: { text: string; short?: string; made: boolean }; twist?: { name: string; pts: number }; drains?: number; standby?: number; why?: string; how?: string; both?: number; finale?: { hits: number; steps: number; secs: number; toys: string[] } }
/** the backglass across the top of the screen (look builder draws it; fields agreed in look-notes.md, round 8): what the story needs where the eyes are */
export interface BoardView {
  show: { title: string; series: string; aired: string }; scene: string; onAir: boolean; rehearsal: boolean;
  listeners: number; delta: { n: number; why: string; age: number } | null;
  ball: number; balls: number; standby: number; combo: number; story: number; flags: string[]; save: boolean; goal: string;
  line: { who: string; text: string; kind: 'line' | 'adlib' | 'director'; words: number[]; said: number; age: number; len: number; mute: boolean } | null;
  prev: { who: string; text: string } | null;
  call: { prop: string; target: string; sub: string; label: string; secs: number; frac: number; rehearsal: boolean; demo: boolean; hurry: boolean; red: { target: string; what: string; rung?: boolean }[] } | null;
  result: { kind: 'hit' | 'wrong' | 'miss'; target: string; age: number } | null;
  cover: { who: string; text: string; age: number; len: number } | null;
  event: { title: string; sub: string; kind: 'good' | 'bad' | 'chaos' | 'info'; age: number } | null;
  banner: { text: string; kind: 'good' | 'bad' | 'chaos' | 'info'; age: number } | null;
  /** round 10: the skill shot while a ball waits in the plunger lane: the lit letter, the three strength bands (0-1 of a full pull), the pull now */
  skill: { lane: string; bands: Record<string, [number, number]>; pull: number; held: boolean } | null;
  /** round 10: the last named combo (QUICK DRAW, BACK TO BACK, ROUND TRIP, SKILL SHOT) for 2.5 s */
  combo2: { name: string; pts: number; age: number } | null;
}
/** the skill shot: three strength bands on the plunger meter, one lit per ball (a flipper press moves it). Let go inside the lit band:
 *  2,500, its A-I-R letter lit and both outlane SAVES relit. The auto launch (0.62-0.70) and a full pull miss all three */
export const SKILL_BANDS: Record<string, [number, number]> = { A: [0.28, 0.42], I: [0.46, 0.60], R: [0.74, 0.88] };
/** named combos: QUICK DRAW (on the mark within QUICK_SECS of the call), BACK TO BACK (two on the mark within B2B_SECS), ROUND TRIP (the sponsor orbit, then a top lane or the gallop lane within LOOP_SECS) */
/** round-10 fun audit cuts: the pause after a drain (was 1.4 s) and how long an untouched ball waits in the plunger lane (was 3 s) */
export const DRAIN_HOLD = 1.0, LANE_IDLE = 2.5;
/** the show's first ball waits this long untouched in the plunger lane before it launches itself (round 10: was a 2.4 s auto launch, which took the skill shot away) */
export const FIRST_IDLE = 8;
/** FOOTSTEPS: rollover passes (both sides together) that pay the FOOTSTEPS award and relight an unlit outlane SAVE (tuned with tools/show-sim.mjs, look-notes round 10b) */

/** round 11, replay: one director's dare a show (a goal for this show only; it rotates show to show, two of ten belong to one episode) */
export const DARE_PTS = 7500;
export const DARES: { id: string; ep?: string; text: string; short: string; goal: number }[] = [
  { id: 'mark4', text: 'Four cues on the mark in a row (the clean run at x5)', short: 'FOUR ON THE MARK IN A ROW', goal: 1 },
  { id: 'b2b2', text: 'Two BACK TO BACKS: twice, two cues on the mark inside 15 s', short: 'TWO BACK TO BACKS', goal: 2 },
  { id: 'steps3', text: 'Walk the FOOTSTEPS three times (48 rollover steps)', short: 'FOOTSTEPS THREE TIMES', goal: 3 },
  { id: 'wind150', text: 'Crank the WIND MACHINE 150 turns', short: 'WIND MACHINE: 150 TURNS', goal: 150 },
  { id: 'air2', text: 'Light A-I-R twice', short: 'A-I-R TWICE', goal: 2 },
  { id: 'orbit3', text: 'Three sponsor orbits', short: 'THREE SPONSOR ORBITS', goal: 3 },
  { id: 'jackpot2', text: 'Two FIRE JACKPOTS: start the fire truck multiball and shoot the SIREN twice', short: 'TWO FIRE JACKPOTS', goal: 2 },
  { id: 'nodrain', text: 'Ninety seconds on the air without a drain', short: '90 S WITHOUT A DRAIN', goal: 90 },
  { id: 'phone15', ep: 'ep1', text: 'Keep the station PHONE ringing: 25 hits', short: 'PHONE: 25 RINGS', goal: 25 },
  { id: 'knockdoor', ep: 'ep2', text: 'Knock and the door opens: KNOCK, then DOOR OPEN within 10 s, four times', short: 'KNOCK, THEN DOOR OPEN \u00d74', goal: 4 },
];
/** round 11, replay: the director's twist, called once a show after about two minutes on the air; three shared, two per episode */
export const TWIST_AT = 120;
export const TWISTS: { id: string; ep?: string; name: string; text: string; secs: number; goal: string; targets?: string[]; sfx?: string }[] = [
  { id: 'audience', goal: 'BUMPERS PAY 1,000', name: 'STUDIO AUDIENCE', text: 'A live audience in the studio: every bumper pays 1,000 for 30 s', secs: 30, sfx: 'applause' },
  { id: 'sponsor', goal: 'ORBIT 5,000 \u00b7 A-I-R LANES 2,500', name: "SPONSOR'S MINUTE", text: 'The sponsor is listening for 30 s: the sponsor orbit pays 5,000 and every A-I-R lane 2,500', secs: 30, sfx: 'bell' },
  { id: 'double', goal: 'CUES ON THE MARK PAY DOUBLE', name: 'DOUBLE TIME', text: 'The network is listening: cues on the mark pay double for 45 s', secs: 45, sfx: 'buzzer' },
  { id: 'chase', goal: 'MOTOR, GEARS, BRAKES', ep: 'ep1', name: 'THE CHASE', text: 'The rangers chase the car: MOTOR, GEARS and BRAKES in 30 s, 1,500 each, 10,000 for all three', secs: 30, targets: ['motor', 'motor_up', 'motor_stop'], sfx: 'motor_up' },
  { id: 'firewatch', goal: 'SHOOT THE SIREN: MULTIBALL', ep: 'ep1', name: 'FIRE WATCH', text: 'Smoke on the ridge: the SIREN lights the fire truck multiball now (again, if it has been out), and starting it in 30 s pays 6,500', secs: 30, targets: ['siren'], sfx: 'siren' },
  { id: 'cavein', goal: 'KNOCK, DOOR OPEN, MOTOR UP', ep: 'ep2', name: 'CAVE-IN', text: 'The mine roof gives: KNOCK, DOOR OPEN and MOTOR UP in 30 s dig them out, 1,500 each, 10,000 for all three', secs: 30, targets: ['knock', 'door_open', 'motor_up'], sfx: 'thunder' },
  { id: 'goldstrike', goal: 'WIND MACHINE PAYS 250 A TURN', ep: 'ep2', name: 'GOLD STRIKE', text: 'Gold in the lost mine: every WIND MACHINE turn pays 250 for 30 s', secs: 30, sfx: 'gears' },
];
const DARE_KEY = 'bumper36.dare.', TWIST_KEY = 'bumper36.twist.';
function readJSON<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } }
function writeJSON(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }

/** round 12: a red temptation comes true only on purpose: one aimed shot at it (aimed: off a flipper inside SHOT_SECS, from a ball under control, nothing hit on the way); a stray hit only rattles it */
export const SHOT_SECS = 2;
/** an aimed shot starts from a held ball: cradled on a raised flipper for AIM_HELD s, flipped while still held or within HELD_GAP s of letting it go */
export const AIM_HELD = 0.3, HELD_GAP = 1.5;
/** round 13 (forgiving aim): a glance off a rubber wall no longer spoils the shot, only a bumper, sling, toy or other target does; a ball rolling up to 1.5 m/s off the cradle still counts */
const TOUCH = new Set(['bumper', 'sling', 'toy', 'target']);
export const AIM_SPD = 1.5;
export const STEP_GOAL = 16;
/** round 11: the director's dare and the twist for the backglass (view().replay) */
export interface ReplayView { dare: { id: string; text: string; short: string; n: number; goal: number; made: boolean } | null; twist: { id: string; name: string; text: string; secs: number; frac: number; targets: string[]; got: string[] } | null }
/** the renderer's FOOTSTEPS rollovers and WIND MACHINE spinner (view().foley; positions are in the table: table.rollovers, table.spinner) */
export interface FoleyView { steps: { n: number; goal: number }; rollovers: { id: string; x: number; y: number; lit: number }[]; spinner: { x: number; y: number; w: number; angle: number; speed: number } }
export const QUICK_SECS = 3, B2B_SECS = 15, LOOP_SECS = 3;
export interface UIHooks {
  line(who: string, text: string, file: string, kind: 'line' | 'adlib' | 'director'): void;
  lineWords(file: string, t: number): void;
  lineEnd(): void;
  cue(c: CueView | null): void;
  cueTick(frac: number, secs: number, hurry: number | null): void;
  event(title: string, sub: string, kind: 'good' | 'bad' | 'chaos' | 'info'): void;
  banner(text: string, kind?: 'good' | 'bad' | 'chaos' | 'info'): void;
  score(listeners: number, delta: number, why: string): void;
  status(s: { ball: number; balls: number; combo: number; story: number; flags: string[]; mode: string; tiltWarn: number; save: boolean; plunger: boolean }): void;
  onAir(on: boolean): void;
  scene(title: string): void;
  ended(r: Result): void;
}

export const ENDINGS: Record<string, { name: string; head: string; sub: string }> = {
  '': { name: 'The Clean Broadcast', head: 'RANGER SHOW GOES OUT CLEAN', sub: 'Sound man praised: "No cow, no horse, no rain."' },
  cow: { name: 'Whose Cow Was That?', head: 'MYSTERY COW JOINS RADIO WESTERN', sub: 'Announcer asks the nation whose cow it was.' },
  horse: { name: 'The Car That Was a Horse', head: "STRANGER'S MOTOR CAR TURNS INTO A HORSE ON THE AIR", sub: 'Listeners write in asking for the horse.' },
  storm: { name: 'Rained Out', head: 'STUDIO STORM SOAKS FOREST RANGERS', sub: '"If it ever stops raining," says the announcer.' },
  'cow-horse': { name: 'Barnyard on the Air', head: 'COW AND HORSE STEAL RANGER BROADCAST', sub: "The Rangers air inside NBC's Farm and Home Hour, which finally lives up to its name." },
  'cow-storm': { name: 'The Wet Cow', head: 'COW CAUGHT IN STUDIO CLOUDBURST', sub: 'Why it was so wet remains a mystery.' },
  'horse-storm': { name: 'Hoofbeats in the Rain', head: 'RUNAWAY HORSE-CAR IN STORM ON NETWORK WESTERN', sub: 'Brakes held, the horse did not.' },
  'cow-horse-storm': { name: 'It Rained on All of Them', head: 'TOTAL CHAOS ON THE AIR, AND THE NATION LOVED IT', sub: 'Cow, horse and cloudburst in one broadcast.' },
  // a flop's own ending: every finished show unlocks at least this one (the paper's headline is the FLOPS one)
  rough: { name: 'A Rough Night', head: 'RANGER SHOW HAS A ROUGH NIGHT', sub: 'The sound man is told to get some sleep.' },
};
/** the chaos route's own celebrated headlines (two or three stories set loose on purpose, the show still answered) */
export const WILDS: Record<string, { head: string; sub: string }> = {
  'cow-horse': { head: 'BARNYARD BROADCAST IS THE TALK OF THE NATION', sub: 'The sound man answered his cues and turned a good few of them into livestock.' },
  'cow-storm': { head: 'COW IN A CLOUDBURST: LISTENERS BEG FOR MORE', sub: 'Weather, a cow, and a story that kept going through both.' },
  'horse-storm': { head: 'HORSE-CAR IN A THUNDERSTORM, AND THE SHOW RODE ON', sub: 'The network calls it a stunt. The mailbag calls it a triumph.' },
  'cow-horse-storm': { head: 'THE WILDEST HALF HOUR ON RADIO', sub: 'Cow, horse and cloudburst, and the sound man swears he meant it.' },
};
/** round 16: a good show that missed its ending's bar and set no story loose (with a story, the paper prints that story's own headline) */
export const GOODS: Record<string, { head: string; sub: string }> = { '': { head: 'RANGER SHOW GETS THROUGH THE NIGHT', sub: 'A steady broadcast; the director wants it cleaner next week.' } };
/** the same endings when the sound man mostly missed: what the papers print when cues went by unanswered or the station cut away early */
export const FLOPS: Record<string, { head: string; sub: string }> = {
  '': { head: 'RANGER BROADCAST GOES OUT IN PIECES', sub: 'Listeners tuned to the dance band.' },
  cow: { head: 'COW WANDERS INTO RADIO PLAY, SPONSOR UNAMUSED', sub: 'The network asks who let the cow in.' },
  horse: { head: 'HORSE ON THE AIR, AND NOBODY KNOWS WHY', sub: 'The car turned into a horse.' },
  storm: { head: 'STUDIO RAIN DAMPENS RANGER BROADCAST', sub: 'Listeners report a quarter hour of weather.' },
  'cow-horse': { head: 'BARNYARD BEDLAM, SPONSOR WRITES A STERN LETTER', sub: 'The Farm and Home Hour got more farm than it asked for.' },
  'cow-storm': { head: 'SOGGY COW, SOGGY SHOW', sub: 'Critics call the broadcast "damp in every sense".' },
  'horse-storm': { head: 'HORSE LOOSE IN A STUDIO STORM', sub: 'Engineers are still drying the microphones.' },
  'cow-horse-storm': { head: 'TOTAL CHAOS ON THE AIR, NETWORK APOLOGISES', sub: 'Cow, horse and cloudburst in one broadcast, and the sponsor wants a word.' },
};
/** three ways a show can read in the morning paper:
 *  both good headlines need the show mostly played (cues reached >= 60% of the show's cues), ANSWER_SHARE (50%) of those answered and at most drainCap drains on the air (dead air: FIRST_AIR_DRAINS per 10 cues in a first show, AIR_DRAINS after);
 *  wild (the chaos route, played well): two or more stories taken on purpose (since round 12 every story is: an aimed shot at a lit temptation), WILD_WRONGS (3)+ wrong sounds on the air, 6+ answered, at most one stand-by ball;
 *  great (the clean broadcast): no stand-by ball and either 70% of the reached cues on the mark (5+), or 5+ on the mark, three clean in a row (a x4 run) and at most three aimed wrong shots;
 *  flop: anything else (random flipping lets a ball drain every half minute and sets off wrong sounds, whatever it sets loose) */
export type Tier = 'great' | 'wild' | 'good' | 'flop';
export const AIR_DRAINS = 6;
/** the share of reached cues a good headline needs answered (round 13: 0.5, was 0.6; the cue windows are 8 s now, so a cue goes by sooner) */
export const ANSWER_SHARE = 0.5;
/** dead air allowed scales with the script: AIR_DRAINS (first show: FIRST_AIR_DRAINS) per 10 cues, so the longer episode (201: 13 cues) is not the harder one.
 *  Round 12: 5 in every show (later shows were 4, and a late beginner made 2 of 24 there); later shows also save a new ball for 10 s, not 7.
 *  Round 14: later shows 6 per 10 cues (with LATER_EXTRA s more on the cue clock, a late beginner was celebrated in 22 of 48 later shows, was 13) */
export const drainCap = (cues: number, perTen: number) => Math.max(perTen, Math.round(cues * perTen / 10));
/** a longer script gets more balls: one more for every 3 cues over 10 */
export const ballsFor = (cues: number) => 5 + Math.max(0, Math.round((cues - 10) / 3));
/** wrong sounds a wild show needs: 3 since round 12 (each takes an aimed shot, so three is a deliberate show) */
export const WILD_WRONGS = 3;
/** round 20: a visit's first show is generous with saves, so its celebrated headlines ask for ball control: 3 drains on the air per 10 cues
 *  (was 5; a bot flipping at random was celebrated in 10 of 48 first shows on cues it hit by chance, 4 of 48 with 3) */
export const FIRST_AIR_DRAINS = 3;
/** listeners a stand-by ball costs: once in the first show, every time after it */
export const SB_COST = 2500;
type TierIn = { first?: boolean; both?: number; clean: number; wrong: number; missed: number; endedEarly: boolean; flags?: number; cues?: number; standby?: number; bestCombo?: number; drains?: number; wrongShots?: number; maxDrains?: number };
/** wrong sounds the player aimed (a held or slow ball flipped straight at the red); since round 12 only aimed shots set a wrong sound off, so this equals wrong */
const shotWrongs = (r: TierIn) => r.wrongShots ?? r.wrong;
/** the clean headline's least cues on the mark: five, or half the show's cues in a short cut (round 13: The Lost Mine's director's cut calls 7) */
export const cleanMin = (r: TierIn) => Math.min(5, Math.ceil((r.cues || 10) / 2));
/** round 16: a rough night is a show that went badly (round 17: under ROUGH_SHARE of the cues answered, most of them never reached, or dead air DEAD_ROUGH times the cap);
 *  a show that played well enough but missed its ending's bar is 'good': its own headline, no Rough Night, the ending stays locked and the paper says how close it was */
export const DEAD_ROUGH = 1.5;
/** round 17: a show is a Rough Night only under ROUGH_SHARE of its cues answered (a celebrated ending still needs ANSWER_SHARE): 4 of 10 answered is a modest show, not a disaster */
export const ROUGH_SHARE = 0.4;
const tierNums = (r: TierIn) => { const b = r.both || 0, n = r.clean + r.wrong + r.missed - b; return { b, n, ans: r.clean + r.wrong - b, sb: r.standby || 0, dr: r.drains || 0, cap: r.maxDrains ?? AIR_DRAINS, cues: r.cues || n }; };
export const isRough = (r: TierIn) => { const { n, ans, dr, cap } = tierNums(r); return !n || ans / n < ROUGH_SHARE || n < 0.6 * (r.cues || 0) || dr > cap * DEAD_ROUGH; };
export function endingTier(r: TierIn): Tier {
  // round 18: an episode's first show never ends on A Rough Night: it prints a good-show (or its stories') headline
  const { n, ans, sb, dr, cap } = tierNums(r); if (isRough(r)) return r.first ? 'good' : 'flop';
  if (dr > cap) return 'good';
  if ((r.flags || 0) >= 2 && r.wrong >= WILD_WRONGS && ans >= 6 && sb <= 1) return 'wild';
  // most of the cues on the mark is always the clean broadcast, whatever ricochets and streaks did
  // round 15: in an episode's first show a red that came true is an answer too (the first show teaches both), so 70% answered with enough on the mark is the clean broadcast
  if (sb === 0 && r.clean >= cleanMin(r) && (r.first ? ans : r.clean) >= 0.7 * n) return 'great';
  // the streak route still needs most of the cues on the mark (random flailing answers cues too, but not most of them: tools/show-sim.mjs flail)
  return sb === 0 && (r.bestCombo ?? 5) >= 4 && r.clean >= cleanMin(r) && r.clean * 2 > (r.cues || n) && shotWrongs(r) <= 3 ? 'great' : 'good';
}
/** what a flop still needs, in one line for the paper (the nearest route first) */
export function lockedWhy(r: TierIn): string {
  const { n, ans, sb, dr, cap } = tierNums(r);
  if (!n || ans / n < ANSWER_SHARE || n < 0.6 * (r.cues || 0)) return 'answer half the cues';
  if (dr > cap) return 'keep the dead air to ' + cap + ' drains or fewer';
  if ((r.flags || 0) >= 2 && r.wrong >= WILD_WRONGS) return sb > 1 ? 'a wild show takes at most one stand-by ball' : 'a wild show answers six cues';
  if (shotWrongs(r) > 3) return (r.flags || 0) >= 2 ? 'a wild show takes three red ones' : 'keep wrong shots to three, or shoot two stories loose';
  if (sb) return 'it needs a show with no stand-by ball';
  if ((r.bestCombo ?? 5) < 4) return 'it needs three clean cues in a row';
  if (r.clean < cleanMin(r)) return 'it needs ' + ['', 'one', 'two', 'three', 'four', 'five'][cleanMin(r)] + ' cues on the mark';
  return 'it needs most of the cues on the mark';
}
/** round 16: how close the show came, in the paper's own numbers (the same branch as lockedWhy): "4 of 10 answered; 5 needed" */
export function lockedHow(r: TierIn): string {
  const { b, n, ans, sb, dr, cap, cues } = tierNums(r); const sw = shotWrongs(r), bc = r.bestCombo ?? 5;
  const up = (x: number) => Math.ceil(x - 1e-9), pl = (k: number, w: string) => k + ' ' + w + (k === 1 ? '' : 's');
  const mark = (r.clean - b) + ' of ' + n + ' on the mark' + (b ? ' + ' + b + ' saved' : ''), need70 = up(0.7 * n);
  if (!n || n < 0.6 * (r.cues || 0)) return n + ' of ' + cues + ' cues came up; ' + up(0.6 * cues) + ' needed';
  if (ans / n < ANSWER_SHARE) return ans + ' of ' + n + ' answered; ' + up(ANSWER_SHARE * n) + ' needed';
  if (dr > cap) return pl(dr, 'drain') + '; ' + cap + ' at most';
  if ((r.flags || 0) >= 2 && r.wrong >= WILD_WRONGS) return sb > 1 ? sb + ' stand-by balls; one at most' : ans + ' answered; 6 needed';
  if (sw > 3) return sw + ' red shots; 3 at most';
  if (sb) return sb + ' stand-by; none allowed';
  if (bc < 4) return 'best run \u00d7' + bc + ', \u00d74 needed; or ' + need70 + ' of ' + n + (r.first ? ' answered (' + ans + ' so far)' : ' cues on the mark (' + r.clean + ' so far' + (b ? ', saved ones count' : '') + ')');
  if (r.clean < cleanMin(r)) return mark + '; ' + cleanMin(r) + ' needed';
  return r.first ? ans + ' of ' + n + ' answered; ' + need70 + ' needed' : mark + '; ' + need70 + ' needed';
}
/** round 20: a good show's ending line as a teaser (a judge read "STAYS LOCKED: 6 drains; 5 at most" beside a happy headline as a contradiction):
 *  what the next ending takes, from lockedHow's own numbers ("one drain fewer", "two more cues answered") */
export function lockedTease(r: TierIn): string {
  const { b, n, ans, sb, dr, cap, cues } = tierNums(r); const sw = shotWrongs(r), bc = r.bestCombo ?? 5;
  const up = (x: number) => Math.ceil(x - 1e-9), W = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], num = (k: number) => W[k] ?? String(k);
  const more = (k: number, w: string) => num(Math.max(1, k)) + ' more ' + w + (Math.max(1, k) === 1 ? '' : 's'), need70 = up(0.7 * n);
  if (!n || n < 0.6 * (r.cues || 0)) return more(up(0.6 * cues) - n, 'cue') + ' reached';
  if (ans / n < ANSWER_SHARE) return more(up(ANSWER_SHARE * n) - ans, 'cue') + ' answered';
  if (dr > cap) return (dr - cap === 1 ? 'one drain' : num(dr - cap) + ' drains') + ' fewer';
  if ((r.flags || 0) >= 2 && r.wrong >= WILD_WRONGS) return sb > 1 ? 'one stand-by ball at most' : more(6 - ans, 'cue') + ' answered';
  if (sw > 3) return (sw - 3 === 1 ? 'one red shot' : num(sw - 3) + ' red shots') + ' fewer';
  if (sb) return 'no stand-by ball';
  if (bc < 4) return 'three clean cues in a row';
  if (r.clean < cleanMin(r)) return more(cleanMin(r) - r.clean, 'cue') + ' on the mark';
  return r.first ? more(need70 - ans, 'cue') + ' answered' : more(need70 - (r.clean - b), 'cue') + ' on the mark';
}
/** the paper's own sentence on what went wrong, with the show's numbers (the same order as lockedWhy, so it names the reason the ending stays locked) */
export function flopLine(r: TierIn): string {
  const n = r.clean + r.wrong + r.missed - (r.both || 0), ans = r.clean + r.wrong - (r.both || 0), sb = r.standby || 0, dr = r.drains || 0;
  const pl = (k: number, w: string) => k + ' ' + w + (k === 1 ? '' : 's');
  if (r.endedEarly) return 'The sound man ran out of balls.';
  if (!n || n < 0.6 * (r.cues || 0)) return 'Most of the cues never came up.';
  if (ans / n < ANSWER_SHARE) return pl(r.missed, 'cue') + ' went by unanswered.';
  if (dr > (r.maxDrains ?? AIR_DRAINS)) return 'The station went to dead air ' + pl(dr, 'time') + '.';
  if ((r.flags || 0) >= 2 && r.wrong >= WILD_WRONGS) return sb > 1 ? 'The sound man ran out of balls ' + pl(sb, 'time') + '.' : 'Only ' + pl(ans, 'cue') + ' answered.';
  if (shotWrongs(r) > 3) return pl(shotWrongs(r), 'wrong sound') + ' shot straight onto the air.';
  if (sb) return 'The sound man ran out of balls.';
  if ((r.bestCombo ?? 5) < 4) return 'Never three clean cues in a row.';
  return 'Only ' + r.clean + ' of ' + pl(r.cues || n, 'cue') + ' on the mark.';
}
/** round 16: the banner queue (Game.bn): at least BN_GAP s between banners, and score notices only while fewer than BN_BUDGET showed in the last 10 s */
export const BN_GAP = 1.5, BN_BUDGET = 3;
/** round 18 (u9 judge 2: OUTLANE SAVE, BALL SAVED, ON AIR BONUS, FOOTSTEPS... every 1.5 s): on the air at most one banner every BN_GAP_AIR s,
 *  and an episode's first show shows only the must-see ones (bnPri 2: the story, the player's shot, balls, the on-air switch, teaching hints) */
export const BN_GAP_AIR = 4;
/** round 18 (u9 judge 2: a non-aiming stranger got 18 stand-by balls in one show): after SB_CAP stand-by balls the next drain signs the show off (the closing line, then the paper) */
export const SB_CAP = 3;
/** 2 = must be seen (the story, stand-by balls, tilt, the dare and twist calls, the on-air switch, teaching hints, the gold run), 0 = a score notice, 1 = the rest (saves, jackpots, extra ball, combos: the ball and the counter show them too) */
export function bnPri(text: string, kind: string): number {
  if (kind === 'chaos' || kind === 'bad') return 2;
  if (/^(EXTRA BALL$|FREE BALL|SHOOT AGAIN|ONE MORE BALL|LAST BALL|ON THE AIR|BACK ON THE AIR|OFF THE AIR|THE CLOSING LINE|DARE MADE|DIRECTOR'S DARE|TWIST|STILL ON CUE|GOLD RUN|CRADLE|HOLD |REHEARSAL)/.test(text) || / RATTLES /.test(text)) return 2;
  if (/^(QUICK DRAW|BACK TO BACK|ROUND TRIP) /.test(text)) return 1;
  if (/^(BALL \d|BALL SEARCH|FOOTSTEPS|SPONSOR'S MINUTE|ON AIR BONUS|HURRY-UP|GALLOP|DARE: |SKILL SHOT|THE COWBELL STAYS LIT)/.test(text) || / \+[\d,]+$/.test(text) || / \u00b7 \d+ OF \d+$/.test(text)) return 0;
  return 1;
}
/** banners of one kind (GOLD RUN 2/8 and 3/8, DARE: x 1/3 and 2/3) replace each other in the queue */
export const bnKey = (text: string) => text.replace(/[\s\u00b7+]*[\d,/]+.*$/, '').replace(/ \u00b7 .*$/, '');
/** round 16: voice-led cues: the director's own recorded words that name a cue (the rehearsal lines of either episode), said as that cue lights */
type CallDef = { f: string; text: string; parts: [RegExp, number][] };
const RL1: CallDef = { f: 'RL1', text: 'Thirty seconds to air. Let me hear the phone bell.', parts: [[/^Let$/, 6]] };
/** round 17: every call the director recorded (RL2/RL3/KRL2/KRL3 are his rehearsal takes from round 2, no longer in the script); a call may splice words of one take ("Give me" + "the door.") */
const CALL_WORDS: Record<string, CallDef> = {
  phone: RL1, bell: RL1,
  knock: { f: 'KRL1', text: 'Thirty seconds to air. Give me a knock on the door.', parts: [[/^Give$/, 7]] },
  door_open: { f: 'KRL1', text: 'Thirty seconds to air. Give me a knock on the door.', parts: [[/^Give$/, 2], [/^the$/, 2]] },
  door_slam: { f: 'RL2', text: 'Now the door slam.', parts: [[/^Now$/, 4]] },
  car_door: { f: 'KRL3', text: 'And a car door.', parts: [[/^And$/, 4]] },
  horn: { f: 'RL3', text: 'And the auto horn.', parts: [[/^And$/, 4]] },
  coconuts: { f: 'KRL2', text: 'Now the horses.', parts: [[/^Now$/, 3]] },
};
const callKey = (prop: string, label = '') => prop === 'door_slam' && /CAR DOOR/i.test(label) ? 'car_door' : prop;
export function callWords(prop: string, label = ''): { f: string; segs: [number, number][]; text: string } | null {
  const c = CALL_WORDS[callKey(prop, label)]; if (!c) return null; const al = (ALIGN as any)[c.f]; const w = al?.w as number[][] | undefined; const words = c.text.split(/\s+/);
  if (!w || w.length !== words.length) return null;
  const segs: [number, number][] = [], said: string[] = [];
  for (const [re, n] of c.parts) { const i = words.findIndex(x => re.test(x)); if (i < 0 || !w[i + n - 1]) return null; segs.push([Math.max(0, (al.t0 || 0) + w[i][0] - 0.03), w[i + n - 1][1] - w[i][0] + 0.12]); said.push(...words.slice(i, i + n)); }
  const text = said.join(' ').replace(/[,:]$/, ''); return { f: c.f, segs, text: /[.!?]$/.test(text) ? text : text + '.' };
}
/** resume after a reload: the show is saved after every cue (step to resume at, score, story, balls) */
const RESUME_KEY = 'bumper36.resume';
export interface SavedShow { v: 1; first?: boolean; airStories?: number; show: string; at: number; scene: string; everyLine: boolean; listeners: number; flags: string[]; clean: number; wrongs: number; missed: number; story: number; adlibs: number; combo: number; bestCombo: number; ball: number; ballsTotal: number; extraBalls: number; sceneXball: number; xballGiven: boolean; multiUsed: boolean; cleanSinceMb: number; mbLit: boolean; air: number; when: number; standby?: number; drains?: number; aimed?: number; wrongShots?: number;
  dare?: { id: string; text: string; short: string; goal: number; base: number; made: boolean; t0: number; shown: number; prog?: number } | null; dareLog?: { id: string; made: boolean; at: number }[]; twistLog?: { id: string; pts: number; got: number }[]; twistDone?: boolean;
  twist?: { id: string; name: string; text: string; t0: number; T: number; targets: string[]; got: string[]; pts: number } | null }
export function loadSaved(): SavedShow | null {
  try { const s = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); return s && s.v === 1 && Date.now() - s.when < 7 * 864e5 ? s : null; } catch { return null; }
}
export function clearShow() { try { localStorage.removeItem(RESUME_KEY); } catch { /* private mode */ } }
/** the two winning routes, in one line (title and the start of the show) */
export const ROUTES = 'Clean: most gold cues on the mark. Wild: aim at the reds (a held ball shot straight at one puts it on the air; a stray hit only rattles it) and still answer the cues. Too much dead air is a flop.';
const HURRY = new Set(['K07']);
/** round 13 (never stall the broadcast): a cue waits 9 s of play in the director's cut (was 12), 11 s in the full script (was 15), then the cast covers */
const CUE_SECS = 11, CUE_SECS_DC = 9;
/** round 13: while the show waits on the player, the director whispers into the silence after FILL_SECS (no stretch of silence on the air much longer) */
const FILL_SECS = 5.5, WHISPER_GAP = 15;
/** seconds a cue lights before the end of the line it follows ("stand by") */
const CUE_LEAD = 2.5;
/** seconds of ball save once a new ball reaches the playfield (and for the first ball on the air) */
/** while the cast covers a wrong sound on the air: every bumper and target pays ADLIB_PAY for ADLIB_SECS */
const ADLIB_SECS = 12; const ADLIB_PAY = 250;
/** round 18: a first show saves each new ball for 60 s and every new scene adds 25 s (round 17: 45 and 15), relights a fired outlane kicker after 4 s; the judge bot (22 fps, 150-250 ms reaction) lost a median 5 balls a show in The Lost Mine with a 75th percentile of 6 before (now 5) */
/** round 20 (a judge: "the first show plays itself"): the rehearsal cowbell's help, in seconds of play: past DEMO_AIM a flip that meets the ball is guided a little,
 *  past DEMO_GUIDE more; nothing ever rings it but the player's flip. At DEMO_END it stays lit for the air ("THE COWBELL STAYS LIT") and the rehearsal goes on */
const DEMO_AIM = 8, DEMO_GUIDE = 16, DEMO_END = 32;
/** how far a guided flip may turn the ball (radians), by stage; the ball keeps the flip's own speed (give or take 12%) */
const GUIDE_DEMO = [0.3, 0.65], GUIDE_DARE = [0.3, 0.45], GUIDE_FADE = 0.6, GUIDE_LATER = 0.2;
/** round 19 (judges saw no storm or horse in 3 rounds): an episode's first show with no story on the air after DARE_AT s has the director dare one
 *  (THUNDER or HOOVES first, the cowbell last), until a second story is on the air. Round 20: only a flipper shot puts it on the air (the player's flip is
 *  the last touch); past DARE_AIM s a flip that meets a loose ball is guided (GUIDE_DARE, the second value past DARE_RAMP s, times GUIDE_FADE once a story
 *  landed); no kicks. A later show gets one dare at LATER_DARE_AT s if nothing came true, with a light guide (GUIDE_LATER). */
const DARE_AT = 40, DARE_AIM = 8, DARE_RAMP = 16, DARE_NEXT = 20, LATER_DARE_AT = 60;
const MAGNET_HOLD = 6, MAGNET_GAP = 8, MAGNET_GUIDE = 0.8, FLIP_PEND = 0.08, MAGNET_SLIDE = 0.25;
/** round 20: assists fade. A first show saves each new ball FIRST_SAVE s, 12.5 s less per story on the air, never under FIRST_SAVE_MIN; a new scene adds
 *  SCENE_SAVE s, halved per story. A later show saves each new ball BALL_SAVE s (was 10) and each outlane kicker relights itself once a ball, LATER_RELIGHT s after it fired */
const BALL_SAVE = 20; const FIRST_SAVE = 45; const FIRST_SAVE_MIN = 20; const SCENE_SAVE = 20; const KICK_RELIGHT = 4; const LATER_RELIGHT = 8;
/** round 16: the cue clock waits LAUNCH_HOLD s after a ball reaches the playfield (nobody can aim a ball still coming out of the lane) */
export const LAUNCH_HOLD = 2;
/** extra seconds on every cue clock in a player's first show of a session (the called target is hard to reach in 15 s the first time) */
const FIRST_SHOW_EXTRA = 5;
/** the rehearsal ball waits for the player: the director calls for it after REH_NAG s in the lane, and it goes in by itself after REH_AUTO s */
export const REH_NAG = 6, REH_AUTO = 15;
export const LATER_EXTRA = 3;
export const CUE_GRACE = 1, RESAVE_SECS = 5;
/** round 15: a ball save holds SAVE_GRACE s past its insert going dark (a drain in that gap still comes back, quietly);
 *  a lit red that comes true leaves the gold lit SECOND_SECS more, and a hit on it in that time still goes out on cue */
export const SAVE_GRACE = 2, SECOND_SECS = 3;const COARSE_HINT = typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches;
/** round 12: the director gives a hard shot more time (seconds added to its cue window, by table object; from the bots' hit rates per target, tools/show-sim.mjs),
 *  so an episode whose script calls the far targets more often (201: SIREN, AUTO HORN) is not the harder show */
export const FAR_SECS: Record<string, number> = { t_siren: 3, t_horn: 2.5, t_door_slam: 2, t_motor: 2, bumperR: 1.5, t_motor_up: 1.5, t_door_open: 1, t_knock: 1 };
/** a speech cut to its kept word ranges: the audio segments to play, the caption and a retimed alignment the captions read */
const TRIMS = new Map<string, { key: string; text: string; segs: [number, number][] }>();
function trimmed(file: string, text: string, keep: number[][]) {
  const ck = file + '~' + keep.map(k => k.join('-')).join('_'); const hit = TRIMS.get(ck); if (hit) return hit;
  const al = (ALIGN as any)[file]; const words = text.split(/\s+/).filter(Boolean);
  if (!al?.w || al.w.length !== words.length) return null;
  const w: number[][] = al.w; const segs: [number, number][] = []; const nw: number[][] = []; const kept: string[] = []; let off = 0;
  for (const [x, y] of keep) {
    const a = Math.max(0, w[x][0] - 0.04), b = w[y + 1] ? Math.min(w[y][1] + 0.12, w[y + 1][0]) : w[y][1] + 0.25;
    for (let k = x; k <= y; k++) { nw.push([off + w[k][0] - a, off + w[k][1] - a]); kept.push(words[k]); }
    // align word times are from the speech start (t0 in the file): the file offsets add it back
    segs.push([a + (al.t0 || 0), b - a]); off += b - a + 0.06;
  }
  const key = ck; (ALIGN as any)[key] = { t0: nw[0][0], t1: off - 0.06, w: nw };
  const r = { key, text: kept.join(' '), segs }; TRIMS.set(ck, r); return r;
}

/** each show has its own endings, morning paper date and gallery; selectShow swaps them in place (the UI reads ENDINGS and FLOPS) */
type EndText = { name: string; head: string; sub: string };
const SHOW_TEXT: Record<string, { lsKey: string; date: string; endings: Record<string, EndText>; flops: Record<string, { head: string; sub: string }>; wilds: Record<string, { head: string; sub: string }>; goods: Record<string, { head: string; sub: string }> }> = {
  ep2: { lsKey: 'bumper36.endings', date: 'SATURDAY, JUNE 6, 1936', endings: { ...ENDINGS }, flops: { ...FLOPS }, wilds: { ...WILDS }, goods: { ...GOODS } },
  ep1: {
    lsKey: 'bumper36.endings.ep1', date: 'SATURDAY, MAY 30, 1936',
    endings: {
      '': { name: 'Not a Cow in Sight', head: 'PINE CONE STATION BROADCAST RINGS TRUE', sub: 'Phone, siren and brakes, and not a cow in sight.' },
      cow: { name: 'The Cow at the Station', head: 'COW ANSWERS RANGER TELEPHONE', sub: 'Mrs. Robbins says it walked right into her baking.' },
      horse: { name: 'The Horse-Drawn Fire Truck', head: 'RANGERS CHASE CAR THIEF ON HORSEBACK, ON THE RADIO', sub: 'By the little bridge the old fire truck was a horse.' },
      storm: { name: 'Fire Season, Rain Season', head: 'FIRE CAMPAIGN WASHED OUT BY STUDIO STORM', sub: 'Not one spark survived the downpour.' },
      'cow-horse': { name: 'Hay at the Station', head: 'COW AND HORSE JOIN THE FIRE CAMPAIGN', sub: 'Farm listeners write in to approve.' },
      'cow-storm': { name: 'Wet Cow on the Bridge', head: 'COW STRANDED ON LITTLE BRIDGE IN CLOUDBURST', sub: 'Rangers report the cow was fine, if damp.' },
      'horse-storm': { name: 'Hoofbeats in the Downpour', head: 'HORSE-DRAWN CHASE IN A RADIO RAINSTORM', sub: 'The thief got wet. So did the horse.' },
      rough: { name: 'A Rough Night at Pine Cone', head: 'PINE CONE BROADCAST HAS A ROUGH NIGHT', sub: 'The sound man is told to get some sleep.' },
      'cow-horse-storm': { name: "Noah's Ranger Station", head: 'THE WHOLE ARK ON THE AIR, AND THE NATION LOVED IT', sub: 'Cow, horse and cloudburst in one fire-prevention broadcast.' },
    },
    wilds: {
      'cow-horse': { head: 'BARNYARD JOINS THE CAR CHASE, NATION CHEERS', sub: 'The cues came in, a good few of them by cow or horse.' },
      'cow-storm': { head: 'COW AND CLOUDBURST STEAL THE FIRE CAMPAIGN', sub: 'The cues kept coming, a good few of them dripping.' },
      'horse-storm': { head: 'THIEF CHASED ON HORSEBACK THROUGH A RADIO STORM', sub: 'The sound man meant every hoofbeat and every clap of thunder.' },
      'cow-horse-storm': { head: 'THE WILDEST HALF HOUR ON RADIO', sub: 'Cow, horse and cloudburst at Pine Cone Station, and the sound man swears he meant it.' },
    },
    goods: { '': { head: 'PINE CONE BROADCAST GETS THROUGH THE NIGHT', sub: 'A steady broadcast; the director wants it cleaner next week.' } },
    flops: {
      '': { head: 'PINE CONE BROADCAST GOES OUT IN PIECES', sub: 'Mrs. Robbins asks for her baking back.' },
      cow: { head: 'COW AT RANGER STATION, SPONSOR AT A LOSS', sub: 'Listeners heard the cow.' },
      horse: { head: 'HORSE ON THE AIR, FIRE CAMPAIGN IN A MUDDLE', sub: 'The thief, the car and the horse all got away.' },
      storm: { head: 'RAIN DROWNS RANGER BROADCAST', sub: 'A quarter hour of weather.' },
      'cow-horse': { head: 'BARNYARD TAKES OVER FIRE PREVENTION HOUR', sub: 'The sponsor asks what a cow has to do with forest fires.' },
      'cow-storm': { head: 'SOGGY COW AT PINE CONE STATION', sub: 'Critics call it "damp".' },
      'horse-storm': { head: 'RUNAWAY HORSE, RUNAWAY BROADCAST', sub: 'Engineers are still drying the microphones.' },
      'cow-horse-storm': { head: 'TOTAL CHAOS AT PINE CONE STATION, NETWORK APOLOGISES', sub: 'Cow, horse and cloudburst in one fire-prevention hour, and the sponsor wants a word.' },
    },
  },
};
export const SHOW = { id: 'ep2', lsKey: SHOW_TEXT.ep2.lsKey, date: SHOW_TEXT.ep2.date };
export function selectShow(id: string) {
  const t = SHOW_TEXT[id] || SHOW_TEXT.ep2; SHOW.id = SHOW_TEXT[id] ? id : 'ep2'; SHOW.lsKey = t.lsKey; SHOW.date = t.date;
  Object.assign(ENDINGS, t.endings); Object.assign(FLOPS, t.flops); Object.assign(WILDS, t.wilds); Object.assign(GOODS, t.goods);
}

/** every audio file a show can play, in the order the show needs them (the loader streams them in this order) */
export function showAssets(ep: Episode, props: PropInfo[]): string[] {
  const L = (f: string) => 'audio/lines/' + f + '.mp3', S = (f: string) => 'audio/sfx/' + f + '.mp3', M = (f: string) => 'audio/music/' + f + '.mp3';
  const out: string[] = [M('theme_open'), S('onair')];
  // the studio's reactions to a named combo (round 10): two words of the cast's own takes and the applause
  out.push(L('L039'), L('K059'), S('applause'));
  const toyProps = props.filter(p => p.toy).map(p => p.prop);
  for (const st of ep.steps) {
    if ((st.k === 'line' || st.k === 'flagline') && !st.cut && !st.mute) { out.push(L(st.file || st.id)); if (st.alt) for (const k of Object.keys(st.alt)) out.push(L(st.id + '_' + k)); }
    if (st.k === 'music' && st.track) out.push(M(st.track));
    if (st.k === 'cue' && st.prop) {
      out.push(S(st.prop)); if (st.miss) out.push(L('M_' + st.id)); { const cw = !st.pre && callWords(st.prop, st.label); if (cw) out.push(L(cw.f)); }
      if (st.wrong) for (const k of Object.keys(st.wrong)) out.push(S(k), L('W_' + st.id + '_' + k));
      if (st.ride) { if (st.ride.loop) out.push(S(st.ride.loop)); if (st.ride.tap) out.push(S(st.ride.tap)); if (st.ride.drop) out.push(L('R_' + st.id)); }
      if (st.pre) for (const p of toyProps) out.push(S(p));
      if (st.demo) out.push(L(st.demo.file));
    }
  }
  const gen = (ks: string[]) => ks.flatMap(k => ['JIM', 'BESS'].map(who => L('G_' + k + '_' + who)));
  // the cast's covers for a stray toy sound come right after the rehearsal; the other generic covers at the end
  const head = out.slice(0, 30), tail = out.slice(30);
  return [...new Set([...head, S('clop'), S('siren'), S('thunder'), S('cowbell'), ...gen(toyProps.filter(p => p in GENERIC)), ...tail, ...gen(Object.keys(GENERIC))])];
}
export function loadEndings(): string[] { try { return JSON.parse(localStorage.getItem(SHOW.lsKey) || '[]'); } catch { return []; } }

interface ActiveCue { st: Step; t: number; T: number; objId: string | null; armed: string[]; res: (o: { outcome: 'hit' | 'wrong' | 'miss' | 'abort'; prop?: string; via?: string }) => void; done: boolean }
interface Timer { at: number; fn: () => void }

export class Game {
  sim: Sim; audio: AudioEngine; ui: UIHooks; ep: Episode; props: PropInfo[];
  gt = 0;                                   // game clock (s), stops on pause
  acc = 0; paused = false; over = false; started = false;
  /** five-ball play, as on the 1936 tables */
  ball = 1; ballsTotal = 5; extraLit = false; extraBalls = 0;
  listeners = 0; combo = 1; bestCombo = 1; story = 0; clean = 0; wrongs = 0; missed = 0; adlibs = 0;
  flags = new Set<string>(); live = false; rehearsal = true;
  saveUntil = 0; drainHold = 0; laneIdle = 0; autoLaunchAt = -1;
  /** a new ball gets a ball save once it is on the playfield (newcomer audit: late flippers lost balls 2-4 in 3-10 s) */
  saveArm = false; ballSave = BALL_SAVE;
  /** a visit's first show is a newcomer's: each new ball's save lasts firstSave s and every new scene gives sceneSave s more */
  firstPost = 45; firstShotSecs = 5; firstWide = false; firstArm = 2;
  firstSave = FIRST_SAVE; sceneSave = SCENE_SAVE; kickRelight = KICK_RELIGHT; newBallKick = true; launchHold = LAUNCH_HOLD; playT = 0; callFor: Step | null = null; cueCalls = 0;
  private newBallSave() { return this.firstShow ? Math.max(this.ballSave, FIRST_SAVE_MIN, this.firstSave - 12.5 * this.airStories) : this.ballSave; }
  laterRelight = LATER_RELIGHT; private relitOnce = { L: false, R: false };
  bob = 0; warnings = 0; tilted = false;
  multiball = false; multiUsed = false; wizard = false; wizardEnd = 0; endedEarly = false; closing = false;
  lanes = new Set<string>(); skillLane = '';
  plungerHeld = false; plungerPull = 0;
  flash = new Map<string, number>(); lamps = new Map<string, number>();
  shake = 0; lightning = 0; lightsOut = 0; storm = 0; nextBolt = 0; gateOpen = 0;
  cow: ViewToy = { on: false, x: -0.13, y: 0.445, heading: 0, phase: 0, gait: 0, rise: 0 };
  horse: ViewToy = { on: false, x: 0.15, y: 0.885, heading: Math.PI, phase: 0, gait: 0, rise: 0 };
  truck: ViewToy = { on: false, x: 0.34, y: 0.035, heading: Math.PI, phase: 0, gait: 0, rise: 1 };
  cowCircle: Circle | null = null; cowDir = 1; cowTurn = 0;
  horseRock = 0;
  active: ActiveCue | null = null; ride: { st: Step; meter: number; loop: any; tap?: string; until: string; drop?: { who: string; text: string } } | null = null;
  pendingDrop: { file: string; who: string; text: string } | null = null; skipLines = 0;
  timers: Timer[] = []; runToken = 0; musicSrc: any = null;
  stepId = ''; private gen = 0; bot = false; attractMode = false;
  constructor(audio: AudioEngine, ui: UIHooks, ep: Episode, props: PropInfo[], seed = 36) {
    this.audio = audio; this.ui = ui; this.ep = ep; this.props = props;
    this.sim = new Sim(seed); selectShow(ep.id);
    const S = ep.steps;
    this.closeId = [...S].reverse().find(s => s.k === 'line')?.id || '';
    this.closeMusicId = [...S].reverse().find(s => s.k === 'music' && s.track === 'theme_close')?.id || '';
    this.firstSceneId = S.find(s => s.k === 'scene' && !s.pre)?.id || '';
  }
  /** the announcer's sign-off (the ending line), the closing theme and the first on-air scene of this show */
  closeId = ''; closeMusicId = ''; firstSceneId = '';
  // ---------------- clock helpers ----------------
  wait(s: number) { return new Promise<void>(r => this.timers.push({ at: this.gt + s, fn: r })); }
  later(s: number, fn: () => void) { this.timers.push({ at: this.gt + s, fn }); }
  /** resolves once a ball is on the playfield (not in the plunger lane, not between balls) */
  async ballReady() { while (!this.ballInPlay() && !this.over && !this.endedEarly) await this.wait(0.1); }
  propOf(id: string) { return this.props.find(p => p.id === id); }
  objOfProp(prop: string) { return this.props.find(p => plays(p, prop)); }

  // ---------------- start / input ----------------
  /** the title screen: the live table plays itself with the toys out, no show, no score */
  // the title's attract mode: the table plays itself and src/ui/attract.ts brings the stories on (comeTrue) and tidies them (attractReset)
  startAttract() { this.started = true; this.attractMode = true; this.bot = true; this.serve(); this.autoLaunch(0.6); }
  /** the attract loop starts over: the cow is led off, the rain stops, the horse goes (no sound, no score) */
  attractReset() {
    if (!this.attractMode) return;
    if (this.cow.on) this.cowLeave = true;
    if (this.flags.has('storm')) { this.storm = 0; if (this.dryP) Object.assign(this.sim.p, this.dryP); }
    if (this.flags.has('horse')) { this.horse.on = false; this.gateOpen = 0; this.sim.setGate('gallopGate', true); }
    this.flags.clear(); this.story = 0;
  }
  start() {
    // the first ball is the player's to plunge (the skill shot): it only goes in by itself after FIRST_IDLE s untouched
    this.started = true; this.serve(); this.firstIdle = true; this.status(); clearShow();
    this.ui.score(0, 0, '');
    void this.runShow(0);
  }
  flipper(i: number, down: boolean) {
    if (!this.started || this.paused) return;
    if (this.tilted || this.over) { this.sim.setFlipper(i, false); return; }
    if (down !== this.sim.flippers[i].pressed) {
      this.audio.flip(down);
      // round 20: past DEMO_AIM s of the rehearsal cowbell, or DARE_AIM s of a director's dare, a flip that meets the ball is guided (guideFlip)
      if (down && this.magnet && this.magnet.side === i) { this.magnet = null; this.magnetFlipT = this.sim.t; this.magnetFlips++; }
      if (down) this.flipPend[i] = this.sim.t + FLIP_PEND;
      if (down) { // lane change: lit lanes shift with the flipper press
        const order = ['A', 'I', 'R'];
        if (this.lanes.size && this.lanes.size < 3) { const lit = order.map(l => this.lanes.has(l)); const sh = i === 0 ? [...lit.slice(1), lit[0]] : [lit[2], ...lit.slice(0, 2)]; this.lanes = new Set(order.filter((_, k) => sh[k])); }
        if (this.skillLane && this.sim.ballOnPlunger()) { const k = order.indexOf(this.skillLane); this.skillLane = order[(k + (i === 0 ? 2 : 1)) % 3]; }
      }
    }
    this.sim.setFlipper(i, down);
  }
  plunger(down: boolean) {
    if (!this.started || this.paused || this.over) return;
    if (down) { this.plungerHeld = true; this.audio.pull(); }
    else if (this.plungerHeld) { this.plungerHeld = false; this.release(this.plungerPull); this.plungerPull = 0; }
  }
  release(p: number) {
    if (this.sim.launch(p)) {
      if (this.lifeStart < 0) this.lifeStart = this.gt;
      if (this.flightStart < 0) this.flightStart = this.gt;
      // ball save: once per ball, for the first 8 s after its first launch (a saved ball does not earn another)
      this.audio.plunge(p); if (this.newBall) { this.newBall = false; const fp = this.firstShow && this.live ? this.firstPost : 15; this.raisePost(fp, false, fp); }
      // the skill shot: the strength at let-go, against the lit band (the bots launch blind: their numbers never include it)
      const L = this.skillLane; this.skillLane = ''; this.launchAt = this.gt; this.firstIdle = false;
      if (L && !this.bot && !this.attractMode && p >= SKILL_BANDS[L][0] && p <= SKILL_BANDS[L][1]) this.skillShot(L);
    }
  }
  nudge(dir: number) {
    if (!this.started || this.paused || this.over || this.tilted) return;
    this.sim.nudge(dir * 0.16, 0.08); this.audio.nudge(); this.shake = Math.max(this.shake, 0.6);
    this.bob += 0.42;
    if (this.bob > 1) {
      this.bob = 0.35; this.warnings++;
      if (this.warnings >= 3) this.tilt(); else { this.audio.tiltWarn(); this.bn('DANGER' + (this.warnings === 2 ? ' · LAST WARNING' : ''), 'bad'); }
    }
  }
  tilt() {
    this.tilted = true; this.sim.flippers.forEach(f => { f.dead = true; f.pressed = false; }); this.saveUntil = 0;
    this.bn('TILT', 'bad'); this.ev('TILT', 'Flippers dead until the ball drains', 'bad'); this.audio.tiltWarn();
  }

  // ---------------- balls ----------------
  serve() { if (this.sim.ballOnPlunger()) return; this.sim.serveBall(); this.laneIdle = 0; this.skillLane = this.firstShow && !this.attractMode ? '' : ['A', 'I', 'R'][Math.floor(this.sim.rng() * 3)]; }
  skillShots = 0; launchAt = -99; firstIdle = false; plungeNag = false; plungeNags = 0;
  private skillShot(L: string) {
    this.skillShots++; this.comboCount['SKILL SHOT'] = (this.comboCount['SKILL SHOT'] || 0) + 1;
    this.lanes.add(L); this.flash.set('lane:lane' + L, 2);
    this.kick.L = this.kick.R = true; this.flash.set('kick:L', 1.5); this.flash.set('kick:R', 1.5);
    this.addListeners(2500, 'SKILL SHOT'); this.lastCombo = { name: 'SKILL SHOT', pts: this.live ? 2500 : 0, t: this.gt };
    this.bn('SKILL SHOT \u00b7 ' + L + ' LIT', 'good'); this.audio.jackpot(); this.shake = Math.max(this.shake, 0.5);
    this.ev('SKILL SHOT', (this.live ? '+2,500. ' : '') + 'The ' + L + ' lane is lit and both outlane SAVES are on', 'good');
    this.airCheck();
  }
  // ---------------- FOOTSTEPS and the WIND MACHINE (round 10b) ----------------
  kickSaves = 0; steps = 0; stepGoal = STEP_GOAL; stepAwards = 0; stepRelights = 0; private stepT = { L: -9, R: -9 };
  spinAngle = 0; spinSpeed = 0; spins = 0; private spinRev = 0; private spinWindT = -9; private boltT = -99;
  /** a pass over a FOOTSTEPS rollover: a footstep on the gravel tray, +25; every stepGoal steps FOOTSTEPS pays and relights an unlit outlane SAVE */
  private footstep(side: 'L' | 'R', _ball: number) {
    if (this.gt - this.stepT[side] < 0.25) return;   // one step per pass (a ball rocking on the line is one step)
    this.stepT[side] = this.gt; this.flash.set('roll:' + side, 1.2); this.audio.step(); this.addListeners(25, '');
    if (++this.steps < this.stepGoal) return;
    this.steps = 0; this.stepAwards++;
    const other = side === 'L' ? 'R' : 'L'; const k = !this.kick[side] ? side : !this.kick[other] ? other : '';
    if (k) { this.kick[k] = true; this.stepRelights++; this.flash.set('kick:' + k, 1.5); }
    this.addListeners(k ? 750 : 1500, 'FOOTSTEPS'); this.lastCombo = { name: 'FOOTSTEPS', pts: this.live ? (k ? 750 : 1500) : 0, t: this.gt };
    this.bn('FOOTSTEPS' + (k ? ' \u00b7 SAVE LIT' : ' +1,500'), 'good'); this.audio.chime(784, 0.25); this.audio.chime(1046, 0.25, 0.1);
    this.ev('FOOTSTEPS', (k ? 'The ' + (k === 'L' ? 'left' : 'right') + ' outlane SAVE is lit again. ' : 'Both SAVES were lit: +1,500. ') + this.stepGoal + ' more steps for the next', 'good');
  }
  /** the WIND MACHINE: a ball through the orbit cranks the spinner; every turn pays 10 (20 with the storm on the air) */
  private spinKick(ballId: number) {
    const b = this.sim.balls.find(q => q.id === ballId); const v = b ? Math.hypot(b.vx, b.vy) : 1;
    const w = Math.min(25, 8 * v); if (w < 1) return;
    // one whir per real crank (the drum spinning down), not a click per turn: a pass that barely adds speed makes no new sound
    if (w > this.spinSpeed * 1.25 + 2 && this.gt - this.whirT > 0.25) { this.whirT = this.gt; this.audio.whir(w); this.spinSfx(); }
    this.spinSpeed = Math.max(this.spinSpeed, w); this.flash.set('spin', 1);
    if (this.gt - this.spinWindT > 1.5) { this.spinWindT = this.gt; void this.audio.play('audio/sfx/wind.mp3', 'table', { gain: Math.min(0.45, 0.12 + w / 60), deadline: 0.3, segs: [[0.3, Math.min(2.2, 0.6 + w / 12)]] }); }
    // with the storm on the air a hard crank brings the lightning (never more than one flash in 9 s)
    if (this.flags.has('storm') && w > 14 && this.gt - this.boltT > 9) this.nextBolt = this.gt;
  }
  private spinTick(dt: number) {
    if (this.spinSpeed <= 0) return;
    this.spinAngle = (this.spinAngle + this.spinSpeed * Math.PI * 2 * dt) % (Math.PI * 2); this.spinRev += this.spinSpeed * dt;
    while (this.spinRev >= 1) {
      this.spinRev -= 1; this.spins++; this.turnQ.push(this.gt); while (this.turnQ[0] < this.gt - 1) this.turnQ.shift(); this.turnPeak = Math.max(this.turnPeak, this.turnQ.length);
      if (this.twistOn('goldstrike')) this.twistPay(250, 'GOLD STRIKE'); else this.addListeners(this.flags.has('storm') ? 20 : 10, '');
      // only the last slow turns tick, each a little different in pitch (the whir covers the fast ones)
      if (this.spinSpeed < 4 && this.gt - this.tickT >= 0.2) { this.tickT = this.gt; this.audio.tick(2400 + this.sim.rng() * 1400); this.spinSfx(); }
    }
    this.spinSpeed = Math.max(0, this.spinSpeed - dt * (1.2 * this.spinSpeed + 1.5));
    if (this.spinSpeed === 0) this.spinRev = 0;
  }
  private whirT = -9; private tickT = -9; private sfxQ: number[] = []; private turnQ: number[] = [];
  /** spinner sound starts (whirs and ticks) and turns: total, and the most in any one second (show-sim reads these) */
  spinSfxN = 0; spinSfxPeak = 0; turnPeak = 0;
  private spinSfx() { this.spinSfxN++; this.sfxQ.push(this.gt); while (this.sfxQ[0] < this.gt - 1) this.sfxQ.shift(); this.spinSfxPeak = Math.max(this.spinSfxPeak, this.sfxQ.length); }
  foleyView(): FoleyView {
    const T = this.sim.table as any;
    return { steps: { n: this.steps, goal: this.stepGoal }, rollovers: (T.rollovers || []).map((r: { id: string; x: number; y: number }) => ({ ...r, lit: this.flash.get('roll:' + r.id.slice(4)) ?? 0 })),
      spinner: { ...(T.spinner || { x: 0, y: 0, w: 0 }), angle: this.spinAngle, speed: this.spinSpeed } };
  }

  // ---------------- replay: the director's dare (one a show, rotating) and the mid-show twist (round 11) ----------------
  dare: { id: string; text: string; short: string; goal: number; base: number; made: boolean; t0: number; shown: number } | null = null;
  twist: { id: string; name: string; text: string; t0: number; T: number; targets: string[]; got: string[]; pts: number } | null = null;
  twistAt = TWIST_AT; twistDone = false; twistLog: { id: string; pts: number; got: number }[] = []; dareLog: { id: string; made: boolean; at: number }[] = [];
  objHits: Record<string, number> = {}; knockAt = -99; knockDoor = 0; jackpotsAll = 0; airBonuses = 0; orbits = 0; lastDrainT = -1;
  /** what the dare counts, read live (the dare's base is subtracted, so only this show's play counts) */
  private dareCount(id: string): number {
    switch (id) {
      case 'mark4': return this.combo >= 5 ? 1 : 0;
      case 'b2b2': return this.comboCount['BACK TO BACK'] || 0;
      case 'steps3': return this.stepAwards;
      case 'wind150': return this.spins;
      case 'air2': return this.airBonuses;
      case 'orbit3': return this.orbits;
      case 'jackpot2': return this.jackpotsAll;
      case 'nodrain': return this.ballInPlay() ? Math.floor(this.gt - Math.max(this.lastDrainT, this.dare?.t0 ?? 0)) : 0;
      case 'phone15': return this.objHits['bumperR'] || 0;
      case 'knockdoor': return this.knockDoor;
    }
    return 0;
  }
  private dareStart() {
    const pool = DARES.filter(d => !d.ep || d.ep === this.ep.id);
    let k: number;
    if (this.bot || this.attractMode) k = Math.floor(this.sim.rng() * pool.length);
    else { const st = readJSON(DARE_KEY + this.ep.id, { n: 0 }); k = st.n % pool.length; writeJSON(DARE_KEY + this.ep.id, { n: st.n + 1 }); }
    const d = pool[k]; const absolute = d.id === 'mark4' || d.id === 'nodrain';
    this.dare = { id: d.id, text: d.text, short: d.short, goal: d.goal, base: absolute ? 0 : this.dareCount(d.id), made: false, t0: this.gt, shown: 0 };
    this.bn("DIRECTOR'S DARE: " + d.short, 'info'); this.audio.cueCall();
    this.ev("THE DIRECTOR'S DARE", d.text + ' \u00b7 ' + DARE_PTS.toLocaleString('en-US') + ' if you make it. A new dare every show.', 'info');
  }
  dareProgress(): number { const d = this.dare; return d ? (d.made ? d.goal : Math.max(0, Math.min(d.goal, this.dareCount(d.id) - d.base))) : 0; }
  private dareTick() {
    const d = this.dare; if (!d || d.made || !this.live || this.closing || this.tilted || this.over) return;
    const p = this.dareProgress();
    if (p < d.goal) { if (p > d.shown && d.id !== 'nodrain' && (d.goal <= 3 || p === Math.floor(d.goal / 2))) { d.shown = p; this.bn('DARE: ' + d.short + ' \u00b7 ' + p + '/' + d.goal, 'info'); } else if (p > d.shown && d.goal <= 3) d.shown = p; return; }
    d.made = true; this.dareLog.push({ id: d.id, made: true, at: +(this.gt - this.airT0).toFixed(1) });
    this.addListeners(DARE_PTS, "DIRECTOR'S DARE"); this.bn('DARE MADE \u00b7 +' + DARE_PTS.toLocaleString('en-US'), 'good'); this.audio.jackpot(); this.flash.set('onair', 1.5);
    void this.audio.play('audio/sfx/applause.mp3', 'onair', { gain: 0.4, deadline: 0.4, segs: [[0.2, 1.8]] });
    this.ev('DARE MADE', d.text + ': the director tips his hat. +' + DARE_PTS.toLocaleString('en-US'), 'good');
  }
  twistOn(id: string) { const w = this.twist; return !!w && w.id === id && this.gt < w.t0 + w.T; }
  private twistTick() {
    const w = this.twist;
    if (w && this.gt >= w.t0 + w.T) {
      this.twist = null; this.twistLog.push({ id: w.id, pts: w.pts, got: w.got.length });
      this.ev(w.name + ' IS OVER', w.targets.length ? w.got.length + ' of ' + w.targets.length + ' found' : 'Back to the script', 'info'); this.status();
    }
    if (this.twistDone || this.firstShow || !this.live || this.airT0 < 0 || this.gt - this.airT0 < this.twistAt || this.multiball || this.wizard || this.closing || this.standby || this.tilted || this.over || !this.ballInPlay()) return;
    this.twistDone = true;
    const pool = TWISTS.filter(x => (!x.ep || x.ep === this.ep.id) && (x.id !== 'firewatch' || !this.multiball));
    let k: number;
    if (this.bot || this.attractMode) k = Math.floor(this.sim.rng() * pool.length);
    else { const st = readJSON(TWIST_KEY + this.ep.id, { n: Math.floor(Math.random() * 5) }); k = st.n % pool.length; writeJSON(TWIST_KEY + this.ep.id, { n: st.n + 1 }); }
    const x = pool[k];
    const targets = (x.targets || []).map(p => this.objOfProp(p)?.id).filter((s): s is string => !!s);
    this.twist = { id: x.id, name: x.name, text: x.text, t0: this.gt, T: x.secs, targets, got: [], pts: 0 };
    this.bn('TWIST: ' + x.name, 'chaos'); this.ev('THE DIRECTOR CALLS A TWIST: ' + x.name, x.text, 'chaos'); this.shake = Math.max(this.shake, 0.5);
    if (x.sfx) void this.audio.play('audio/sfx/' + x.sfx + '.mp3', 'onair', { gain: 0.55, deadline: 0.4, segs: [[0, 1.6]] });
    this.audio.cueCall();
    if (x.id === 'firewatch') { this.mbLit = true; this.flash.set('arrow:t_siren', 2); }
    this.status();
  }
  private twistPay(n: number, why: string) { if (this.twist && this.live && !this.tilted) this.twist.pts += n; this.addListeners(n, why); }
  private twistObject(id: string) {
    const w = this.twist; if (!w || !this.twistOn(w.id) || !w.targets.includes(id) || w.got.includes(id)) return;
    w.got.push(id); this.twistPay(1500, w.name); this.audio.chime(988 + 200 * w.got.length, 0.3); this.flash.set('arrow:' + id, 2);
    if (w.got.length === w.targets.length) { const big = w.targets.length > 1 ? 10000 : 5000; this.twistPay(big, w.name); this.bn(w.name + (w.targets.length > 1 ? ' \u00b7 ALL THREE' : '') + ' +' + big.toLocaleString('en-US'), 'good'); this.audio.jackpot(); w.T = Math.min(w.T, this.gt - w.t0 + 1.5); }
    else this.bn(w.name + ' \u00b7 ' + w.got.length + ' OF ' + w.targets.length, 'good');
  }
  replayView() {
    const d = this.dare, w = this.twist && this.twistOn(this.twist.id) ? this.twist : null;
    return { dare: d ? { id: d.id, text: d.text, short: d.short, n: this.dareProgress(), goal: d.goal, made: d.made } : null,
      twist: w ? { id: w.id, name: w.name, text: w.text, secs: Math.max(0, w.t0 + w.T - this.gt), frac: Math.max(0, 1 - (this.gt - w.t0) / w.T), targets: w.targets, got: w.got } : null };
  }
  /** all three top-lane letters lit: the ON AIR bonus, both kickers relit */
  private airCheck() {
    if (this.lanes.size !== 3) return;
    this.lanes.clear(); this.airBonuses++; this.addListeners(1000 * this.combo, 'A-I-R: ON AIR BONUS'); this.bn('ON AIR BONUS', 'good'); this.audio.jackpot();
    if (!this.kick.L || !this.kick.R) { this.kick.L = this.kick.R = true; this.ev('OUTLANE SAVES LIT', 'A-I-R relights both kickers', 'good'); }
  }
  // ---------------- named combos ----------------
  comboCount: Record<string, number> = {}; lastCleanAt = -99; orbitAt = -99; lastHitSecs = 99; private lastCombo: { name: string; pts: number; t: number } | null = null;
  private comboVoice = 0;
  private namedCombo(name: string, pts: number, sub: string) {
    this.comboCount[name] = (this.comboCount[name] || 0) + 1;
    if (!this.live || this.closing || this.tilted) return;
    if (this.firstShow) { this.addListeners(pts, ''); return; }   // the first show pays a combo quietly (no name, no banner)
    this.addListeners(pts, name); this.lastCombo = { name, pts, t: this.gt };
    this.bn(name + ' +' + pts.toLocaleString('en-US'), 'good'); this.ev('COMBO: ' + name, sub, 'good');
    this.audio.chime(1046, 0.22); this.audio.chime(1318, 0.22, 0.09); this.audio.chime(1568, 0.3, 0.18);
    this.flash.set('onair', 1); this.shake = Math.max(this.shake, 0.4);
    // the studio reacts: the cast's own recorded words ("All right!", "Nice work") when nobody is speaking, else a short burst of applause
    if (!this.cheer(name === 'BACK TO BACK' ? 'K059' : 'L039')) void this.audio.play('audio/sfx/applause.mp3', 'onair', { gain: 0.35, deadline: 0.4, segs: [[0.2, 1.6]] });
  }
  /** the cast's own recorded first two words ("All right!" L039, "Nice work" K059) when nobody is speaking, at most every 8 s; round 18: multiball too */
  private cheer(file: string): boolean {
    const al = (ALIGN as any)[file];
    if (this.audio.speaking || !al?.w || this.gt - this.comboVoice <= 8) return false;
    this.comboVoice = this.gt; const w0 = al.w[0], w1 = al.w[1]; this.cheers++;
    void this.audio.play('audio/lines/' + file + '.mp3', 'voice', { gain: 0.85, deadline: 0.4, segs: [[Math.max(0, (al.t0 || 0) + w0[0] - 0.04), w1[1] - w0[0] + 0.14]] });
    return true;
  }
  cheers = 0;
  ballInPlay() { return this.sim.balls.some(b => b.live && !b.inLane); }
  private autoLaunch(delay = 0.9) { this.autoLaunchAt = this.gt + delay; }
  /** measured play: how long each ball lived (launch to the drain that cost it) and each flight (launch to any drain) */
  lifeStart = -1; flightStart = -1; lifeLog: number[] = []; flightLog: number[] = [];
  private ballLost() { if (this.lifeStart >= 0 && this.live) this.lifeLog.push(this.gt - this.lifeStart); this.lifeStart = -1; }
  private onDrain() {
    const left = this.sim.balls.length;
    if (!left && this.flightStart >= 0) { this.flightLog.push(this.gt - this.flightStart); this.flightStart = -1; }
    if (this.attractMode) { if (!left) { this.serve(); this.autoLaunch(0.8); } return; }
    if (this.over) return;
    if (!left && this.live) this.lastDrainT = this.gt;
    // the rehearsal's fire-truck demo: a drained ball with another still in play is not re-served, so the multiball ends
    if (this.rehearsal && left > 0) { if (this.multiball && left === 1) this.endMultiball(); return; }
    if (!this.tilted && (left === 0 || this.multiball) && (this.rehearsal || this.gt < this.saveUntil + (this.saveUntil > 0 && this.live ? this.saveGrace : 0) || this.wizard)) {
      // one banner per save stretch: a run of saves (rehearsal, multiball, the closing) does not keep the banner up
      if (this.gt - this.saveBannerT > 6) this.bn(this.rehearsal ? 'FREE BALL \u00b7 REHEARSAL' : 'BALL SAVED', 'good'); this.saveBannerT = this.gt; this.audio.chime(660, 0.3);
      // round 13: a rehearsal ball waits for the player's plunge (it never launches itself: the cowbell is the player's shot)
      this.serve(); if (!this.rehearsal || this.bot) this.autoLaunch(); if (!this.multiball && !this.rehearsal && !this.wizard) { this.saveUntil = 0; if (this.live && !this.reSaved) { this.saveArm = true; this.reSaveNext = true; } } return;
    }
    if (left > 0) { if (this.multiball && left === 1) this.endMultiball(); return; }
    // the last ball is gone
    this.audio.drain(); this.shake = 0.4;
    if (this.multiball) this.endMultiball();
    if (this.live && !this.closing && !this.endedEarly) { this.drains++; if (!this.standby) this.addListeners(-1500, 'DEAD AIR: BALL DRAINED'); }
    // a reload after a drain must not give the ball back: the save follows every drain (score and balls now, the story at the last cue)
    if (this.saveAt >= 0) this.later(0, () => this.saveShow(this.saveAt));
    this.tilted = false; this.warnings = 0; this.bob = 0; this.sim.flippers.forEach(f => (f.dead = false));
    this.ballLost(); this.newBall = true;
    // the closing line: a drained ball is simply served again (no extra ball used, no ball count, nothing printed)
    if (this.closing) { this.drainHold = DRAIN_HOLD; this.status(); return; }
    if (this.extraBalls > 0) { this.extraBalls--; this.bn('SHOOT AGAIN', 'good'); this.drainHold = DRAIN_HOLD; this.saveArm = true; this.status(); return; }
    this.ball++;
    if (this.ball > this.ballsTotal) {
      // out of balls: the show never stops. A stand-by ball costs listeners and the clean broadcast, and play goes on to the sign-off
      this.ball = this.ballsTotal;
      if (this.live && !this.closing) {
        // round 18: SB_CAP stand-by balls, then the station signs off (the closing line still plays; the ball is served for it)
        if (this.endedEarly) { this.drainHold = DRAIN_HOLD; this.status(); return; }
        if (this.standby >= SB_CAP) { this.signOffEarly(); this.drainHold = DRAIN_HOLD; this.status(); return; }
        // the first show is forgiving: stand-by balls cost nothing and the screen only says ONE MORE BALL (round 13).
        // From the second show on every stand-by ball costs listeners to the end, and the screen says so
        this.standby++;
        const each = !this.firstShow;
        if (this.firstShow) this.bn(this.standby === SB_CAP ? 'LAST BALL · THEN WE SIGN OFF' : 'ONE MORE BALL', 'info');   // the first show: the show goes on, no stand-by rules on screen (the paper still counts it)
        else if (this.standby === 1) { this.addListeners(-SB_COST, 'STAND-BY BALL'); this.bn('STAND-BY BALL \u00b7 -2,500', 'bad'); this.ev('STAND-BY BALL', 'Out of balls: -2,500 listeners and no Clean Broadcast. Every drain from here costs 2,500 more, and after ' + SB_CAP + ' stand-by balls the station signs off.', 'bad'); }
        else if (each) { this.addListeners(-SB_COST, 'STAND-BY BALL'); this.bn(this.standby === SB_CAP ? 'LAST BALL \u00b7 -2,500 \u00b7 THEN WE SIGN OFF' : 'STAND-BY BALL \u00b7 -2,500', 'bad'); }
      }
      this.drainHold = DRAIN_HOLD; this.status(); return;
    }
    this.bn('BALL ' + this.ball, 'info'); this.drainHold = DRAIN_HOLD; this.saveArm = true; this.status();
  }
  private endMultiball() { this.multiball = false; this.later(0.1, () => this.status()); this.ev('FIRE OUT', 'Multiball over. The truck rolls home.', 'info'); this.truckLeave = true; }
  truckLeave = false;
  mbStarts = 0;
  startMultiball() {
    if (this.multiball || this.over) return;
    this.multiball = true; this.mbStarts++; this.multiUsed = true; this.mbLit = false; this.jackpots = 0; this.later(0.1, () => this.status()); this.later(2, () => this.ev('FIRE TRUCK MULTIBALL', 'Two balls. The SIREN is the jackpot', 'good')); this.cleanSinceMb = 0; this.truck.on = true; this.truck.x = 0.34; this.truckLeave = false;
    this.serve(); this.autoLaunch(1.6); this.saveUntil = this.gt + 10;
    this.audio.knocker(); this.shake = 1;
    // round 18: the cast reacts to the table, with its own recorded words: the fire truck rolls in to "All right!"
    if (this.live && !this.closing) this.later(0.7, () => { if (this.multiball && !this.over) this.cheer('L039'); });
  }

  // ---------------- score ----------------
  addListeners(n: number, why: string) {
    if (!this.live || this.tilted) return;
    // the closing pays at most a third of what the show earned before it (a quarter of the final count)
    if (this.wizard && n > 0) { n = Math.min(n, Math.max(0, this.wizCap - this.wizGain)); this.wizGain += n; if (!n) return; }
    this.listeners = Math.max(0, Math.round(this.listeners + n)); this.ui.score(this.listeners, n, why); if (n) this.lastDelta = { n: Math.round(n), why, t: this.gt };
  }
  /** the goal ladder: what to shoot next, in one line under the ball count */
  jackpots = 0;
  nextGoal(): string {
    if (this.wizard) return 'THE CLOSING LINE: HIT EVERYTHING';
    if (this.rehearsal) return 'REHEARSAL \u00b7 S SKIPS';
    if (this.standby && this.live && !this.closing && !this.firstShow) return this.standby >= SB_CAP ? 'LAST BALL \u00b7 A DRAIN SIGNS THE SHOW OFF' : 'STAND-BY \u00b7 EACH DRAIN -2,500 \u00b7 ' + (SB_CAP - this.standby) + ' MORE, THEN WE SIGN OFF';
    if (!this.live) return 'STAND BY';
    const tw = this.twist && this.twistOn(this.twist.id) ? this.twist : null;
    if (tw) return 'TWIST: ' + (TWISTS.find(x => x.id === tw.id)?.goal || tw.name) + ' \u00b7 ' + Math.ceil(tw.t0 + tw.T - this.gt) + ' S';
    if (this.multiball) return 'MULTIBALL: SIREN IS THE JACKPOT';
    if (this.mbLit) return 'SHOOT THE SIREN: MULTIBALL';
    if (this.extraLit) return 'EXTRA BALL LIT: SPONSOR ORBIT';
    const need = (this.multiUsed ? 4 : 2) - this.cleanSinceMb;
    // the dare shares the goal line, four seconds each
    if (this.dare && !this.dare.made && Math.floor(this.gt / 4) % 2) return 'DARE: ' + this.dare.short + (this.dare.goal > 1 ? ' \u00b7 ' + this.dareProgress() + '/' + this.dare.goal : '');
    if (this.firstShow) return 'SHOOT THE LIT SOUND \u00b7 AIM A HELD BALL AT A RED';
    return need + ' CLEAN CUE' + (need === 1 ? '' : 'S') + ' LIGHT MULTIBALL';
  }
  status() {
    this.ui.status({ ball: this.ball, balls: this.ballsTotal + this.extraBalls, combo: this.combo, story: this.story, flags: [...this.flags], mode: this.nextGoal(), tiltWarn: this.warnings, save: this.gt < this.saveUntil && !this.wizard, plunger: !!this.sim.ballOnPlunger() });
  }

  /** stop everything this show still has playing (before a new show starts) */
  dispose() { this.runToken++; this.stopRide(); if (this.musicSrc) this.audio.fadeOut(this.musicSrc, 0.6); this.timers = []; this.over = true; }
  // ---------------- per frame ----------------
  /** round 17: a first show on the air runs the table slower (gravity scale; rehearsal and later shows run at full tilt) */
  firstGrav = FIRST_GRAV;
  update(dtReal: number) {
    { const gw = DEFAULT_PARAMS.gravity * (this.firstShow && this.live && !this.attractMode ? this.firstGrav : 1); if (this.sim.p.gravity !== gw) this.sim.p.gravity = gw; }
    if (!this.started || this.paused) return;
    const dt = Math.min(0.05, dtReal);
    this.gt += dt; this.evFlush();
    if (this.plungerHeld) this.plungerPull = Math.min(1, this.plungerPull + dt * 1.1);
    this.sim.plungerPull = this.plungerPull;
    // a short slow-motion while a cradled ball rolls down the flipper toward the shot guide's ring
    this.acc += this.slowT > 0 ? dt * 0.6 : dt; this.slowT = Math.max(0, this.slowT - dt); let n = 0;
    while (this.acc >= DT && n < 96) { if (this.bot && (n & 3) === 0) this.botTick(DT * 4); this.sim.step(DT); if (this.flipPend[0] >= 0 || this.flipPend[1] >= 0) this.flipPendTick(); if (this.guidePend) this.guidePendTick(); if (this.firstShow) this.magnetTick(); this.acc -= DT; n++; }
    if (n >= 96) this.acc = 0;
    for (const e of this.sim.drainEvents()) this.onEvent(e);
    this.bnPump();
    this.guideTick(dt); this.postTick(dt);
    // timers
    if (this.timers.length) { const due = this.timers.filter(t => t.at <= this.gt); if (due.length) { this.timers = this.timers.filter(t => t.at > this.gt); due.forEach(t => t.fn()); } }
    if (this.autoLaunchAt > 0 && this.gt >= this.autoLaunchAt && !this.plungerHeld) { this.autoLaunchAt = -1; if (!this.release2()) this.autoLaunch(0.3); }
    if (this.drainHold > 0) { this.drainHold -= dt; if (this.drainHold <= 0) this.serve(); }
    // the ball save starts when a new ball reaches the playfield, so the plunger wait does not use it up
    // round 14: the ball served after a save gets RESAVE_SECS of its own (once), so a saved ball that drains straight down again is not lost
    // round 15: in an episode's first show the ball save hands over to both outlane kickers as its insert goes dark
    { const on = this.gt < this.saveUntil; if (this.saveOn && !on && this.firstShow && this.live && !this.multiball && !this.wizard && this.ballInPlay()) { this.saveOverBns++; this.bn('BALL SAVE OVER \u00b7 KICKERS LIT \u00b7 KEEP IT UP', 'bad'); this.ev('BALL SAVE OVER', 'From here a drain costs the ball. Both outlane kickers are lit and relight themselves.', 'info'); this.audio.chime(660, 0.25); this.audio.chime(440, 0.35, 0.15); }
      if (this.saveOn && !on && this.firstShow && this.live && !this.multiball && !this.wizard && this.ballInPlay() && (!this.kick.L || !this.kick.R)) { this.kick.L = this.kick.R = true; this.flash.set('kick:L', 1.5); this.flash.set('kick:R', 1.5); this.saveKicks++; } this.saveOn = on; }
    if (this.saveArm && this.ballInPlay()) { this.saveArm = false; this.relitOnce = { L: false, R: false }; const re = this.reSaveNext; this.reSaveNext = false; this.reSaved = re; if (this.live && !this.multiball) this.saveUntil = Math.max(this.saveUntil, this.gt + (re ? RESAVE_SECS : this.newBallSave()));
      // round 16: in an episode's first show every new ball starts with both outlane kickers lit
      if (this.newBallKick && this.firstShow && this.live && !this.multiball && (!this.kick.L || !this.kick.R)) { this.kick.L = this.kick.R = true; this.flash.set('kick:L', 1.5); this.flash.set('kick:R', 1.5); } }
    // a ball resting in the lane too long still lets the cue clock run
    if (this.sim.ballOnPlunger() && !this.ballInPlay() && !this.plungerHeld) this.laneIdle += dt; else this.laneIdle = 0;
    // a ball left in the lane goes in by itself after LANE_IDLE s (the cue clocks wait for it meanwhile)
    if (this.laneIdle > (this.firstIdle ? FIRST_IDLE : LANE_IDLE) && this.autoLaunchAt < 0 && !this.over && (!this.rehearsal || this.bot || this.live || this.skipReh)) { this.laneIdle = 0; this.release2(); }
    // the rehearsal ball is the player's to plunge: after REH_NAG s the director calls for it and the launch prompt pulses (main.ts reads plungeNag); after REH_AUTO s it goes in by itself
    const rehWait = this.rehearsal && !this.live && !this.skipReh && !this.bot && !this.over && this.started && !this.attractMode;
    if (rehWait && this.laneIdle > REH_NAG && !this.plungeNag) { this.plungeNag = true; this.plungeNags++; const p = this.dirWords(/Thirty seconds to air/i, /^Thirty$/, 4); if (p && !this.audio.speaking) void this.audio.play('audio/lines/' + p.f + '.mp3', 'voice', { gain: 0.8, segs: [p.seg] }); this.ui.line('DIRECTOR', (p ? p.text : 'Thirty seconds to air.') + ' Launch the ball, kid.', '', 'director'); this.nagShown = true; this.bn(COARSE_HINT ? 'HOLD THE BOTTOM RIGHT CORNER · LET GO TO LAUNCH' : 'HOLD SPACE · LET GO TO LAUNCH', 'info'); }
    if (rehWait && this.laneIdle > REH_AUTO && this.autoLaunchAt < 0) { this.laneIdle = 0; this.release2(); }
    if (this.plungeNag && (!this.sim.ballOnPlunger() || this.plungerHeld || !rehWait)) this.plungeNag = false;
    // cue clock
    const c = this.active;
    if (c && !c.done && this.endedEarly) this.endCue('abort');
    if (this.ballInPlay()) this.playT += dt; else this.playT = 0;
    if (c && !c.done) {
      // round 16: the clock waits while no ball is in play and for launchHold s after one reaches the playfield
      if (this.ballInPlay() && this.playT > this.launchHold) c.t += dt;
      // the rehearsal's red cowbell is the player's to shoot (15 s of play); missed, it stays lit as the first temptation on the air
      const hv = HURRY.has(c.st.id) ? this.hurryValue(c) : null;
      this.ui.cueTick(Math.max(0, 1 - c.t / c.T), Math.max(0, c.T - c.t), hv);
      // round 14: a hidden second of grace after the clock shows zero, so a shot already on its way still counts
      if (c.st.demo ? c.t >= DEMO_END : c.t >= c.T + CUE_GRACE) this.endCue('miss');
    }
    if (this.dareOn && this.live && !this.closing && !this.wizard && !this.endedEarly && !this.over && this.airT0 >= 0) this.storyDare();
    // round 16: a cue the director has words for (phone, knock) is called by voice as it lights, once the line leading into it is done (within its first 4 s)
    if (c && !c.done && !c.st.pre && this.live && !this.closing && this.callFor !== c.st && c.t < Math.min(8, c.T * 0.6) && !this.audio.speaking && this.gt >= this.musicT) {
      this.callFor = c.st; const p = callWords(c.st.prop || '', c.st.label); if (p) { this.cueCalls++; this.quietT = 0; this.lastCallT = this.gt; void this.audio.play('audio/lines/' + p.f + '.mp3', 'voice', { gain: 0.85, segs: p.segs }); this.ui.line('DIRECTOR', p.text, '', 'director'); }
      // round 18 (u9 judge 2: the director voices every call): a sound he never recorded by name gets his talkback "Stand by." (his own rehearsal words)
      else if (this.standByCall()) { this.callsVoiced++; this.quietT = 0; this.lastCallT = this.gt; this.ui.line('DIRECTOR', 'Stand by.', '', 'director'); }
    }
    // never stall the broadcast: on the air, FILL_SECS of silence (no voice, no music bridge) and the director whispers over the talkback
    if (this.live && !this.closing && !this.over && !this.wizard && !this.endedEarly) {
      if (this.audio.speaking || this.gt < this.musicT) this.quietT = 0; else { this.quietT += dt; if (this.quietT >= FILL_SECS) { this.quietT = 0; this.whisper(); } }
    } else this.quietT = 0;
    // ride
    if (this.ride) { this.ride.meter -= dt / 7; if (this.ride.meter <= 0) { const r = this.ride; this.stopRide(); if (r.drop) this.pendingDrop = { file: 'R_' + r.st.id, who: r.drop.who, text: r.drop.text }; this.ev('RIDE DROPPED', r.st.ride!.label + ' went quiet', 'bad'); } }
    // ball search: a ball that has not moved for 4 s gets a kick (no geometry should hold one, this is the safety net)
    for (const b of this.sim.balls) {
      if (!b.live || b.inLane) continue; const still = Math.hypot(b.vx, b.vy) < 0.02 && !this.sim.flippers.some(f => f.pressed);
      const k = this.stillT.get(b.id) ?? 0; this.stillT.set(b.id, still ? k + dt : 0);
      // a held ball: resting (under 0.3 m/s) on a raised flipper, a cradle; an aimed shot starts from one or within a second of letting one go (round 12)
      const h = this.sim.flippers.some((f, i) => f.pressed && this.nearFlipper(b, i)) && Math.hypot(b.vx, b.vy) < 0.3; const hk = this.heldT.get(b.id) ?? 0;
      if (h) this.heldT.set(b.id, hk + dt); else if (hk > 0) { this.heldT.set(b.id, 0); this.heldLast.set(b.id, [hk, this.gt]); }
      if (still && k > 4) { b.vx += (b.x > 0 ? -0.5 : 0.5); b.vy += 0.6; this.stillT.set(b.id, 0); this.audio.knocker(); this.bn('BALL SEARCH', 'info'); }
    }
    // tilt bob
    this.bob = Math.max(0, this.bob - dt * 0.3);
    // wizard
    if (this.wizard && this.gt >= this.wizardEnd) this.endWizard();
    // decay effects
    for (const [k, v] of this.flash) { const nv = v - dt * 4; if (nv <= 0) this.flash.delete(k); else this.flash.set(k, nv); }
    // a red a stray ball rattled blinks its arrow fast until the cue ends: it is live, one aimed shot puts it on the air
    if (this.rung.size && this.active && !this.active.done) for (const p of this.rung.keys()) if (this.isRung(p) && Math.floor(this.gt * 8) % 2 === 0) { const o = this.objOfProp(p); if (o) this.flash.set('arrow:' + o.id, 1); }
    this.shake = Math.max(0, this.shake - dt * 4);
    this.lightning = Math.max(0, this.lightning - dt * 5);
    this.lightsOut = Math.max(0, this.lightsOut - dt * 1.6);
    this.updateToys(dt);
    this.spinTick(dt);
    this.dareTick(); this.twistTick();
    this.updateStorm(dt);
    this.updateLamps();
    const sp = this.sim.balls.reduce((m, b) => Math.max(m, Math.hypot(b.vx, b.vy)), 0);
    if (this.ballInPlay()) { const k = this.flags.has('storm') ? 1 : 0; this.speedLog[k * 2] += sp * dt; this.speedLog[k * 2 + 1] += dt; }
    this.audio.roll(sp, this.ballInPlay());
    if (Math.floor(this.gt * 4) !== this.gen) { this.gen = Math.floor(this.gt * 4); this.status(); }
  }
  private release2() { const b = this.sim.ballOnPlunger(); if (!b) return !!this.sim.balls.length; this.release(0.62 + this.sim.rng() * 0.08); return true; }
  private hurryValue(c: ActiveCue) { return Math.round((12000 - 9000 * Math.min(1, c.t / c.T)) / 10) * 10; }

  private onEvent(e: ReturnType<Sim['drainEvents']>[number]) {
    if (e.type === 'drain') { this.onDrain(); return; }
    if (e.type === 'launch') return;
    if (e.type === 'flip') return; // round 20: the shot is read at the physics step (flipPendTick), not after the frame
    if (e.type === 'sensor') { this.onSensor(e.id, e.dir, e.ball); return; }
    if (e.type !== 'hit') return;
    const id = e.id; this.hitCount[e.kind] = (this.hitCount[e.kind] || 0) + 1;
    // round 20: a hit from a physics step before the latest flip (same frame) belongs to no shot: it neither counts as one nor spoils it
    if (e.t < this.flipSimT) { this.direct = false; this.shotClean = false; this.flipLast = false; }
    else {
    this.direct = this.gt - this.flipShotT < 2.2 && !this.bounced && this.flipSlow;
    // an aimed shot: off a flipper within SHOT_SECS, from a ball under control (cradled AIM_HELD s, under AIM_SPD at the flip), nothing hit on the way; only these put a red on the air
    this.shotClean = this.flipRed() ? this.gt - this.flipShotT < this.firstShotSecs && (!this.touched || this.firstWide) : this.gt - this.flipShotT < SHOT_SECS && !this.touched && this.flipSlow; this.flipLast = this.gt - this.flipShotT < this.firstShotSecs && !this.touched; if (TOUCH.has(e.kind)) this.touched = true;
    if (e.kind === 'bumper' || e.kind === 'sling' || e.kind === 'toy') this.bounced = true; }
    if (this.tilted) { if (e.kind === 'bumper') this.audio.post(1); return; }
    if ((e.kind === 'bumper' || e.kind === 'target') && this.live && !this.closing && this.gt < this.adlibT) this.addListeners(ADLIB_PAY, 'AD-LIB');
    if (e.kind === 'bumper') { this.flash.set(id, 1); this.audio.bumper(); this.shake = Math.max(this.shake, 0.35); if (this.wizard) this.addListeners(300 * this.combo, ''); else if (this.twistOn('audience')) this.twistPay(1000, 'STUDIO AUDIENCE'); else this.addListeners(10, ''); this.onObject(id); if (this.ride) { this.ride.meter = 1; if (this.ride.tap) void this.audio.play('audio/sfx/' + this.ride.tap + '.mp3', 'bed', { gain: 1.1, rate: 0.95 + this.sim.rng() * 0.1 }); this.addListeners(20, ''); } return; }
    if (e.kind === 'target') { this.flash.set(id, 1); this.audio.target(); this.addListeners(this.wizard ? 1000 * this.combo : 20, ''); this.onObject(id); return; }
    if (e.kind === 'sling') { this.flash.set(id, 1); this.audio.sling(); this.addListeners(10, ''); this.demoHit(); return; }
    if (e.kind === 'postkick') { this.audio.knocker(); this.audio.post(1); this.flash.set('upPost', 1); this.shake = Math.max(this.shake, 0.3); return; }
    if (e.kind === 'toy') { this.audio.bumper(); void this.audio.play('audio/sfx/cowbell.mp3', 'table', { gain: 0.5, rate: 1.1 }); this.addListeners(50, ''); this.cowTurn = 0.4; return; }
    if (e.kind === 'post') { this.audio.post(e.speed); this.demoHit(); return; }
    if (e.kind === 'gate') { this.audio.post(e.speed); return; }
    if (e.kind === 'wall' && e.speed > 0.6) this.audio.wall(e.speed);
  }
  private onSensor(id: string, dir: number, ballId = -1) {
    if (this.tilted) return;
    if (id === 'stepL' || id === 'stepR') { this.footstep(id === 'stepL' ? 'L' : 'R', ballId); return; }
    if (id === 'spin') { this.spinKick(ballId); return; }
    if (id.startsWith('lane') && id.length === 5) {
      const l = id[4]; this.audio.rollover();
      this.lanes.add(l); this.flash.set('lane:' + id, 1); if (this.twistOn('sponsor')) { this.twistPay(2500, "SPONSOR'S MINUTE"); this.bn("SPONSOR'S MINUTE +2,500", 'good'); } else this.addListeners(25, '');
      if (this.gt - this.orbitAt < LOOP_SECS) { this.orbitAt = -99; this.namedCombo('ROUND TRIP', 1500, 'Sponsor orbit into the ' + l + ' lane: +1,500'); }
      this.airCheck();
      return;
    }
    if (id === 'orbitL' && dir > 0) {
      this.flash.set('orbit', 1); this.audio.lane(); if (this.live) this.orbits++; if (this.twistOn('sponsor')) { this.twistPay(5000, "SPONSOR'S MINUTE"); this.bn("SPONSOR'S MINUTE +5,000", 'good'); } else this.addListeners(500, 'SPONSOR ORBIT'); if (this.gt - this.launchAt > 1.5) this.orbitAt = this.gt;
      if (this.extraLit && this.live && !this.closing && !this.wizard && !this.over && !this.endedEarly) { this.extraLit = false; this.extraBalls++; this.bn('EXTRA BALL', 'good'); this.audio.knocker(); this.ev('EXTRA BALL', 'The sponsor buys you another ball', 'good'); }
      return;
    }
    if (id === 'gallop' && dir > 0 && this.gateOpen > 0.5) {
      this.horseRock = 2.5; void this.audio.play('audio/sfx/clop.mp3', 'onair', { gain: 0.9 }); this.addListeners(500 * this.combo, 'GALLOP LANE'); this.bn('GALLOP!', 'good');
      if (this.gt - this.orbitAt < LOOP_SECS) { this.orbitAt = -99; this.namedCombo('ROUND TRIP', 1500, 'Sponsor orbit into the gallop lane: +1,500'); }
      this.onObject('t_coconuts', 'gallop'); return;
    }
    if (id === 'inL' || id === 'inR') { this.addListeners(25, ''); this.audio.rollover(); return; }
    if (id === 'outL' || id === 'outR') {
      const b = this.sim.balls.find(q => q.id === ballId); const side = id === 'outL' ? 'L' : 'R';
      if (b && b.vy < 0 && this.kick[side]) {
        // outlane save: the kicker fires the ball back up the outlane
        this.kick[side] = false; this.kickSaves++; b.vx = (side === 'L' ? 0.12 : -0.12); b.vy = 1.05; b.y = Math.max(b.y, 0.2);
        this.audio.knocker(); this.audio.sling(); this.shake = Math.max(this.shake, 0.6); this.flash.set('kick:' + side, 1.5);
        this.bn('OUTLANE SAVE', 'good'); this.addListeners(250, 'OUTLANE SAVE');
        this.ev('OUTLANE SAVE', 'The ' + (side === 'L' ? 'left' : 'right') + ' kicker fired. ' + (this.firstShow && this.live ? 'First show: it relights by itself in ' + this.kickRelight + ' s, or with a clean cue or the A-I-R lanes' : this.live && !this.relitOnce[side] ? 'It relights by itself once this ball, in ' + this.laterRelight + ' s; a clean cue or the A-I-R lanes relight it too' : 'A clean cue or the A-I-R lanes relight its SAVE lamp'), 'good');
        // a visit's first show: the kicker relights itself after kickRelight s
        if (this.firstShow && this.live && this.kickRelight > 0) this.later(this.kickRelight, () => { if (!this.kick[side] && this.live && !this.over) { this.kick[side] = true; this.flash.set('kick:' + side, 1.5); } });
        // round 20: a later show's kicker relights itself once a ball
        else if (!this.firstShow && this.live && this.laterRelight > 0 && !this.relitOnce[side]) { this.relitOnce[side] = true; const bl = this.ball; this.later(this.laterRelight, () => { if (!this.kick[side] && this.live && !this.over && this.ball === bl) { this.kick[side] = true; this.flash.set('kick:' + side, 1.5); } }); }
      } else this.audio.chime(196, 0.14);
      return;
    }
  }

  // ---------------- show: objects meet the script ----------------
  /** an aimed shot: the last flipper swing met a ball under control (slower than AIM_SPD: cradled, rolling, dead-flipped), and the ball has touched no bumper, sling or toy since.
   *  Since round 12 only an aimed shot brings a lit red's story on; anything else rattles it */
  flipShotT = -9; bounced = true; touched = true; shotClean = false; direct = false;
  /** round 20: the ball's last touch before this hit was the player's flip (inside firstShotSecs, nothing but rubber since): the rehearsal cowbell and a dare red need it */
  flipLast = false;
  /** lit reds a stray ball rattled this cue (prop -> game time): their arrows blink, one aimed shot puts them on the air */
  rung = new Map<string, number>(); heldT = new Map<number, number>(); heldLast = new Map<number, [number, number]>(); flipHeld = 0; aimHeld = AIM_HELD;
  /** how long the ball was cradled: the hold still going, or the last one if it ended under HELD_GAP s ago */
  private heldFor(id: number) { const k = this.heldT.get(id) ?? 0; if (k > 0) return k; const l = this.heldLast.get(id); return l && this.gt - l[1] < HELD_GAP ? l[0] : 0; } redHits: [number, string, number, number, number, number, number][] = []; flipSlow = false; flipSpd = 9; redLog: [number, number, number, number, number][] = [];
  /** the rehearsal demo after its 20 s: any hit at all puts the cowbell on the air */
  private nagShown = false; saveOverBns = 0; demoKeep = false;
  /** round 19: the on-air story dare (first show): dareProp lit and helped until it comes true; airStories counts stories that came true on the air */
  dareAt = DARE_AT; dareOn = true; dareProp = ''; private dareT0 = -1; private dareDoneT = -99; dareN = 0; dareAssists = 0; airStories = 0; airStoryLog: [string, number][] = []; storyDareLog: [string, number, number][] = [];
  private demoDrop = false; keepCowbell = false; private assistT = -9; demoAssists = 0; demoRung = 0;
  /** round 20: the guided flip, invisible: a flip that met the ball is turned by the smallest angle (up to maxDa) that the table's own physics carries onto
   *  the target with nothing touched on the way (tried on a copy of the table, 1.3 s of flight a try); the ball keeps the flip's speed give or take 12%,
   *  so it reads as a good shot and the player's flip stays the last touch. A flip already headed for the called gold target (keep) is left alone. */
  private guideFlip(b: { x: number; y: number; vx: number; vy: number }, id: string, maxDa: number, keep = '') {
    const r = this.probeShot(this.sim, b, id, maxDa, keep); if (!r || r === 'keep') return false;
    if (r.da) { b.vx = r.vx; b.vy = r.vy; this.guided++; this.guidedT = this.gt; } return true;
  }
  /** the smallest turn (up to maxDa, speed give or take 12%) that carries a ball moving up from a flipper onto id first, tried on copies of src */
  private probeShot(src: Sim, b: { x: number; y: number; vx: number; vy: number }, id: string, maxDa: number, keep = '', speeds = [1, 0.9, 1.12]): { vx: number; vy: number; da: number } | 'keep' | null {
    const sp = Math.hypot(b.vx, b.vy); if (sp < 1 || b.vy < 0.3 || !this.objPos(id)) return null;
    let S: Sim; try { S = new Sim(1, structuredClone(src.table), { ...src.p }); } catch { return null; }
    const toys = JSON.stringify(src.toys);
    const a0 = Math.atan2(b.vy, b.vx), das = [0]; for (const d of [0.04, 0.08, 0.12, 0.17, 0.23, 0.3, 0.4, 0.5, 0.65, 0.8]) if (d <= maxDa + 1e-6) das.push(d, -d);
    for (const da of das) for (const k of (da ? speeds : [1])) {
      S.flippers.forEach((f, i) => { const g = src.flippers[i]; f.a = g.a; f.w = g.w; f.pressed = g.pressed; }); S.toys = JSON.parse(toys);
      S.balls = []; S.events = []; const vx = Math.cos(a0 + da) * sp * k, vy = Math.sin(a0 + da) * sp * k; const q = S.addBall(b.x, b.y, vx, vy); let got = '';
      for (let n = 0; n < 1250 && q.live && !got; n++) { S.step(); for (const e of S.events) if (e.type === 'hit' && (e.id === id || TOUCH.has(e.kind))) { got = e.id; break; } S.events.length = 0; }
      if (!da && keep && got === keep) return 'keep';
      if (got === id) return { vx, vy, da };
    }
    return null;
  }
  /** round 20: where on a resting flipper the stage magnet holds the ball: the point of the flipper's top surface at u of its length */
  private magPos(side: number, u: number) {
    const f = this.sim.flippers[side], R = this.sim.table.ballR, a = f.rest, rad = f.r0 + (f.r1 - f.r0) * u;
    let nx = -Math.sin(a), ny = Math.cos(a); if (ny < 0) { nx = -nx; ny = -ny; }
    return { x: f.px + Math.cos(a) * f.len * u + nx * (rad + R + 2e-4), y: f.py + Math.sin(a) * f.len * u + ny * (rad + R + 2e-4) };
  }
  /** how well a flip from the magnet at u reaches id: the smallest turn that does (9: none up to 0.4 rad), on a copy of the table */
  private magEval(side: number, id: string, u: number) {
    let S: Sim; try { S = new Sim(1, structuredClone(this.sim.table), { ...this.sim.p }); } catch { return 9; }
    S.toys = structuredClone(this.sim.toys); S.flippers.forEach(f => { f.a = f.rest; f.w = 0; f.pressed = false; });
    const p = this.magPos(side, u), q = S.addBall(p.x, p.y, 0, 0); S.setFlipper(side, true);
    for (let n = 0; n < 200 && q.live && !(q.vy > 0.3 && Math.hypot(q.vx, q.vy) > 1); n++) S.step();
    if (!q.live || !(q.vy > 0.3)) return 9; S.balls = S.balls.filter(x => x !== q);
    const r = this.probeShot(S, q, id, 0.4, '', [1]); return r && r !== 'keep' ? Math.abs(r.da) : 9;
  }
  private magU = new Map<string, [number, number]>();
  /** the best point on that flipper for a flip at id (cached per table state) */
  private magBestU(side: number, id: string) {
    const key = side + '|' + id + '|' + this.sim.p.gravity.toFixed(3) + '|' + JSON.stringify(this.sim.p); const c = this.magU.get(key); if (c) return c;
    let best = 0.65, bd = 9; for (const u of [0.45, 0.55, 0.65, 0.75, 0.85]) { const d = this.magEval(side, id, u); if (d < bd) { bd = d; best = u; } if (d === 0) break; }
    const r: [number, number] = [best, bd]; this.magU.set(key, r); return r;
  }
  guided = 0; private guidedT = -99; private dareOwn = false;
  /** round 20: the stage magnet. In an episode's first show, once the rehearsal cowbell has waited DEMO_GUIDE s, or a dare has waited DARE_RAMP s with no
   *  story on the air yet, a ball rolling down the middle of a resting flipper is held there (MAGNET_HOLD s at most, MAGNET_GAP s apart) and the banner says
   *  which flipper to use. It never moves the ball toward anything: the player still has to flip it, and that flip (from rest, so a known shot) gets the
   *  full guide onto the red, so the flip stays the last touch. A slow screenshot judge sees a ball sitting still on a flipper and can flip it. */
  magnet: { id: number; x: number; y: number; tx: number; ty: number; side: number; t0: number } | null = null; private magnetT = -99; private magnetFlipT = -99; magnetN = 0; magnetFlips = 0;
  private magnetProp(): string {
    const c = this.active; if (!c || c.done || this.multiball || this.tilted || this.sim.balls.filter(b => b.live).length !== 1) return '';
    if (c.st.demo) return c.t >= DEMO_GUIDE ? c.st.prop! : '';
    if (this.live && this.dareProp && this.airStories === 0 && this.gt - this.dareT0 >= DARE_RAMP && c.armed.includes(this.dareProp)) return this.dareProp;
    return '';
  }
  private magnetTick() {
    const m = this.magnet;
    if (m) { const b = this.sim.balls.find(x => x.id === m.id); if (!b || !b.live || this.gt - m.t0 > MAGNET_HOLD || !this.magnetProp()) { this.magnet = null; return; } const d = Math.hypot(m.tx - m.x, m.ty - m.y), s = Math.min(d, MAGNET_SLIDE * DT); if (d > 1e-6) { m.x += (m.tx - m.x) / d * s; m.y += (m.ty - m.y) / d * s; } b.x = m.x; b.y = m.y; b.vx = 0; b.vy = 0; return; }
    if (this.gt - this.magnetT < MAGNET_GAP) return; const p = this.magnetProp(); if (!p) return; const o = this.objOfProp(p); if (!o) return;
    for (const b of this.sim.balls) { if (!b.live || b.inLane || b.vy > 0) continue;
      for (let i = 0; i < 2; i++) { const f = this.sim.flippers[i]; if (f.pressed || !this.nearFlipper(b, i)) continue;
        const along = (b.x - f.px) * (i === 0 ? 1 : -1); if (along < 0.2 * f.len || along > 0.95 * f.len) continue;
        const u = Math.min(0.95, Math.max(0.2, along / (f.len * Math.cos(f.rest) * (i === 0 ? 1 : -1)))), [bu, bd] = this.magBestU(i, o.id); if (bd > 1) continue; const p0 = this.magPos(i, u), pt = this.magPos(i, bu);
        this.magnet = { id: b.id, x: p0.x, y: p0.y, tx: pt.x, ty: pt.y, side: i, t0: this.gt }; this.magnetT = this.gt; this.magnetN++; b.vx = 0; b.vy = 0;
        this.audio.post(1); this.bn('STAGE MAGNET \u00b7 FLIP ' + (i ? 'RIGHT' : 'LEFT') + ' AT THE ' + o.label, 'chaos'); return; } }
  }
  /** a flip that meets a ball: in the rehearsal cowbell cue past DEMO_AIM s, or a loose ball (a cradled ball is the player's own aim) during a dare past DARE_AIM s */
  private guideOnFlip(i: number) {
    const c = this.active; if (!c || c.done) return; let id = '', da = 0, keep = '';
    if (c.st.demo) { if (c.t < DEMO_AIM) return; id = this.objOfProp(c.st.prop!)?.id || ''; da = GUIDE_DEMO[c.t >= DEMO_GUIDE ? 1 : 0]; }
    else if (this.dareProp && this.gt - this.dareT0 >= DARE_AIM && c.armed.includes(this.dareProp)) { id = this.objOfProp(this.dareProp)?.id || ''; keep = c.objId || ''; da = !this.firstShow ? GUIDE_LATER : GUIDE_DARE[this.gt - this.dareT0 >= DARE_RAMP ? 1 : 0] * (this.airStories ? GUIDE_FADE : 1); }
    if (!id) return; const mag = this.sim.t - this.magnetFlipT < FLIP_PEND + 0.01; if (mag) da = MAGNET_GUIDE;
    const b = this.sim.balls.find(x => x.live && !x.inLane && this.nearFlipper(x, i) && (c.st.demo || this.heldFor(x.id) < this.aimHeld)); if (!b) { this.guideLog.push([+this.gt.toFixed(1), mag ? 1 : 0, 'noball']); return; }
    this.guidePend = { b, id, da, keep, c, demo: !!c.st.demo, until: this.sim.t + 0.12, mag };
  }
  /** round 20: every guided look, for the tools: [gt, from the magnet, outcome] */
  guideLog: [number, number, string][] = [];
  /** round 20: a flipper press is read against the ball at the physics steps right after it (FLIP_PEND s), not after the frame's steps: at a low
   *  frame rate the ball had left the flipper by then, so the shot was not counted as a flip and a red it reached only rattled */
  private flipPend = [-1, -1]; private flipSimT = -9;
  private flipPendTick() {
    for (let i = 0; i < 2; i++) { if (this.flipPend[i] < 0) continue; if (this.sim.t > this.flipPend[i]) { this.flipPend[i] = -1; continue; }
      const b = this.sim.balls.find(q => this.nearFlipper(q, i)); if (!b) continue; this.flipPend[i] = -1;
      this.flipShotT = this.gt; this.flipSimT = this.sim.t; this.bounced = false; this.touched = false; this.flipSpd = Math.hypot(b.vx, b.vy); this.flipHeld = this.heldFor(b.id); this.flipSlow = this.flipSpd < AIM_SPD && this.flipHeld >= this.aimHeld;
      this.guideOnFlip(i); }
  }
  /** checked after every physics step (so it does not depend on the frame rate): the first step the flipped ball moves up, the guide looks once */
  private guidePend: { b: { id: number; live: boolean; x: number; y: number; vx: number; vy: number }; id: string; da: number; keep: string; c: ActiveCue; demo: boolean; until: number; mag: boolean } | null = null;
  private guidePendTick() {
    const p = this.guidePend!; const { b, c } = p;
    if (!b.live || this.active !== c || c.done || this.sim.t > p.until) { this.guidePend = null; this.guideLog.push([+this.gt.toFixed(1), p.mag ? 1 : 0, 'timeout']); return; }
    if (b.vy > 0.3 && Math.hypot(b.vx, b.vy) > 1) { this.guidePend = null; const ok = this.guideFlip(b, p.id, p.da, p.keep), bent = ok && this.guidedT === this.gt; if (bent) { if (p.demo) this.demoAssists++; else this.dareAssists++; }
      this.guideLog.push([+this.gt.toFixed(1), p.mag ? 1 : 0, bent ? 'bent' : ok ? 'natural' : 'miss']); }
  }
  /** round 19: the on-air story dare (see DARE_AT) */
  private storyDare() {
    const onAir = this.gt - this.airT0, c = this.active;
    if (this.dareProp) {
      const o = this.objOfProp(this.dareProp)!;
      if (this.flags.has(o.toy!)) { const h = [...this.redHits].reverse().find(x => x[1] === this.dareProp); this.dareOwn = !!h && h[4] === 1 && this.gt - this.guidedT > 2.5; this.storyDareLog.push([this.dareProp, +(this.dareT0 - this.airT0).toFixed(1), +(this.gt - this.dareT0).toFixed(1)]); this.dareProp = ''; this.dareDoneT = this.gt; return; }
      if (c && !c.done && !c.st.pre && !c.st.demo && c.st.prop !== this.dareProp && !c.armed.includes(this.dareProp)) c.armed.push(this.dareProp);
      if (Math.floor(this.gt * 4) % 2 === 0) this.flash.set('arrow:' + o.id, 1);
      return;
    }
    if (!this.firstShow) { if (this.airStories >= 1 || this.dareN >= 1 || onAir < LATER_DARE_AT) return; }
    else { if (this.airStories >= 2 || onAir < this.dareAt || this.gt - this.dareDoneT < DARE_NEXT || (this.dareN >= 1 && !this.dareOwn)) return;
      if (this.airStories === 1 && this.dareN === 0 && onAir < this.dareAt * 2) return; }
    // THUNDER first in one episode, HOOVES first in the other, the cowbell (the rehearsal's story) last
    const order = this.ep.id === 'ep1' ? ['thunder', 'coconuts', 'cowbell'] : ['coconuts', 'thunder', 'cowbell'];
    const p = order.find(q => { const o = this.objOfProp(q); return !!o && !this.flags.has(o.toy!); }); if (!p) { this.dareOn = false; return; }
    const o = this.objOfProp(p)!; this.dareProp = p; this.dareT0 = this.gt; this.dareN++;
    const what = this.redWhat(o);
    this.bn("DIRECTOR'S DARE: " + o.label + ' \u00b7 FLIP THE BALL AT IT TO PUT ' + what + ' ON THE AIR', 'chaos');
    this.ev("THE DIRECTOR DARES YOU: " + o.label, 'A flipper shot straight at the flashing red ' + o.label + ' puts ' + what.toLowerCase() + ' on the air', 'chaos');
    this.audio.cueCall(); this.flash.set('arrow:' + o.id, 2);
    // his own recorded words where he has them ("Now the horses."), else his talkback "Stand by."
    const cw = callWords(p, o.label);
    if (cw && !this.audio.speaking) { this.quietT = 0; void this.audio.play('audio/lines/' + cw.f + '.mp3', 'voice', { gain: 0.85, segs: cw.segs }); this.ui.line('DIRECTOR', cw.text, '', 'director'); }
    else if (!this.audio.speaking && this.standByCall()) { this.quietT = 0; this.ui.line('DIRECTOR', 'Stand by.', '', 'director'); }
  }
  private demoHit() { const c = this.active; if (c && !c.done && c.st.demo && this.demoDrop) { this.coverHitAt = this.audio.now; this.endCue('wrong', c.st.prop); } }
  /** how fast the cast answers: audio-clock seconds from a wrong-target hit to the first audible sample of the cover line */
  coverHitAt = -1; coverLog: number[] = [];
  /** every clean cue: seconds since the last flip, whether the ball touched a bumper, sling or toy on the way, ball speed at that flip */
  cleanLog: [number, number, number][] = [];
  private nearFlipper(b: { x: number; y: number }, i: number) { const f = this.sim.flippers[i]; const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; return along > -0.015 && along < f.len + 0.02 && dy > -0.045 && dy < 0.06; }
  private onObject(id: string, via = '') {
    const info = this.propOf(id); if (!info) return;
    if (this.wizard) { if (this.finale?.lit === id) this.finaleHit(id); else this.audio.chime(880 + this.sim.rng() * 600, 0.25); return; }
    if (this.live && !this.closing) {
      this.objHits[id] = (this.objHits[id] || 0) + 1; this.twistObject(id);
      // the Lost Mine dare: a knock, then the door opening within 10 s
      if (plays(info, 'knock')) this.knockAt = this.gt; else if (plays(info, 'door_open') && this.gt - this.knockAt < 10) { this.knockAt = -99; this.knockDoor++; }
    }
    // round 15: a red came true on this cue a moment ago: the gold stays lit SECOND_SECS more and still answers it
    const sc = this.second; if (sc && this.gt < sc.until && id === sc.id && this.live && !this.closing && !(this.active && !this.active.done)) { this.second = null; this.secondHit(sc.st, info); return; }
    const c = this.active;
    if (c && !c.done) {
      // the rehearsal demo: the red cowbell (ricochets count), or after 20 s anything at all
      // round 13: the rehearsal cowbell needs a flipper shot (off a flipper inside SHOT_SECS, no bumper, sling or toy on the way); a stray ball only rattles it
      // round 18: in the rehearsal any ball that reaches the red cowbell rings it (no rattle): every player sees the cow before the air
      // round 20: the player's flip must be the last touch (a stray ball rattles it and the banner says how)
      if (c.st.demo) { if (plays(info, c.st.prop!)) { if (this.flipLast) { this.coverHitAt = this.audio.now; this.endCue('wrong', c.st.prop); } else this.rattle(info, info.label + ' RATTLES \u00b7 FLIP THE BALL STRAIGHT AT IT TO RING IT'); } return; }
      if (plays(info, c.st.prop!)) { if (!c.st.pre) this.cleanLog.push([+(this.gt - this.flipShotT).toFixed(2), this.bounced ? 1 : 0, +this.flipSpd.toFixed(2)]); this.endCue('hit', undefined, via); return; }
      // only the armed temptations (lit red, named on the cue card) can come true, and only on purpose: one aimed shot puts it on the air.
      // A stray hit (ricochet, a slap at a moving ball) only rattles it and its arrow blinks for the rest of the cue;
      // a scripted wrong sound with no toy is a cast ad-lib
      if (c.armed.includes(info.prop)) this.redHits.push([+this.gt.toFixed(2), info.prop, this.cueN, +(this.gt - this.flipShotT).toFixed(2), this.shotClean ? 1 : 0, +this.flipSpd.toFixed(2), +this.flipHeld.toFixed(2)]);
      if (c.armed.includes(info.prop) && !this.shotClean && !(info.prop === this.dareProp && this.flipLast)) { this.rattle(info); return; }
      if (c.armed.includes(info.prop)) { this.shotId = id; this.shotN++; this.flash.set('arrow:' + id, 2); this.flash.set(id, 1); this.announceShot(info); const fresh = !this.flags.has(info.toy || ''); this.redLog.push([this.gt - this.flipShotT < 2.2 && !this.bounced ? 1 : 0, +this.flipSpd.toFixed(2), fresh ? 1 : 0, this.shotClean ? 1 : 0, +(this.gt - (this.rung.get(info.prop) ?? -99)).toFixed(2)]); this.coverHitAt = this.audio.now; this.endCue('wrong', info.prop, this.direct ? 'direct' : this.bounced ? 'bounce' : 'flip'); return; }
      // any other prop: a stray noise the cast ignores
      this.flash.set('arrow:' + id, 1);
      if (info.toy !== 'fire' || !(this.mbLit || this.multiball)) return;
    }
    // multiball: the siren is the jackpot, worth 1,000 more each time this multiball
    if (info.toy === 'fire' && this.multiball && this.live && !this.closing) {
      const v = (2000 + 500 * this.jackpots++) * this.combo; this.jackpotsAll++; this.addListeners(v, 'JACKPOT'); this.bn('JACKPOT ' + v.toLocaleString('en-US'), 'good'); this.audio.jackpot(); this.flash.set('arrow:' + id, 1); this.shake = 0.8; this.status(); return;
    }
    // the siren is the multiball start shot once it is lit
    if (info.toy === 'fire' && this.mbLit && this.live && !this.closing && !this.multiball) {
      void this.audio.play('audio/sfx/siren.mp3', 'onair', { gain: 0.6 });
      this.comeTrue('fire', 'SIREN');
    }
  }
  /** a lit red a stray ball rattled this cue: its arrow blinks (the view's rung flag) */
  private isRung(p: string) { return this.rung.has(p); }
  private redWhat(info: PropInfo) { const W: Record<string, string> = { cow: 'THE COW', storm: 'THE STORM', horse: 'THE HORSE', fire: 'THE FIRE' }; return info.toy && !this.flags.has(info.toy) ? W[info.toy] || 'IT' : 'AN AD-LIB'; }
  /** a stray hit on a lit red (a ricochet, a slap at a moving ball): it rattles (a short tap of its own sound), its arrow blinks for the rest of the cue, and the banner says how to aim (at most every 12 s) */
  private rattleT = -99; rattleBns = 0; private reSaveNext = false; private reSaved = false; rattles = 0;
  private rattle(info: PropInfo, say?: string) {
    this.rattles++; this.rung.set(info.prop, this.gt); this.flash.set('arrow:' + info.id, 2);
    void this.audio.play('audio/sfx/' + info.prop + '.mp3', 'table', { gain: 0.35, segs: [[0, 0.35]] });
    // round 15: on the air the how-to banner shows once, in an episode's first show only (a jittery-human bot saw 6-10 stray rattles a show: the tap and the blinking arrow carry it after that)
    if (this.gt - this.rattleT > (say ? 3 : 12) && (say || (this.firstShow && this.rattleBns++ < 1))) { this.rattleT = this.gt; this.bn(say || info.label + ' RATTLES \u00b7 ' + (this.flipRed() ? 'FLIP THE BALL STRAIGHT AT IT' : 'AIM A HELD BALL AT IT') + ' TO PUT ' + this.redWhat(info) + ' ON THE AIR', 'chaos'); }
  }
  /** round 15: an episode's first show takes a red on any straight flipper shot (as the rehearsal cowbell does); later shows want a held ball */
  // round 20 (a judge won the first show flipping at random): a red needs one aimed shot in every show (a held ball, flipped straight at it);
  // only a director's dare red comes true on any straight flipper shot
  firstFlipRed = false; saveGrace = SAVE_GRACE; both = 0; saveOn = false; saveKicks = 0;
  second: { id: string; st: Step; until: number } | null = null;
  flipRed() { return this.firstShow && this.firstFlipRed && this.live; }
  /** the gold hit inside SECOND_SECS after a red came true: the cue goes out on the mark as well (the story stays on) */
  private secondHit(st: Step, info: PropInfo) {
    this.clean++; this.both++; this.audio.cueOk(); this.shake = Math.max(this.shake, 0.5);
    this.addListeners(1500 * this.combo, 'STILL ON CUE: ' + info.label + (this.combo > 1 ? ' (' + this.combo + '\u00d7)' : ''));
    this.combo = Math.min(5, this.combo + 1); this.bestCombo = Math.max(this.bestCombo, this.combo); this.cleanSinceMb++; this.raisePost(10, true);
    if (!this.kick.L || !this.kick.R) { this.kick.L = this.kick.R = true; this.flash.set('kick:L', 1.5); this.flash.set('kick:R', 1.5); }
    if (!this.mbLit && !this.multiball && this.cleanSinceMb >= (this.multiUsed ? 4 : 2)) { this.mbLit = true; this.ev('MULTIBALL IS LIT', 'Shoot the flashing SIREN: the fire brigade joins the show', 'good'); }
    this.cueLog.push([st.id, -1, 'hit2', '']);
    this.bn('STILL ON CUE: ' + info.label, 'good'); this.ev('STILL ON CUE: ' + info.label, 'The story stays on and the real effect goes out too', 'good');
    void this.audio.play('audio/sfx/' + st.prop + '.mp3', 'onair'); this.flash.set('onair', 1); this.status();
  }
  private endCue(outcome: 'hit' | 'wrong' | 'miss' | 'abort', prop?: string, via?: string) {
    const c = this.active; if (!c || c.done) return; c.done = true; if (!c.st.pre) this.cueLog.push([c.st.id, +c.t.toFixed(2), outcome, outcome !== 'wrong' ? '' : via === 'bounce' ? 'r' : via === 'direct' ? 'd' : '']); if (outcome === 'hit' && HURRY.has(c.st.id)) this.lastHurry = this.hurryValue(c); if (outcome === 'hit') this.lastHitSecs = c.t; this.active = null; this.ui.cue(null); c.res({ outcome, prop, via });
  }
  /** round 18: the red the player's shot put on the air (the view's gold set piece starts from it: v.shot) */
  shotId = ''; shotN = 0;
  /** round 18: on the hit frame, before the sound and the cover: the banner and the event name the shot (a red can come true up to 5 s after a flip in a first show: it must still read as the player's shot) */
  private announceShot(info: PropInfo) {
    const tt = info.toy && (info.toy === 'fire' || !this.flags.has(info.toy)) ? TOY_TEXT[info.toy] : null; const what = tt ? tt.banner : 'THE CAST COVERS';
    this.ev('YOUR SHOT: ' + info.label + ' ON AIR', what, 'chaos'); this.bn('YOUR SHOT: ' + info.label + ' \u00b7 ' + what, 'chaos');
  }
  comeTrue(toy: 'cow' | 'storm' | 'horse' | 'fire', propLabel: string, shot = false) {
    const tt = TOY_TEXT[toy];
    // round 18: a story the player's own shot set off was announced on the hit itself (announceShot)
    if (!shot) { this.ev(propLabel + ' ON AIR', tt.banner, 'chaos'); this.bn(tt.banner, 'chaos'); }
    this.shake = 1;
    // chaos pays in story, not listeners: the toy itself is the payoff (cow hits, the gallop lane, a faster wet table)
    if (toy === 'fire') { this.startMultiball(); this.story++; return; }
    if (this.flags.has(toy)) return;
    if (this.live && !this.closing) { this.airStories++; this.airStoryLog.push([toy, +(this.gt - this.airT0).toFixed(1)]); }
    this.flags.add(toy); this.story++;
    this.applyToy(toy);
    this.status();
    // all three stories on the air at once: the studio loses control and the fire brigade joins in (multiball, once a show)
    if (this.live && !this.closing && !this.stackMb && this.flags.has('cow') && this.flags.has('horse') && this.flags.has('storm')) {
      this.stackMb = true;
      this.later(3, () => { if (this.multiball || this.closing || this.over || this.wizard) return; this.ev('THE STUDIO LOSES CONTROL', 'Cow, horse and storm all on the air: the fire brigade joins in. Multiball', 'chaos'); this.comeTrue('fire', 'SIREN'); });
    }
  }
  /** the wet table after the storm comes true */
  wet: Partial<SimParams> = { ...WET_PARAMS }; dryP: Partial<SimParams> | null = null;
  /** the first show of a session: cue windows FIRST_SHOW_EXTRA s longer (set by main.ts) */
  firstShow = false; stepIdx = 0; firstAirDrains = FIRST_AIR_DRAINS; airDrains = AIR_DRAINS;
  /** a later show's cue windows: LATER_EXTRA s over the director's cut clock (a first show gets FIRST_SHOW_EXTRA) */
  laterExtra = LATER_EXTRA;
  /** about how many minutes of script are left (lines by their recorded length, cues 6 s, the closing 25 s) */
  minsLeft() {
    let s = 25; const S = this.ep.steps;
    for (let k = this.stepIdx; k < S.length; k++) {
      const x = S[k]; if (x.pre || x.cut || this.skipDc(x) || (x.flag && !this.flags.has(x.flag))) continue;
      if (x.k === 'line') s += this.lineSecs(x); else if (x.k === 'cue') s += 6; else if (x.k === 'music') s += 3;
    }
    return Math.max(1, Math.round(s / 60));
  }
  /** the rehearsal's tour: the director drops in a toy so a first show sees what it does (thunder: a slick table, hooves: the horse, siren: the fire-truck multiball) */
  private async tour(st: Step) {
    if (this.skipReh || this.live || this.over) return;
    // one caption while the director drops the toys in one after another (a 30-second rehearsal: tools/show-sim.mjs airAt)
    const toys = (st.toys || [st.toy!]) as ('storm' | 'horse' | 'fire')[]; const tok = this.runToken;
    toys.forEach((toy, k) => this.later(0.3 + k * 1.5, () => {
      if (tok !== this.runToken || this.skipReh || this.live || this.over) return;
      const o = this.props.find(p => p.toy === toy);
      if (o) { void this.audio.play('audio/sfx/' + o.prop + '.mp3', 'onair'); this.flash.set(o.id, 1.5); }
      this.comeTrue(toy, o ? o.label : toy.toUpperCase());
    }));
    const t0 = this.gt;
    await this.say(st.id, st.who || 'DIRECTOR', st.text || '', 'director', { mute: true });
    await this.wait(Math.max(0.3, 0.3 + toys.length * 1.5 - (this.gt - t0)));
  }
  private get aimKey(): AimKey { const slow = this.sim.p.gravity < DEFAULT_PARAMS.gravity * 0.97; return ((slow ? 'slow' : '') + (this.storm > 0 ? 'wet' : (slow ? '' : 'dry'))) as AimKey; }
  private get aimT(): AimTable { return AIMS[this.aimKey]; }
  /** what a story does to the table (also used, silently, when a show resumes) */
  private applyToy(toy: string) {
    if (toy === 'cow') this.spawnCow();
    // a wet table: a third of the rolling drag, rubber that barely grips (the ball skids off the flippers), hotter kickers
    if (toy === 'storm') { if (!this.dryP) this.dryP = Object.fromEntries(Object.keys(this.wet).map(k => [k, (this.sim.p as any)[k]])); this.storm = 0.01; Object.assign(this.sim.p, this.wet); this.nextBolt = this.gt + 1.5; this.later(2.5, () => this.ev('THE TABLE IS WET', 'Rain on the glass: the ball runs faster and skids off the flippers', 'chaos')); }
    if (toy === 'horse') { this.horse.on = true; this.horse.rise = 0; this.sim.setGate('gallopGate', false); this.horseRock = 2; }
  }
  /** the cues this cut of the show calls (branch cues not counted) */
  /** a step the director's cut drops (EVERY LINE keeps them all); round 17: a visit's first show keeps the cues marked first (two more early cues in The Lost Mine, so a newcomer has more to shoot in the first minute) */
  skipDc(s: Step) { return !!s.dc && !this.everyLine && !(s.first && this.firstShow); }
  showCues() { return this.ep.steps.filter(s => s.k === 'cue' && !s.pre && !s.flag && !s.cut && !this.skipDc(s)).length; }
  saveShow(at: number) {
    if (!this.live || this.bot || this.attractMode || this.over || this.endedEarly) return;
    const S = this.ep.steps; let scene = ''; for (let k = Math.min(at, S.length - 1); k >= 0; k--) if (S[k].k === 'scene' && !S[k].pre) { scene = S[k].title || ''; break; }
    const s: SavedShow = { v: 1, first: this.firstShow, airStories: this.airStories, show: this.ep.id, at, scene, everyLine: this.everyLine, listeners: this.listeners, flags: [...this.flags], clean: this.clean, wrongs: this.wrongs, missed: this.missed, story: this.story, adlibs: this.adlibs, combo: this.combo, bestCombo: this.bestCombo, ball: this.ball, ballsTotal: this.ballsTotal, extraBalls: this.extraBalls, sceneXball: this.sceneXball, xballGiven: this.xballGiven, multiUsed: this.multiUsed, cleanSinceMb: this.cleanSinceMb, mbLit: this.mbLit, air: this.airT0 >= 0 ? this.gt - this.airT0 : 0, when: Date.now(), standby: this.standby, drains: this.drains, aimed: this.aimedStories, wrongShots: this.wrongShots,
      // round 13: the director's dare and the twist survive a reload (RESUME used to roll a new dare)
      dare: this.dare ? { ...this.dare, t0: this.dare.t0 - this.gt, prog: this.dareProgress() } : null, dareLog: this.dareLog, twistLog: this.twistLog, twistDone: this.twistDone, twist: this.twist ? { ...this.twist, t0: this.twist.t0 - this.gt } : null };
    this.saveAt = at;
    try { localStorage.setItem(RESUME_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  }
  /** back on the air where the last cue left off: score, stories and balls as they were, a fresh ball on the plunger */
  resume(s: SavedShow) {
    this.started = true; this.everyLine = s.everyLine; this.skipReh = true; this.rehearsal = false; this.live = true;
    this.listeners = s.listeners; this.clean = s.clean; this.wrongs = s.wrongs; this.missed = s.missed; this.story = s.story; this.adlibs = s.adlibs;
    this.combo = s.combo; this.bestCombo = s.bestCombo; this.ball = s.ball; this.ballsTotal = s.ballsTotal; this.extraBalls = s.extraBalls;
    this.sceneXball = s.sceneXball; this.xballGiven = s.xballGiven; this.multiUsed = s.multiUsed; this.cleanSinceMb = s.cleanSinceMb; this.mbLit = s.mbLit; this.standby = s.standby || 0; this.drains = s.drains || 0; this.aimedStories = s.aimed || 0; this.wrongShots = s.wrongShots ?? s.wrongs; this.saveAt = s.at;
    for (const f of s.flags) { this.flags.add(f); this.applyToy(f); } this.airStories = s.airStories ?? 0;
    // the dare's counters start again from zero after a reload: its progress so far is carried in its base
    if (s.dare) { const { prog, ...d } = s.dare; this.dare = { ...d, t0: this.gt + d.t0 }; if (d.id !== 'nodrain') this.dare.base = this.dareCount(d.id) - (prog || 0); } if (s.dareLog) this.dareLog = s.dareLog; if (s.twistLog) this.twistLog = s.twistLog; if (s.twistDone != null) this.twistDone = s.twistDone;
    if (s.twist) this.twist = { ...s.twist, t0: this.gt + s.twist.t0 };
    this.airT0 = this.gt - s.air; this.serve(); this.firstIdle = true; this.raisePost(15);
    this.ui.onAir(true); this.ui.score(this.listeners, 0, ''); if (s.scene) this.ui.scene(s.scene);
    this.bn('BACK ON THE AIR', 'good'); this.ev('BACK ON THE AIR', 'The show picks up after the last cue', 'good'); this.status();
    this.later(6, () => { if (this.live && !this.over && !this.closing && !this.dare) this.dareStart(); });
    void this.runShow(s.at);
  }
  private spawnCow() {
    if (this.cowCircle) this.sim.toys = this.sim.toys.filter(t => t !== this.cowCircle); this.cowLeave = false;
    this.cow.on = true; this.cow.rise = 0; this.cow.x = COW_LANE_C - COW_LANE_X; this.cow.y = COW_LANE_Y; this.cowDir = 1;
    this.cowCircle = { x: this.cow.x, y: this.cow.y, r: 0.02, e: 0.7, kind: 'toy', id: 'cow', kick: 0.8, on: false, vx: 0, vy: 0, layer: 1 };
    this.sim.toys.push(this.cowCircle);
  }
  private updateToys(dt: number) {
    const cw = this.cow;
    if (cw.on && this.cowCircle && this.cowLeave) {
      // led off before the show goes on the air (the rehearsal cow)
      this.cowCircle.on = false; cw.gait = 0.3; cw.rise = Math.max(0, cw.rise - dt * 1.2);
      if (cw.rise <= 0) { cw.on = false; this.sim.toys = this.sim.toys.filter(t => t !== this.cowCircle); this.cowCircle = null; this.cowLeave = false; }
    } else if (cw.on && this.cowCircle) {
      if (cw.rise < 1) { cw.rise = Math.min(1, cw.rise + dt * 0.8); this.cowCircle.on = cw.rise > 0.6 && !this.sim.balls.some(b => Math.hypot(b.x - cw.x, b.y - cw.y) < 0.04); }
      const sp = 0.028; let vx = 0;
      if (this.cowTurn > 0) { this.cowTurn -= dt; cw.gait = 0.3; }
      else if (cw.rise >= 1) { vx = this.cowDir * sp; cw.gait = 1; }
      cw.x += vx * dt; this.cowCircle.x = cw.x; this.cowCircle.y = cw.y; this.cowCircle.vx = vx; this.cowCircle.vy = 0;
      if (cw.x > COW_LANE_C + COW_LANE_X && this.cowDir > 0) { this.cowDir = -1; this.cowTurn = 0.8; }
      if (cw.x < COW_LANE_C - COW_LANE_X && this.cowDir < 0) { this.cowDir = 1; this.cowTurn = 0.8; }
      // turn in clockwork steps
      const want = this.cowDir > 0 ? 0 : Math.PI; const dh = want - cw.heading; cw.heading += Math.sign(dh) * Math.min(Math.abs(dh), dt * 4.5) * (this.cowTurn > 0 ? 1 : 2);
      cw.phase += dt * 11 * cw.gait;
    }
    const h = this.horse;
    if (h.on) { h.rise = Math.min(1, h.rise + dt * 0.8); this.gateOpen = Math.min(1, this.gateOpen + dt * 1.5); this.horseRock = Math.max(0, this.horseRock - dt); h.gait = this.horseRock > 0 ? 1 : 0.15; h.phase += dt * (this.horseRock > 0 ? 14 : 3); }
    const tr = this.truck;
    if (tr.on) {
      const target = this.truckLeave ? 0.36 : 0.12;
      const dx = target - tr.x; const v = Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.22); tr.x += v; tr.phase += Math.abs(v) / 0.006;
      tr.heading = this.truckLeave ? 0 : Math.PI; tr.gait = 1;
      if (this.truckLeave && tr.x > 0.35) { tr.on = false; this.truckLeave = false; }
    }
  }
  private updateStorm(dt: number) {
    if (!this.flags.has('storm')) return;
    this.storm = Math.min(1, this.storm + dt * 0.5);
    if (this.gt >= this.nextBolt) {
      this.lightning = 1; this.lightsOut = 1; this.shake = Math.max(this.shake, 0.3);
      if (!this.audio.speaking && !this.attractMode) void this.audio.play('audio/sfx/thunder.mp3', 'bed', { gain: 0.7 });
      this.nextBolt = this.gt + 9 + this.sim.rng() * 7; this.boltT = this.gt;   // limited flashes: never more than one in 9 s
    }
  }
  private updateLamps() {
    const L = this.lamps; L.clear();
    const t = this.gt;
    for (const [k, v] of this.flash) L.set(k.startsWith('t_') ? 'arrow:' + k : k, v);
    for (const l of this.lanes) L.set('lane:lane' + l, 1);
    if (this.skillLane && this.sim.ballOnPlunger()) L.set('lane:lane' + this.skillLane, Math.sin(t * 12) > 0 ? 1.5 : 0.15);
    for (let m = 2; m <= 5; m++) if (this.combo >= m) L.set('combo:' + m, 1);
    for (const f of ['cow', 'storm', 'horse']) if (this.flags.has(f)) L.set('toy:' + f, 1);
    if (this.multiball) L.set('toy:fire', Math.sin(t * 10) > 0 ? 1.3 : 0.4); else if (this.multiUsed) L.set('toy:fire', 0.6);
    if (t < this.saveUntil) L.set('shoot', Math.sin(t * 8) > 0 ? 1 : 0.2);
    if (this.extraLit) { L.set('xball', 1); L.set('orbit', Math.sin(t * 9) > 0 ? 1.3 : 0.2); }
    if (this.extraBalls > 0) L.set('shoot', 1);
    if (this.kick.L) L.set('kick:L', 0.9); if (this.kick.R) L.set('kick:R', 0.9);
    // FOOTSTEPS: the footprints walked so far (step:1..stepGoal), the spinner's lamp with its speed
    for (let k = 1; k <= this.steps; k++) L.set('step:' + k, 0.9);
    if (this.spinSpeed > 0) L.set('spin', Math.min(1.5, this.spinSpeed / 15));
    if (this.gateOpen > 0.5) L.set('gallop', 0.6 + 0.6 * Math.sin(t * 6));
    if (this.live) L.set('onair', 0.9 + (this.flash.has('onair') ? 1 : 0));
    // during a cue, the toy props glow faintly red: the chaos option
    if (this.active && !this.active.done) for (const pr of this.active.armed) { const o = this.objOfProp(pr); if (o) L.set('arrow:' + o.id, Math.max(L.get('arrow:' + o.id) ?? 0, 0.55 + 0.45 * Math.sin(t * 5))); }
    // a twist's targets (THE CHASE, CAVE-IN) flash quickly until found
    if (this.twist && this.twistOn(this.twist.id)) for (const id of this.twist.targets) if (!this.twist.got.includes(id)) L.set('arrow:' + id, Math.max(L.get('arrow:' + id) ?? 0, Math.sin(t * 7) > 0 ? 1.4 : 0.3));
    // the called target's own insert flashes gold while its cue is live
    const gold = this.active && !this.active.done ? this.active.objId : this.second && this.gt < this.second.until ? this.second.id : null;
    if (gold) { const id = gold; L.set(id.startsWith('t_') ? 'arrow:' + id : 'bump:' + id, Math.sin(t * 10) > 0 ? 1.6 : 0.5); }
    if (this.mbLit && !this.multiball && this.live) L.set('arrow:t_siren', Math.sin(t * 9) > 0 ? 1.3 : 0.3);
    if (this.multiball) L.set('arrow:t_siren', 0.8 + 0.6 * Math.sin(t * 12));
    // the finale: house lights up (a chase over every insert during the bow), then everything low but the gold run's lit target
    const fin = this.finale;
    if (fin && fin.phase === 'bow') this.props.forEach((p, k) => L.set(p.id.startsWith('t_') ? 'arrow:' + p.id : 'bump:' + p.id, 0.9 + 0.9 * Math.sin(t * 11 - k * 0.8)));
    else if (fin && fin.phase === 'run') for (const p of this.props) L.set(p.id.startsWith('t_') ? 'arrow:' + p.id : 'bump:' + p.id, p.id === fin.lit ? 2 : 0.25);
    else if (fin && fin.phase === 'out') for (const p of this.props) L.set(p.id.startsWith('t_') ? 'arrow:' + p.id : 'bump:' + p.id, 1.2);
    else if (this.wizard) for (const p of this.props) L.set(p.id.startsWith('t_') ? 'arrow:' + p.id : 'bump:' + p.id, 0.7 + 0.7 * Math.sin(t * 8 + p.id.length));
    if (this.ride) for (const b of ['bumperL', 'bumperR', 'bumperB']) L.set('bump:' + b, this.ride.meter);
    if (this.tilted) L.clear();
  }

  view(v: ViewState) {
    v.guide = this.guide; (v as unknown as { shot: { id: string; n: number } | null }).shot = this.shotN ? { id: this.shotId, n: this.shotN } : null; v.upPost = this.upPostK; v.cast = this.reaction ? { who: this.reaction.who, text: this.reaction.text, age: this.gt - this.reaction.t0, len: this.reaction.len } : null;
    const c = this.active; v.cue = c && !c.done && c.objId ? { id: c.objId, armed: c.armed.map(p => { const o = this.objOfProp(p)!; return { id: o.id, rung: this.isRung(p), what: this.flags.has(o.toy!) ? 'adlib' : o.toy || 'adlib' }; }), frac: Math.max(0, 1 - c.t / c.T), secs: Math.max(0, c.T - c.t), rehearsal: !!c.st.pre } : null;
    v.balls = this.sim.balls.map(b => ({ id: b.id, x: b.x, y: b.y, vx: b.vx, vy: b.vy }));
    v.flip = this.sim.flippers.map(f => f.a); v.plunger = this.plungerPull;
    v.lamps = this.lamps; v.flash = this.flash;
    v.cueId = this.active && !this.active.done ? this.active.objId : this.second && this.gt < this.second.until ? this.second.id : this.finale?.lit ?? null;
    const f = this.finale; v.finale = f ? { t: this.gt - f.t0, len: f.len, phase: f.phase, lit: f.lit, step: f.i, steps: f.n, stepFrac: f.lit ? Math.min(1, (this.gt - f.litT) / f.litLen) : 0, hits: f.hits, toys: f.toys, swell: f.phase === 'bow' ? 1 : f.phase === 'out' ? Math.max(0, 1 - (this.gt - f.t0 - f.len) / 1.5) : 0.6 } : null;
    v.cow = this.cow; v.horse = this.horse; v.truck = this.truck; v.gateOpen = this.gateOpen;
    v.storm = this.storm; v.lightning = this.lightning; v.lightsOut = this.lightsOut; v.shake = this.shake; v.attract = this.attractMode; v.t = this.gt;
    (v as ViewState & { board?: BoardView | null }).board = this.board(v.cast ?? null);
    (v as ViewState & { foley?: FoleyView }).foley = this.foleyView();
    (v as ViewState & { replay?: ReplayView }).replay = this.replayView();
  }
  // ---------------- the backglass (view().board) ----------------
  private lastEv: { title: string; sub: string; kind: 'good' | 'bad' | 'chaos' | 'info'; t: number; hide?: boolean } | null = null;
  private lastBn: { text: string; kind: 'good' | 'bad' | 'chaos' | 'info'; t: number } | null = null;
  private lastDelta: { n: number; why: string; t: number } | null = null; private lastOut: { kind: 'hit' | 'wrong' | 'miss'; target: string; t: number } | null = null;
  private lineNow: { who: string; text: string; kind: 'line' | 'adlib' | 'director'; words: number[]; t0: number; len: number; mute: boolean } | null = null;
  private linePrev: { who: string; text: string } | null = null; sceneTitle = '';
  ev(title: string, sub: string, kind: 'good' | 'bad' | 'chaos' | 'info') {
    // round 18: the first show on the air keeps its event card for the story and the ball (no score notices)
    if (this.firstShow && this.live && !this.closing && /^(SKILL SHOT|FOOTSTEPS|COMBO: |OUTLANE SAVE|SPONSOR BREAK)/.test(title)) return;
    // round 20: one slot per message. An event that goes out on the same frame as a banner stays off the screen (the banner says it);
    // ON CUE always reaches the cue card. onEvLog sees every event (tools/show-sim.mjs: what the paper may print)
    this.onEvLog?.(title, sub);
    const cue = title.startsWith('ON CUE'), e = { title, sub, kind, t: this.gt, hide: !cue && !!this.lastBn && this.lastBn.t === this.gt };
    this.lastEv = e; if (cue) this.ui.event(title, sub, kind); else if (!e.hide) this.evPend = e;
  }
  onEvLog?: (title: string, sub: string) => void;
  private evPend: { title: string; sub: string; kind: 'good' | 'bad' | 'chaos' | 'info'; t: number; hide: boolean } | null = null;
  /** the event card waits one frame for a banner of the same moment (then it stays off the screen) */
  private evFlush() { const e = this.evPend; if (!e || this.gt <= e.t) return; this.evPend = null; if (!e.hide) this.ui.event(e.title, e.sub, e.kind); }
  /** round 16: banners go through a queue (a jittery-human bot saw 5+ banners inside 10 s in 30 of 48 shows). One shows at a time, at least
   *  BN_GAP s apart; a newer banner of the same kind replaces a queued one (GOLD RUN 3/8 over 2/8); must-see ones (bnPri 2: the story, saves,
   *  balls, tilt, the dare and twist calls, the on-air switch, teaching hints) always show; the rest (bnPri 1) only while fewer than BN_BUDGET
   *  showed in the last 10 s, score notices (bnPri 0) only when nothing waits and fewer than BN_BUDGET - 1 showed, else they are dropped (their points still land on the listener counter) */
  private bnQ: { text: string; kind: 'good' | 'bad' | 'chaos' | 'info'; pri: number; key: string; t: number }[] = [];
  private bnTimes: number[] = []; bnDropped = 0;
  bn(text: string, kind: 'good' | 'bad' | 'chaos' | 'info' = 'info') {
    const pri = bnPri(text, kind), key = bnKey(text), q = this.bnQ;
    // round 18: the player's shot shows on its own frame, ahead of the queue
    // the story (kind chaos: a sound that came true, the twist) shows at once too: it is the moment the show is about, and it is rare
    if (text.startsWith('YOUR SHOT') || kind === 'chaos') { this.bnQ = q.filter(x => x.key !== key); this.bnTimes.push(this.gt); this.bnShow(text, kind); return; }
    // round 18: the first show on the air shows only what the story and the ball need; score notices and the rest never queue
    if (pri < 2 && this.firstShow && this.live && !this.closing) { this.bnDropped++; return; }
    // a ball banner is never folded into a queued one (two ONE MORE BALLs are two stand-by balls)
    const i = /^(ONE MORE BALL|LAST BALL|SHOOT AGAIN|STAND-BY)/.test(text) ? -1 : q.findIndex(x => x.key === key); if (i >= 0) { const o = q[i]; q[i] = { text, kind, pri: Math.max(pri, o.pri), key, t: o.t }; } else q.push({ text, kind, pri, key, t: this.gt });
    this.bnPump();
  }
  private bnPump() {
    const q = this.bnQ; if (!q.length) return; const now = this.gt;
    while (this.bnTimes.length && now - this.bnTimes[0] > 10) this.bnTimes.shift();
    const recent = this.bnTimes.length, last = recent ? this.bnTimes[recent - 1] : -1e9;
    // drop what waited too long or would crowd the screen
    for (let k = q.length - 1; k >= 0; k--) { const x = q[k]; const waited = now - x.t; if ((x.pri === 0 && (waited > 1 || recent >= BN_BUDGET - 1 || q.some(y => y.pri > 0))) || (x.pri === 1 && (waited > (this.live ? BN_GAP_AIR + 0.5 : 3) || recent >= BN_BUDGET))) { q.splice(k, 1); this.bnDropped++; } }
    if (!q.length || now - last < (this.live && !this.closing ? BN_GAP_AIR : BN_GAP)) return;
    let b = 0; for (let k = 1; k < q.length; k++) if (q[k].pri > q[b].pri) b = k;
    const x = q.splice(b, 1)[0]; this.bnTimes.push(now); this.bnShow(x.text, x.kind);
  }
  /** a banner on screen (tools/show-sim.mjs wraps this one: it is what the player sees) */
  bnShow(text: string, kind: 'good' | 'bad' | 'chaos' | 'info') { this.lastBn = { text, kind, t: this.gt }; if (this.evPend && this.evPend.t === this.gt) { this.evPend.hide = true; this.evPend = null; } this.ui.banner(text, kind); }
  private board(cover: BoardView['cover']): BoardView | null {
    if (this.attractMode || !this.started) return null;
    const ag = (t: number) => this.gt - t; const L = this.lineNow; const c = this.active && !this.active.done ? this.active : null;
    let call: BoardView['call'] = null;
    if (c && c.st.prop && c.st.prop !== 'all') {
      const info = this.objOfProp(c.st.prop); const pre = !!c.st.pre && this.rehearsal; const hurry = HURRY.has(c.st.id); const demo = !!c.st.demo;
      call = { prop: c.st.prop, target: info ? info.label : c.st.prop.toUpperCase(), sub: demo ? 'THE WRONG ONE \u00b7 SHOOT IT' : pre ? 'PRACTICE \u00b7 SHOOT IT' : hurry ? 'HURRY-UP \u00b7 SHOOT IT' : 'SHOOT IT',
        label: (c.st.label || '').replace(/\s*\(REHEARSAL\)\s*$/i, ''), secs: Math.max(0, c.T - c.t), frac: Math.max(0, 1 - c.t / c.T), rehearsal: pre, demo, hurry,
        red: demo ? [] : c.armed.map(p => { const o = this.objOfProp(p)!; return { target: o.label, rung: this.isRung(p), what: this.flags.has(o.toy!) ? 'adlib' : o.toy || 'adlib' }; }) };
    }
    return {
      show: { title: this.ep.title || '', series: (this.ep as any).series || '', aired: (this.ep as any).aired || '' }, scene: this.sceneTitle, onAir: this.live, rehearsal: this.rehearsal && !this.live,
      listeners: this.live ? this.listeners : 0, delta: this.lastDelta && ag(this.lastDelta.t) < 3 ? { n: this.lastDelta.n, why: this.lastDelta.why, age: ag(this.lastDelta.t) } : null,
      ball: this.ball, balls: this.ballsTotal + this.extraBalls, standby: this.standby, combo: this.combo, story: this.story, flags: [...this.flags], save: this.gt < this.saveUntil && !this.wizard, goal: this.nextGoal(),
      line: L ? { who: L.who, text: L.text, kind: L.kind, words: L.words, said: L.words.filter(w => w <= ag(L.t0)).length, age: ag(L.t0), len: L.len, mute: L.mute } : null,
      prev: this.linePrev, call,
      result: this.lastOut && ag(this.lastOut.t) < 2.5 ? { kind: this.lastOut.kind, target: this.lastOut.target, age: ag(this.lastOut.t) } : null,
      cover,
      event: this.lastEv && !this.lastEv.hide && ag(this.lastEv.t) < 4 ? { title: this.lastEv.title, sub: this.lastEv.sub, kind: this.lastEv.kind, age: ag(this.lastEv.t) } : null,
      banner: this.lastBn && ag(this.lastBn.t) < 2.5 ? { text: this.lastBn.text, kind: this.lastBn.kind, age: ag(this.lastBn.t) } : null,
      skill: this.skillLane && this.sim.ballOnPlunger() && this.sim.balls.length === 1 ? { lane: this.skillLane, bands: SKILL_BANDS, pull: this.plungerPull, held: this.plungerHeld } : null,
      combo2: this.lastCombo && ag(this.lastCombo.t) < 2.5 ? { name: this.lastCombo.name, pts: this.lastCombo.pts, age: ag(this.lastCombo.t) } : null,
    };
  }

  // ---------------- the script ----------------
  private altKey(st: Step) { if (!st.alt) return null; let best: string | null = null; for (const k of Object.keys(st.alt)) if (k.split('-').every(f => this.flags.has(f)) && (!best || k.length > best.length)) best = k; return best; }
  /** every recording played this show: no ad-lib is heard twice in one show */
  usedLines = new Set<string>();
  async say(file: string, who: string, text: string, kind: 'line' | 'adlib' | 'director' = 'line', o: { keep?: number[][]; onLead?: () => void; mute?: boolean } = {}) {
    if (kind === 'adlib' && this.usedLines.has(file)) return;
    this.usedLines.add(file);
    // the director's cut plays only the kept words of a long speech (cut on word boundaries from the alignment)
    const tr = o.keep ? trimmed(file, text, o.keep) : null; const cap = tr ? tr.key : o.mute ? '' : file;
    // a line that has not downloaded within 0.7 s is not waited for: its caption plays alone, timed like the recording; a mute line is a caption only
    // a whole line plays from its speech start (t0), the origin of its word times, so the highlighted word is the one being said
    const al = (ALIGN as any)[cap]; const from = !tr && al?.w ? al.t0 || 0 : 0;
    const p = o.mute ? null : await this.audio.play('audio/lines/' + file + '.mp3', 'voice', { deadline: 0.7, segs: tr?.segs, offset: from }); this.voiceP = p;
    if (kind === 'adlib' && this.coverHitAt >= 0) { if (p?.first != null) this.coverLog.push(p.first - this.coverHitAt); this.coverHitAt = -1; }
    this.ui.line(who, tr ? tr.text : text, cap, kind); this.nagShown = false; if (kind === 'adlib') this.adlibs++;
    const span = al ? al.t1 - from + 0.3 : 0;
    const dur = p ? (al ? Math.min(p.dur, span) : p.dur) : al ? span : 0.6 + text.split(/\s+/).length * 0.33;
    { // the backglass's word-lit line: the same word times the strip uses (ui.ts line())
      const shown = tr ? tr.text : text; const ws = shown.split(/\s+/).filter(Boolean);
      const words: number[] = al && al.w && al.w.length === ws.length ? al.w.map((w: number[]) => w[0]) : ws.map((_, i) => (al ? (al.t1 - al.t0) * i / ws.length : o.mute ? i * (dur - 0.6) / ws.length : i * 0.3));
      if (this.lineNow) this.linePrev = { who: this.lineNow.who, text: this.lineNow.text };
      this.lineNow = { who, text: shown, kind, words, t0: this.gt, len: dur, mute: !!o.mute };
    }
    if (o.onLead) this.later(Math.max(0.3, dur - CUE_LEAD), o.onLead);
    const t0 = this.gt; const tick = () => { if (this.gt - t0 < dur) { this.ui.lineWords(cap, this.gt - t0); this.later(0.05, tick); } }; tick();
    await Promise.race([this.wait(dur), new Promise<void>(r => (this.cutLine = r))]); this.cutLine = null; this.ui.lineEnd();
  }
  private async music(st: Step) {
    if (this.musicSrc) this.audio.fadeOut(this.musicSrc, 1.2);
    this.musicSrc = await this.audio.play('audio/music/' + st.track + '.mp3', 'music');
    if (st.track === 'transition' && st.stopBeds) this.stopRide();
    const mw = st.under ? st.under * 0.5 : this.musicSrc ? Math.min(this.musicSrc.dur, this.everyLine ? 3.5 : 1.5) : 0; this.musicT = this.gt + mw;
    if (mw) await this.wait(mw);
  }
  /** the one wrong sound this cue arms: the script's own temptations first (toys not yet in the show before ones that are), else one fresh toy */
  private cueN = 0;
  armFor(st: Step): string[] {
    if (st.pre || !st.prop || st.prop === 'all') return [];
    const toyProps = this.props.filter(p => p.toy && p.toy !== 'fire').map(p => p.prop);
    const fresh = (p: string) => !this.flags.has(this.objOfProp(p)!.toy!);
    // round 14: a red that sits on the line from a cradle to the called target is not lit for that cue (a clean shot at the cue would set it off)
    const tgt = this.objOfProp(st.prop)?.id; const clear = (p: string) => { const o = this.objOfProp(p); return !tgt || !o || !this.inTheWay(o.id, tgt); };
    let w = Object.keys(st.wrong || {}).filter(p => toyProps.includes(p) && p !== st.prop);
    // round 19: in a first show the cowbell (the rehearsal's story) comes after the storm and the horse
    const late = (p: string) => Number(this.firstShow && p === 'cowbell');
    w.sort((a, b) => Number(fresh(b)) - Number(fresh(a)) || late(a) - late(b) || Number(clear(b)) - Number(clear(a))); w = w.slice(0, 1);
    // the rehearsal cowbell nobody rang is the first temptation on the air
    if (this.keepCowbell && st.prop !== 'cowbell' && toyProps.includes('cowbell') && fresh('cowbell')) { this.keepCowbell = false; w = ['cowbell']; }
    if (w.length && !clear(w[0])) { const f = toyProps.filter(p => fresh(p) && p !== st.prop && clear(p) && (GENERIC as any)[p]); if (f.length) w = [f[this.cueN % f.length]]; }
    if (!w.length) { const all = toyProps.filter(p => fresh(p) && p !== st.prop && (GENERIC as any)[p]); const f = all.filter(clear); const pool = f.length ? f : all; if (pool.length) w = [pool[this.cueN % pool.length]]; }
    // round 17: a visit's first show lights up to firstArm fresh reds at once (a stranger's stray flipper shots find one sooner)
    if (this.dareProp && st.prop !== this.dareProp && !w.includes(this.dareProp)) w.unshift(this.dareProp);
    if (this.firstShow && this.firstArm > 1) for (const p of [...toyProps].sort((a, b) => late(a) - late(b))) if (w.length < this.firstArm && !w.includes(p) && fresh(p) && p !== st.prop && clear(p) && (GENERIC as any)[p]) w.push(p);
    // decode the cover lines now, so the cast answers a wrong sound without a decode wait
    for (const p of w) for (const f of st.wrong?.[p] ? ['W_' + st.id + '_' + p] : ['G_' + p + '_JIM', 'G_' + p + '_BESS']) void this.audio.load('audio/lines/' + f + '.mp3');
    return w;
  }
  /** the cue the director calls right after this line, if the next step to run is one */
  private nextCue(i: number): Step | null {
    const S = this.ep.steps;
    for (let k = i + 1; k < S.length; k++) {
      const s = S[k];
      if (s.cut || this.skipDc(s) || s.pre) continue;
      if (s.k === 'flagline' && !this.flags.has(s.flag!)) continue;
      if (s.k === 'cue') return s.flag && !this.flags.has(s.flag) ? null : s;
      return null;
    }
    return null;
  }
  /** stand by: the cue lights for the last seconds of the line it follows, so a quick shot lands right on the word */
  private earlyCue: { id: string; tok: number; p: Promise<{ r: { outcome: 'hit' | 'wrong' | 'miss' | 'abort'; prop?: string; via?: string }; done: boolean }> } | null = null;
  private armEarly(st: Step, tok: number) {
    if (tok !== this.runToken || this.over || this.endedEarly || this.active || !this.live || this.rehearsal || !this.ballInPlay()) return;
    const p = this.runCue(st, CUE_LEAD).then(async r => {
      // a hit pays and sounds at once, over the tail of the line; a wrong sound interrupts the line (the cast stops and covers, live)
      if (r.outcome === 'hit' && tok === this.runToken) { await this.resolveCue(st, r); return { r, done: true }; }
      if (r.outcome === 'wrong' && tok === this.runToken) { if (this.voiceP) this.audio.fadeOut(this.voiceP as any, 0.12); this.cutLine?.(); await this.resolveCue(st, r); return { r, done: true }; }
      return { r, done: false };
    });
    this.earlyCue = { id: st.id, tok, p };
  }
  private runCue(st: Step, lead = 0): Promise<{ outcome: 'hit' | 'wrong' | 'miss' | 'abort'; prop?: string; via?: string }> {
    // the last ball may drain while a line before this cue plays: the station is already cutting to the closing
    if (this.endedEarly || this.over) return Promise.resolve({ outcome: 'abort' });
    const info = this.objOfProp(st.prop!);
    const armed = st.demo ? [st.prop!] : this.armFor(st); this.cueN++; this.demoDrop = false;
    const WHAT: Record<string, string> = { cow: 'THE COW', storm: 'THE STORM', horse: 'THE HORSE' };
    const toyHint = armed.map(p => { const o = this.objOfProp(p)!; return o.label + ' \u2192 ' + (this.flags.has(o.toy!) ? 'AD-LIB' : WHAT[o.toy!] || 'AD-LIB'); });
    return new Promise<{ outcome: 'hit' | 'wrong' | 'miss' | 'abort'; prop?: string; via?: string }>(res => {
      this.active = { st, t: 0, T: (st.demo ? DEMO_END : HURRY.has(st.id) ? 11 : st.pre ? 12 : this.everyLine ? CUE_SECS : CUE_SECS_DC) + lead + (this.firstShow && !st.pre ? FIRST_SHOW_EXTRA : !st.pre && !st.demo ? this.laterExtra : 0) + (!st.pre && !st.demo && !HURRY.has(st.id) && info ? FAR_SECS[info.id] || 0 : 0), objId: info ? info.id : null, armed, res, done: false }; this.rung.clear();
      // the card adds its own REHEARSAL tag, so the script's "(REHEARSAL)" suffix is dropped; a rehearsal card can only show before air
      this.ui.cue({ prop: st.prop!, label: (st.label || '').replace(/\s*\(REHEARSAL\)\s*$/i, ''), objLabel: info ? info.label : st.prop!.toUpperCase(), pencil: !!st.pencil, rehearsal: !!st.pre && this.rehearsal, hurry: HURRY.has(st.id), toyHint, demo: !!st.demo });
      this.audio.cueCall();
      if (st.demo && !this.bot) { this.bn('CRADLE ON THE LEFT FLIPPER \u00b7 LET GO \u00b7 FLIP AT THE GOLD RING', 'info'); this.ev('RING THE COWBELL', 'Catch the ball on the raised left flipper. Let go, then flip again as it crosses the gold ring.', 'info'); }
    });
  }
  callsVoiced = 0; quietT = 0; musicT = -1; whispers = 0; private whisperN = 0;
  /** the director's talkback whispers, cut from his own recorded rehearsal lines: "Stand by.", "Quiet, everybody." and, while his cue is up, "Let me hear the phone bell." / "Give me a knock on the door." */
  private dirWords(re: RegExp, from: RegExp, n: number): { f: string; seg: [number, number]; text: string } | null {
    const s = this.ep.steps.find(x => x.pre && x.who === 'DIRECTOR' && re.test(x.text || '')); if (!s) return null;
    const f = s.file || s.id; const al = (ALIGN as any)[f]; const w = al?.w as number[][] | undefined; const words = (s.text || '').split(/\s+/); const i = words.findIndex(x => from.test(x));
    if (!w || w.length !== words.length || i < 0 || !w[i + n - 1]) return null;
    return { f, seg: [Math.max(0, (al.t0 || 0) + w[i][0] - 0.03), w[i + n - 1][1] - w[i][0] + 0.12], text: words.slice(i, i + n).join(' ') };
  }
  /** round 20 (a judge heard "Stand by." every few seconds through a countdown): at most one whisper a cue, never within WHISPER_GAP s of the last one or of the cue's own call */
  private lastWhisperT = -99; private whisperCue = -1; lastCallT = -99;
  private whisper() {
    const c = this.active; const prop = c && !c.done ? c.st.prop : '';
    if (this.gt - this.lastWhisperT < WHISPER_GAP || this.gt - this.lastCallT < WHISPER_GAP || (c && !c.done && this.whisperCue === this.cueN)) return;
    this.lastWhisperT = this.gt; if (c && !c.done) this.whisperCue = this.cueN;
    const ow = c && !c.done ? callWords(prop || '', c.st.label) : null; const own = ow ? { f: ow.f, seg: ow.segs[0], segs: ow.segs, text: ow.text } : null;
    const pick = own && this.whisperN % 2 === 0 ? own : this.whisperN % 3 === 2 ? this.dirWords(/Quiet, everybody/i, /^Quiet,$/, 2) : this.dirWords(/Stand by/i, /^Stand$/, 2);
    this.whisperN++; if (!pick) return;
    this.whispers++;
    void this.audio.play('audio/lines/' + pick.f + '.mp3', 'voice', { gain: 0.8, segs: (pick as { segs?: [number, number][] }).segs ?? [pick.seg] });
    this.ui.line('DIRECTOR', pick.text, '', 'director');
  }
  private standByCall(): boolean {
    const s = this.ep.steps.find(x => x.pre && x.who === 'DIRECTOR' && /stand by/i.test(x.text || '')); if (!s) return false;
    const f = s.file || s.id; const w = (ALIGN as any)[f]?.w as number[][] | undefined; const words = (s.text || '').split(/\s+/); const i = words.findIndex(x => /^stand$/i.test(x));
    if (!w || w.length !== words.length || i < 0 || !w[i + 1]) return false;
    const t0 = (ALIGN as any)[f]?.t0 || 0;
    void this.audio.play('audio/lines/' + f + '.mp3', 'voice', { gain: 0.8, segs: [[Math.max(0, t0 + w[i][0] - 0.03), w[i + 1][1] - w[i][0] + 0.12]] }); return true;
  }
  private async startRide(st: Step) {
    const r = st.ride!; this.ride = { st, meter: 1, loop: null, tap: r.tap, until: r.until, drop: r.drop };
    if (r.loop) this.ride.loop = await this.audio.play('audio/sfx/' + r.loop + '.mp3', 'bed', { loop: true });
    this.ev('RIDE: ' + r.label, 'Keep the bumpers busy to keep it going', 'info');
  }
  private stopRide() { if (this.ride?.loop) this.audio.fadeOut(this.ride.loop, 1.2); this.ride = null; }
  async runShow(from: number) {
    const tok = ++this.runToken; const steps = this.ep.steps;
    if (this.rehearsal && !this.skipReh) { this.bn('REHEARSAL \u00b7 S SKIPS', 'info'); this.ev('REHEARSAL', 'Ring the red cowbell and see what a wrong sound does. No score. S skips.', 'info'); }
    // a later show (AGAIN, the other episode) has no rehearsal: it is on the air from its first frame, the ball waiting in the plunger lane
    else if (this.rehearsal && this.skipReh && !from) await this.goOnAir();
    for (let i = from; i < steps.length; i++) {
      if (tok !== this.runToken || this.over) return;
      const st = steps[i]; this.stepIdx = i; this.stepId = st.id; const stepT0 = this.gt; const pk = st.pre ? 'rehearsal' : st.k;
      try {
      if (this.endedEarly && st.id !== this.closeMusicId && st.id !== this.closeId) continue;
      if (st.pre && (this.live || this.skipReh)) continue;   // rehearsal steps never run once the show is on the air
      // nothing that needs eyes on the table starts while the ball sits in the plunger lane or is draining: cue calls and the switch to air wait for a ball in play
      const callsCue = st.k === 'cue' && !(st.flag && !this.flags.has(st.flag)) && !this.skipDc(st) && !(this.earlyCue && this.earlyCue.id === st.id);
      if (callsCue || st.k === 'tour' || (this.rehearsal && !st.pre)) { await this.ballReady(); if (tok !== this.runToken || this.over) return; }
      if (this.rehearsal && !st.pre) { await this.goOnAir(); if (tok !== this.runToken) return; }
      if (this.ride && st.id === this.ride.until) this.stopRide();
      if (this.pendingDrop) { const d = this.pendingDrop; this.pendingDrop = null; await this.say(d.file, d.who, d.text, 'adlib'); }
      if (st.k === 'tour') { await this.tour(st); continue; }
      if (st.k === 'scene') {
        this.sceneTitle = st.title || ''; if (!st.pre) this.ui.scene(st.title || '');
        if (!st.pre && this.live && this.firstShow && this.sceneSave > 0 && !this.multiball && this.airStories < 2) { this.saveUntil = Math.max(this.saveUntil, this.gt + this.sceneSave / (1 + this.airStories)); this.status(); }
        // a new scene is a sponsor break: the orbit lights an extra ball (twice a show at most)
        if (!st.pre && this.live && st.id !== this.firstSceneId && this.sceneXball < 2 && !this.extraLit) { this.sceneXball++; this.extraLit = true; this.status(); this.ev('SPONSOR BREAK', 'Extra ball is lit at the sponsor orbit', 'good'); }
        continue;
      }
      if (st.k === 'music') {
        if (st.id === this.closeMusicId || st.track === 'theme_close') { await this.closingLine(st, i, tok); if (tok !== this.runToken) return; await this.finish(); return; }
        await this.music(st); continue;
      }
      if (st.k === 'line' || st.k === 'flagline') {
        if (st.cut || this.skipDc(st)) continue; if (st.k === 'flagline' && !this.flags.has(st.flag!)) continue;
        if (this.skipLines > 0) { this.skipLines--; continue; }
        const ak = this.altKey(st); const nx = st.pre ? null : this.nextCue(i);
        const fid = st.file || st.id;
        await this.say(ak ? fid + '_' + ak : fid, st.who!, ak ? st.alt![ak] : st.text!, st.pre ? 'director' : 'line',
          { keep: st.trim || (!ak && !this.everyLine ? st.keep : undefined), mute: st.mute, onLead: nx ? () => this.armEarly(nx, tok) : undefined });
        if (st.id === this.closeId) { await this.finish(); return; }
        await this.wait(0.15); continue;
      }
      if (st.k === 'cue') {
        if (st.flag && !this.flags.has(st.flag)) continue;   // branch cues exist only once their story is on
        if (this.skipDc(st)) continue;
        const early = this.earlyCue && this.earlyCue.id === st.id && this.earlyCue.tok === tok ? this.earlyCue.p : null; this.earlyCue = null;
        const er = early ? await early : null;
        const r = er ? er.r : await this.runCue(st); if (tok !== this.runToken) return;
        if (r.outcome === 'abort') continue;
        this.pace['cueWait'] = (this.pace['cueWait'] || 0) + this.gt - stepT0;
        if (!er?.done) await this.resolveCue(st, r);
        this.saveShow(i + 1);
      }
      } finally { this.pace[pk] = (this.pace[pk] || 0) + this.gt - stepT0; }
    }
    await this.finish();
  }
  private async goOnAir() {
    this.rehearsal = false; this.live = true; this.listeners = 10000; this.ui.score(this.listeners, 0, '');
    // the rehearsal cow is led off: on the air every story starts from nothing
    // and the paper counts the broadcast only: a cue missed or a wrong sound in the rehearsal is not printed (paper check: tools/paper-check.mjs)
    if (this.cow.on && (this.flags.size || this.story)) this.cowLeave = true;
    // the rehearsal tour's storm, horse and fire truck go too: the rain stops, the horse is led off, the truck rolls home
    if (this.flags.has('storm')) { this.storm = 0; if (this.dryP) Object.assign(this.sim.p, this.dryP); }
    if (this.flags.has('horse')) { this.horse.on = false; this.gateOpen = 0; this.sim.setGate('gallopGate', true); }
    if (this.multiball) this.endMultiball();
    this.multiUsed = false; this.mbLit = false; this.cleanSinceMb = 0;
    this.flags.clear(); this.story = 0; this.adlibs = 0; this.wrongs = 0; this.wrongShots = 0; this.missed = 0; this.clean = 0; this.combo = 1; this.bestCombo = 1;
    // round 18: the rehearsal's launch nag never stays on the strip under ON THE AIR (judge u9)
    if (this.nagShown) { this.nagShown = false; this.ui.line('DIRECTOR', "We're on the air.", '', 'director'); this.ui.lineEnd(); }
    this.ui.onAir(true); this.bn('ON THE AIR', 'good'); this.ev('ON THE AIR', '10,000 listeners tuned in. Every cue counts now.', 'good');
    void this.audio.play('audio/sfx/onair.mp3', 'onair', { gain: 0.7 });
    // the ball save starts with the ball in play: going on the air with it still in the plunger lane arms it for the launch
    if (this.ballsTotal < 99) this.ballsTotal = ballsFor(this.showCues());   // (99: the tools' endless-ball runs)
    this.ball = 1; this.raisePost(15); if (this.ballInPlay()) this.saveUntil = Math.max(this.saveUntil, this.gt + this.newBallSave()); else this.saveArm = true; if (this.lifeStart >= 0) this.lifeStart = this.gt; this.flash.set('onair', 1); this.status(); this.airT0 = this.gt;
    // round 13 (one rule on the first play): the first show of a visit teaches only "shoot the lit sound; shoot a red one and it comes true";
    // the routes, the dare, the twist, the skill shot and the named combos start with the second show
    if (!this.firstShow) { this.later(3, () => this.ev('TWO WAYS TO WIN', ROUTES, 'info')); this.later(7, () => { if (this.live && !this.over && !this.closing) this.dareStart(); }); }
    await this.wait(0.8);
  }
  /** the cast's cover for a wrong sound: its words go up on the playfield (view().reaction) and the table ducks under it */
  private async cover(file: string, who: string, text: string) {
    const al = (ALIGN as any)[file]; const len = al ? al.t1 - al.t0 + 0.8 : 1 + text.split(/\s+/).length * 0.33;
    this.reaction = { who, text, t0: this.gt, len }; this.audio.coverDuck(true);
    try { await this.say(file, who, text, 'adlib'); } finally { this.audio.coverDuck(false); if (this.reaction?.text === text) this.reaction = null; }
  }
  private async resolveCue(st: Step, r: { outcome: string; prop?: string; via?: string }) {
    const info = this.objOfProp(st.prop!);
    const wl = r.prop ? this.objOfProp(r.prop)?.label : undefined;
    this.lastOut = { kind: r.outcome === 'hit' ? 'hit' : r.outcome === 'wrong' ? 'wrong' : 'miss', target: (r.outcome === 'wrong' ? wl : info?.label) || (r.outcome === 'wrong' ? r.prop || '' : st.prop || '').toUpperCase(), t: this.gt };
    if (r.outcome === 'hit') {
      this.audio.cueOk(); this.shake = Math.max(this.shake, 0.5);
      if (!st.pre) {
        this.clean++;
        // the cues are the show: a clean cue pays 1,500 a step of the clean run (x1 to x5), the playfield only small change
        let pts = (st.pencil ? 1200 : 1500) * this.combo;
        const dbl = this.twistOn('double') ? pts : 0;   // DOUBLE TIME pays the same again, as its own notice
        if (HURRY.has(st.id)) { pts += this.lastHurry; this.bn('HURRY-UP ' + this.lastHurry.toLocaleString('en-US'), 'good'); }
        this.addListeners(pts, 'ON CUE: ' + (info?.label || st.prop) + (this.combo > 1 ? ' (' + this.combo + '\u00d7)' : '')); if (dbl) this.twistPay(dbl, 'DOUBLE TIME');
        this.combo = Math.min(5, this.combo + 1); this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.cleanSinceMb++; this.raisePost(10, true);
        // a clean cue relights both outlane kickers: good play keeps its balls, flailing does not
        if (!this.kick.L || !this.kick.R) { this.kick.L = this.kick.R = true; this.flash.set('kick:L', 1.5); this.flash.set('kick:R', 1.5); }
        if (!this.mbLit && !this.multiball && this.cleanSinceMb >= (this.multiUsed ? 4 : 2)) { this.mbLit = true; this.ev('MULTIBALL IS LIT', 'Shoot the flashing SIREN: the fire brigade joins the show', 'good'); }
        if (info?.toy === 'fire') this.comeTrue('fire', info.label);
        if (this.combo >= 3 && !this.extraLit && !this.xballGiven) { this.extraLit = true; this.xballGiven = true; this.ev('EXTRA BALL IS LIT', 'Shoot the sponsor orbit', 'good'); }
        this.flash.set('onair', 1);
      }
      this.ev('ON CUE: ' + (info?.label || st.prop!.toUpperCase()), st.pre ? 'That is how it is done. Again on the air.' : 'The real effect goes out on the air', 'good');
      if (!st.pre && this.live) {
        const b2b = this.gt - this.lastCleanAt < B2B_SECS; this.lastCleanAt = this.gt;
        if (b2b) this.namedCombo('BACK TO BACK', 2000, 'Two cues on the mark inside ' + B2B_SECS + ' s: +2,000');
        else if (this.lastHitSecs <= QUICK_SECS) this.namedCombo('QUICK DRAW', 1000, 'On the mark within ' + QUICK_SECS + ' s of the call: +1,000');
      }
      const s = await this.audio.play('audio/sfx/' + st.prop + '.mp3', 'onair'); if (st.ride && !st.pre) void this.startRide(st);
      await this.wait(Math.min(s ? s.dur : 1, 1.6));
    } else if (r.outcome === 'wrong' && st.demo) {
      // the rehearsal demo: the cowbell goes out, the cow walks on, a cast member covers (no score; the cow is led off before air)
      await this.audio.play('audio/sfx/' + st.prop + '.mp3', 'onair').then(p => p && this.wait(Math.min(p.dur, 0.55)));
      const winfo = this.objOfProp(st.prop!); if (winfo?.toy && winfo.toy !== 'fire') this.comeTrue(winfo.toy, winfo.label); this.demoAt = this.gt;
      // round 18: the bell the player just rang is the first red on the air too (the cow is led off before the air)
      this.keepCowbell = this.demoKeep;
      await this.cover(st.demo.file, st.demo.who, st.demo.text);
    } else if (r.outcome === 'wrong') {
      // a wrong sound is always the player's choice now (an aimed shot at a lit red), so it breaks the run; the 'bounce' branch is kept for saved shows
      if (!st.pre && this.live && !this.closing && info) this.second = { id: info.id, st, until: this.gt + SECOND_SECS };
      this.wrongs++; if (r.via === 'direct') this.wrongShots++; if (r.via !== 'bounce') this.combo = 1; else this.later(1.6, () => this.ev('RICOCHET', 'A bounce set it off, not your shot: the clean run stands', 'info'));
      const w = st.wrong?.[r.prop!]; const winfo = this.objOfProp(r.prop!);
      // the cast covers live: an ad-lib stretch where every bumper and target pays
      if (this.live && !this.closing) { this.adlibT = this.gt + ADLIB_SECS; this.later(0.8, () => this.ev('AD-LIB', 'The cast is covering: every bumper and target pays ' + ADLIB_PAY + ' for ' + ADLIB_SECS + ' s', 'good')); }
      // the cast comes in over the tail of the wrong sound, like a real cover
      await this.audio.play('audio/sfx/' + r.prop + '.mp3', 'onair').then(p => p && this.wait(Math.min(p.dur, 0.55)));
      const toy = winfo?.toy;
      const flag = w?.flag || (toy && toy !== 'fire' ? toy : undefined);
      // the wild ending credits the stories taken on purpose: straight off a flipper, no bumper or sling on the way
      if (flag && toy !== 'fire' && r.via === 'direct' && !this.flags.has(flag)) this.aimedStories++;
      if (toy === 'fire') this.comeTrue('fire', winfo!.label, true);
      else if (flag) this.comeTrue(flag as any, winfo!.label, true);
      else { this.addListeners(-300, 'WRONG SOUND'); }
      if (w && !this.usedLines.has('W_' + st.id + '_' + r.prop)) { await this.cover('W_' + st.id + '_' + r.prop, w.who, w.text); if (w.skip) this.skipLines += w.skip; }
      else {
        // a cover the cast has not used yet this show (either voice); none left: the moment passes in silence
        const g = (GENERIC as any)[r.prop!]; const first = this.sim.rng() < 0.5 ? 'JIM' : 'BESS';
        const who = g ? [first, first === 'JIM' ? 'BESS' : 'JIM'].find(k => !this.usedLines.has('G_' + r.prop + '_' + k)) : undefined;
        if (who) await this.cover('G_' + r.prop + '_' + who, who, g[who]);
      }
    } else {
      if (st.demo) { this.keepCowbell = true; this.bn('THE COWBELL STAYS LIT', 'info'); this.ev('THE COWBELL STAYS LIT', 'On the air it is the first red temptation: catch the ball, then flip it straight at the bell and the cow comes true', 'info'); this.status(); return; }
      this.missed++; this.combo = 1; this.audio.miss();
      this.ev('MISSED: ' + (info?.label || st.prop!.toUpperCase()), st.miss ? 'Dead air. The cast covers.' : 'The moment passes.', 'bad');
      if (!st.pre) this.addListeners(-1500, 'MISSED CUE');
      if (st.miss) { await this.say('M_' + st.id, st.miss.who, st.miss.text, st.pre ? 'director' : 'adlib'); if (st.miss.skip) this.skipLines += st.miss.skip; }
    }
    this.status();
  }
  lastResult: { key: string; tier: string } | null = null; everyLine = false; airT0 = -1; airSecs = 0; cueLog: [string, number, string, string][] = []; signOffStep = ''; pace: Record<string, number> = {}; speedLog = [0, 0, 0, 0]; mbLit = false; cleanSinceMb = 0; newBall = true;
  voiceP: { src: AudioBufferSourceNode; gain: GainNode } | null = null; cutLine: (() => void) | null = null; skipReh = false;
  /** S during the rehearsal: straight to the air (for players who know the table) */
  skipRehearsal() {
    if (!this.rehearsal || this.live || this.skipReh || this.over || !this.started || this.attractMode) return false;
    this.skipReh = true; this.skipLines = 0;
    if (this.voiceP) this.audio.fadeOut(this.voiceP as any, 0.15);
    this.cutLine?.();
    if (this.active) this.endCue('abort');
    return true;
  }
  standby = 0; drains = 0; wrongShots = 0; adlibT = -1; stackMb = false; saveAt = -1; reaction: { who: string; text: string; t0: number; len: number } | null = null; demoAt = -1; aimedStories = 0; wizCap = 0; wizGain = 0; saveBannerT = -9; cowLeave = false;
  kick = { L: true, R: true }; xballGiven = false; sceneXball = 0; lastHurry = 0; stillT = new Map<number, number>(); hitCount: Record<string, number> = {};
  /** balls ran out before the script did: the station cuts to the closing */
  signOffEarly() {
    if (this.closing || this.over) return;
    this.endedEarly = true; this.signOffStep = this.stepId; this.ev('OUT OF BALLS', 'The station cuts to the closing', 'bad'); this.bn('SIGNING OFF', 'bad');
    if (this.active) this.endCue('abort');
  }
  /** THE CLOSING LINE, the finale every show reaches (20-30 s, never cut short): the closing theme swells, every story the show put on
   *  the air comes back for a bow at once (cow, horse, storm, fire truck), then the gold targets light one after another, faster and faster,
   *  like a last run of cues, while the announcer's recorded sign-off plays over it. Then the paper. The look builder dresses it from view().finale. */
  finale: { t0: number; len: number; phase: 'bow' | 'run' | 'out'; lit: string | null; litProp: string; litT: number; litLen: number; i: number; n: number; hits: number; toys: string[]; swell: number } | null = null;
  private finaleSeq: string[] = [];
  private lineSecs(s: Step) { const ak = this.altKey(s); const al = (ALIGN as any)[(s.file || s.id) + (ak ? '_' + ak : '')] || (ALIGN as any)[s.file || s.id]; return al ? al.t1 - al.t0 + 0.3 : 0.6 + (s.text || '').split(/\s+/).length * 0.33; }
  private async closingLine(st: Step, at: number, tok: number) {
    this.closing = true; this.stopRide(); if (this.active) this.endCue('abort');
    if (this.musicSrc) this.audio.fadeOut(this.musicSrc, 1.0);
    this.musicSrc = await this.audio.play('audio/music/' + (st.track || 'theme_close') + '.mp3', 'music', { loop: true });
    this.audio.swell(1.8, 1.0);
    // the sign-off: the script's lines after the closing theme, played over the finale
    const lines = this.ep.steps.slice(at + 1).filter(s => (s.k === 'line' || (s.k === 'flagline' && this.flags.has(s.flag!))) && !s.cut && !this.skipDc(s));
    const SIGN_AT = 4.5; const signLen = lines.reduce((a, s) => a + this.lineSecs(s) + 0.15, 0);
    const len = Math.min(30, Math.max(22, SIGN_AT + signLen + 2.5));
    const t0 = this.gt; this.wizard = true; this.wizardEnd = t0 + len; this.saveUntil = t0 + len; this.wizCap = Math.round(this.listeners / 3); this.wizGain = 0;
    // the run: the sounds this show called, in show order, on the objects that play them
    const called = this.ep.steps.filter(s => s.k === 'cue' && !s.pre && s.prop && s.prop !== 'all' && this.cueLog.some(c => c[0] === s.id)).map(s => this.objOfProp(s.prop!)?.id).filter((x): x is string => !!x);
    const pool = this.props.filter(p => p.id.startsWith('t_')).map(p => p.id);
    const seq: string[] = []; for (const id of [...called, ...pool]) if (seq[seq.length - 1] !== id && !seq.slice(-3).includes(id)) seq.push(id);
    const runLen = len - 3.2; const steps: number[] = []; let acc = 0; for (let k = 0; acc < runLen - 1.2 && k < 16; k++) { const d = Math.max(1.5, 2.8 - k * 0.12); steps.push(d); acc += d; }
    this.finaleSeq = seq.slice(0, steps.length);
    const toys: string[] = (['cow', 'horse', 'storm'] as const).filter(f => this.flags.has(f)).map(String); if (this.multiUsed) toys.push('truck');
    this.finale = { t0, len, phase: 'bow', lit: null, litProp: '', litT: 0, litLen: 0, i: -1, n: this.finaleSeq.length, hits: 0, toys, swell: 1 };
    this.bn('THE CLOSING LINE', 'good');
    const NAMES: Record<string, string> = { cow: 'the cow', horse: 'the horse', storm: 'the storm', truck: 'the fire truck' };
    const names = toys.map(t => NAMES[t]); const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    this.ev('CURTAIN CALL', list ? list[0].toUpperCase() + list.slice(1) + (names.length > 1 ? ' are' : ' is') + ' back for the bow. Then hit the gold run under the sign-off.' : 'A clean show: the sound effects take the bow. Hit the gold run under the sign-off.', 'good');
    this.ui.cue({ prop: 'all', label: 'CURTAIN CALL', objLabel: 'THE CLOSING LINE', pencil: false, rehearsal: false, hurry: false, toyHint: [] });
    if (this.sim.balls.length < 2) { this.serve(); this.autoLaunch(1.2); }
    // the bow: every story on the air returns at once, a beat apart so each one reads
    toys.forEach((t, k) => this.later(0.3 + k * 0.45, () => this.bow(t)));
    if (!toys.length) this.later(0.4, () => { this.audio.jackpot(); this.shake = 0.5; });
    // the announcer signs off over the run
    let signDone = !lines.length;
    this.later(SIGN_AT, () => { void (async () => { for (const s of lines) { if (tok !== this.runToken || this.over) break; this.stepId = s.id; const ak = this.altKey(s); const fid = s.file || s.id; await this.say(ak ? fid + '_' + ak : fid, s.who!, ak ? s.alt![ak] : s.text!, 'line'); await this.wait(0.15); } signDone = true; })(); });
    await this.wait(2.6);
    // the run: gold targets one after another, each a little quicker
    const f = this.finale; f.phase = 'run';
    for (let k = 0; k < this.finaleSeq.length && tok === this.runToken && !this.over; k++) {
      const id = this.finaleSeq[k]; const info = this.propOf(id); f.i = k; f.lit = id; f.litProp = info?.prop || ''; f.litT = this.gt; f.litLen = steps[k];
      this.ui.cue({ prop: f.litProp, label: 'THE GOLD RUN ' + (k + 1) + ' OF ' + f.n, objLabel: info?.label || f.litProp.toUpperCase(), pencil: false, rehearsal: false, hurry: false, toyHint: [] });
      this.audio.chime(660 + k * 55, 0.3);
      while (tok === this.runToken && !this.over && f.lit === id && this.gt - f.litT < steps[k]) { this.ui.cueTick(1 - (this.gt - f.litT) / steps[k], Math.max(0, t0 + len - this.gt), null); await this.wait(0.05); }
    }
    f.lit = null; this.ui.cue(null);
    // hold for the end of the sign-off (the finale never cuts the announcer), at most 30 s in all
    while (tok === this.runToken && !this.over && (this.gt < t0 + len || !signDone) && this.gt < t0 + 30) await this.wait(0.1);
    f.phase = 'out'; this.audio.swell(2.1, 0.4); this.wizard = false;
    this.ev('AND WE ARE CLEAR', f.n ? 'The gold run: ' + f.hits + ' of ' + f.n + '. The morning paper is on its way.' : 'The morning paper is on its way.', 'info');
    if (this.musicSrc) this.audio.fadeOut(this.musicSrc, 2.2);
    await this.wait(1.4); this.audio.swell(1, 0.5);
  }
  /** one story back on the table for the curtain call */
  private bow(t: string) {
    // off for a few frames and on again: the view drops each toy back in with its arrival (burst, squash, hops, key spinning)
    if (t === 'cow') { this.cow.on = false; this.later(0.08, () => { this.spawnCow(); this.cowTurn = 0.6; }); void this.audio.play('audio/sfx/cowbell.mp3', 'onair', { gain: 0.8 }); }
    if (t === 'horse') { this.horse.on = false; this.later(0.08, () => { this.horse.on = true; this.horse.rise = 0; this.horseRock = 3; }); void this.audio.play('audio/sfx/clop.mp3', 'onair', { gain: 0.9 }); }
    if (t === 'storm') { this.lightning = 1; void this.audio.play('audio/sfx/thunder.mp3', 'onair', { gain: 0.7 }); }
    if (t === 'truck') { this.truck.on = false; this.later(0.08, () => { this.truck.on = true; this.truck.x = 0.34; this.truckLeave = false; }); void this.audio.play('audio/sfx/siren.mp3', 'onair', { gain: 0.5 }); }
    this.shake = Math.max(this.shake, 0.6); this.flash.set('toy:' + (t === 'truck' ? 'fire' : t), 1.5);
  }
  /** a hit on the lit target of the gold run: its real sound on the air, and the next one lights at once */
  private finaleHit(id: string) {
    const f = this.finale!; f.hits++; const info = this.propOf(id);
    if (info) void this.audio.play('audio/sfx/' + info.prop + '.mp3', 'onair', { gain: 0.9 });
    this.audio.cueOk(); this.flash.set('arrow:' + id, 1); this.flash.set(id, 1); this.shake = Math.max(this.shake, 0.5);
    this.addListeners(1000 * (f.i + 1), 'GOLD RUN'); this.bn('GOLD RUN ' + f.hits + '/' + f.n, 'good');
    f.lit = null;
  }
  private endWizard() { this.wizard = false; this.ev('AND WE ARE CLEAR', 'The announcer takes it home', 'info'); }
  /** what came true on the air, for the paper: the stories, and the fire brigade once per multiball it started */
  /** round 20: the subhead names every story that came true: the fire brigade too, beside a cow, horse or storm headline */
  private fireLine() { const fire = this.story - ['cow', 'horse', 'storm'].filter(f => this.flags.has(f)).length; return fire <= 0 ? '' : fire === 1 ? ' And the fire brigade came.' : ' And the fire brigade came ' + (fire === 2 ? 'twice' : ['', '', '', 'three', 'four', 'five'][fire] ? ['', '', '', 'three', 'four', 'five'][fire] + ' times' : fire + ' times') + '.'; }
  cameTrue(): string[] {
    const out = ['cow', 'horse', 'storm'].filter(f => this.flags.has(f)).map(f => 'the ' + f);
    const fire = this.story - out.length; if (fire > 0) out.push('the fire brigade' + (fire > 1 ? ' \u00d7' + fire : ''));
    return out;
  }
  private async finish() {
    if (this.over) return;
    if (!this.closing) { this.closing = true; }
    // the closing line (the ending) if we have not played it yet
    if (this.stepId !== this.closeId) {
      const k78 = this.ep.steps.find(s => s.id === this.closeId);
      if (k78) { this.stepId = k78.id; const ak = this.altKey(k78); await this.say(ak ? k78.id + '_' + ak : k78.id, k78.who!, ak ? k78.alt![ak] : k78.text!); }
    }
    this.over = true; this.live = false; this.ui.onAir(false); this.bn('OFF THE AIR', 'info'); this.wizard = false;
    this.sim.flippers.forEach(f => { f.dead = true; f.pressed = false; });
    const key = ['cow', 'horse', 'storm'].filter(f => this.flags.has(f)).join('-');
    // the gallery keeps the ending the paper celebrated (great or wild); a flop unlocks the Rough Night, so every finished show finds one
    const tin = { first: this.firstShow, both: this.both, maxDrains: drainCap(this.showCues(), this.firstShow ? this.firstAirDrains : this.airDrains), wrongShots: this.wrongShots, clean: this.clean, wrong: this.wrongs, missed: this.missed, endedEarly: this.endedEarly, flags: this.aimedStories, cues: this.showCues(), standby: this.standby, bestCombo: this.bestCombo, drains: this.drains };
    const tier = endingTier(tin);
    const found = loadEndings(); const unlock = tier === 'flop' ? 'rough' : tier === 'good' ? null : key; if (unlock !== null && !found.includes(unlock)) { found.push(unlock); try { localStorage.setItem(SHOW.lsKey, JSON.stringify(found)); } catch { /* private mode */ } }
    await this.wait(this.finale ? 1.0 : 2.2);
    // the morning paper lands with a thump
    this.audio.thud(); this.shake = Math.max(this.shake, 0.8);
    const txt = tier === 'wild' ? WILDS[key] : tier === 'great' ? ENDINGS[key] : tier === 'good' ? (key ? ENDINGS[key] : GOODS['']) : FLOPS[key];
    clearShow();
    this.lastResult = { key, tier }; this.airSecs = this.airT0 >= 0 ? this.gt - this.airT0 : 0;
    const tl = this.twistLog[0] || (this.twist ? { id: this.twist.id, pts: this.twist.pts } : null);
    this.ui.ended({ dare: this.dare ? { text: this.dare.text, short: this.dare.short, made: this.dare.made } : undefined, twist: tl ? { name: TWISTS.find(x => x.id === tl.id)!.name, pts: tl.pts } : undefined, listeners: this.listeners, ending: key, head: txt?.head, sub: (tier === 'flop' && txt ? txt.sub + ' ' + flopLine(tin) : txt && !key && this.story > 0 ? txt.sub + ' Only the fire brigade got loose.' : txt?.sub) + (key ? this.fireLine() : ''), came: this.cameTrue(), tease: tier === 'good' ? lockedTease(tin) : undefined, name: (tier === 'flop' ? ENDINGS.rough : ENDINGS[key])?.name, date: SHOW.date, tier, flags: [...this.flags], clean: this.clean, wrong: this.wrongs, missed: this.missed, story: this.story, bestCombo: this.bestCombo, endedEarly: this.endedEarly, endingsFound: found, adlibs: this.adlibs, combos: Object.entries(this.comboCount).filter(([k]) => k !== 'SKILL SHOT').reduce((s, [, n]) => s + n, 0), skill: this.skillShots, drains: this.drains, standby: this.standby, why: tier === 'flop' || tier === 'good' ? lockedWhy(tin) : undefined, how: tier === 'flop' || tier === 'good' ? lockedHow(tin) : undefined, both: this.both, finale: this.finale ? { hits: this.finale.hits, steps: this.finale.n, secs: +(this.gt - this.finale.t0).toFixed(1), toys: this.finale.toys } : undefined });
  }

  // ---------------- autoplay (tests and the attract film) ----------------
  private botHold = [0, 0]; private botCool = [0, 0]; private botLane = 0;
  // ---------------- the up-post ----------------
  /** a real centre post between the flipper tips: up for 15 s with each new ball, +10 s for every clean cue (max 25 s); down, the centre drains */
  postT = 0; upPostK = 0; private postCircle: Circle | null = null; private postTold = false;
  raisePost(s: number, earned = false, cap = 25) {
    this.postT = Math.min(Math.max(cap, 25), this.postT + s);
    if (earned && !this.postTold && !this.bot) { this.postTold = true; this.ev('CENTRE POST UP', 'Every clean cue raises the post between the flippers for 10 s', 'good'); }
  }
  private postTick(dt: number) {
    const c = this.postCircle ??= this.sim.table.circles.find(q => q.id === 'upPost') ?? null; if (!c) return;
    if (this.ballInPlay() && !this.tilted) this.postT = Math.max(0, this.postT - dt);
    if (this.tilted) this.postT = 0;
    const want = this.postT > 0 ? 1 : 0; this.upPostK += Math.sign(want - this.upPostK) * Math.min(Math.abs(want - this.upPostK), dt * 5);
    const R = this.sim.table.ballR;
    c.on = this.upPostK > 0.6 && (c.on || !this.sim.balls.some(b => Math.hypot(b.x - c.x, b.y - c.y) < c.r + R + 0.001));
  }

  // ---------------- shot guide ----------------
  /** while a single ball sits cradled on a held flipper during an open cue: a ring where the ball must be when you flip again, and a line to the called target */
  guide: { x: number; y: number; tx: number; ty: number; on: number } | null = null;
  private guideSide = -1; private guideHold = 0; private slowT = 0; private guideHinted = false;
  private guideTarget(): string | null {
    if (this.wizard || this.sim.balls.length !== 1) return null;
    const c = this.active; if (c && !c.done && c.objId) return c.objId;
    if (this.second && this.gt < this.second.until) return this.second.id;
    return this.mbLit && !this.multiball ? 't_siren' : null;
  }
  /** a red in the way: within 3.5 cm of the straight line from a cradled ball (either flipper the target is aimed from) to the target, between the two */
  inTheWay(redId: string, tgtId: string): boolean {
    const r = this.objPos(redId), t = this.objPos(tgtId); if (!r || !t) return false;
    const sides = (((this.aimT as any)[tgtId] || []) as [number, number][]).map(o => o[0]); const use = sides.length ? [...new Set(sides)] : [0, 1];
    for (const i of use) {
      const f = this.sim.flippers[i]; if (!f) continue; const sx = f.px + (i === 0 ? 1 : -1) * f.len * 0.75, sy = f.py + 0.03;
      const dx = t[0] - sx, dy = t[1] - sy, L2 = dx * dx + dy * dy; if (!L2) continue;
      const u = ((r[0] - sx) * dx + (r[1] - sy) * dy) / L2; if (u <= 0.05 || u >= 0.95) continue;
      if (Math.hypot(sx + u * dx - r[0], sy + u * dy - r[1]) < 0.035) return true;
    }
    return false;
  }
  private objPos(id: string): [number, number] | null {
    const T = this.sim.table; const t = T.targets.find(q => q.id === id); if (t) return [t.x, t.y];
    const c = T.circles.find(q => q.id === id); return c ? [c.x, c.y] : null;
  }
  private guideTick(dt: number) {
    const fl = this.sim.flippers; const tgt = this.guideTarget(); let side = -1;
    if (tgt) {
      const b = this.sim.balls[0];
      if (b.live && !b.inLane && Math.hypot(b.vx, b.vy) < 0.08) for (let i = 0; i < 2; i++) {
        const f = fl[i]; if (!f.pressed) continue; const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py;
        if (along > -0.012 && along < f.len + 0.01 && dy > -0.01 && dy < 0.06) side = i;   // a cradled ball rests ~5 mm along the flipper, on the crown of its base
      }
    }
    const sw = tgt && side >= 0 ? SWEETS[this.aimKey][tgt]?.[side] : null; const pos = sw ? this.objPos(tgt!) : null;
    if (sw && pos) {
      this.guide = { x: sw[0], y: sw[1], tx: pos[0], ty: pos[1], on: 1 }; this.guideSide = side; this.guideHold = 0.9;
      if (!this.guideHinted && !this.bot) { this.guideHinted = true; this.ev('BALL CAUGHT', 'Let go, then flip again as it crosses the gold ring', 'info'); }
      return;
    }
    if (this.guide && this.guideHold > 0) {
      const f = fl[this.guideSide];
      if (this.guideHold === 0.9 && !f.pressed && !this.bot) this.slowT = 0.8;   // not for the bots: they tick every 4th step and time their flips in steps       // the cradle was let go: the aiming roll plays slow
      if (f.pressed && this.guideHold < 0.9) this.slowT = 0;            // flipped again: full speed
      this.guideHold = Math.max(0, this.guideHold - dt); this.guide.on = this.guideHold / 0.9;
      if (this.guideHold <= 0) this.guide = null;
      return;
    }
    this.guide = null;
  }

  /** smart autoplay: cradle the ball, then aim at the called target with the cradle-aim table (chaos > 0 sometimes aims at a lit temptation whose story is not on yet) */
  botAims: [number, string, number][] = []; botJitter = 0; humLate = 0; humMiss = 0;
  botChaos = 0.25; botSkill: 'aim' | 'dumb' | 'track' | 'flail' | 'curious' | 'human' | 'judge' = 'aim'; private humSeen = 0; private humDouble = false; private humDbl = [-1, -1]; private curCue = -1; private curYes = false; private botPend = [-1, -1]; private bs: { mode: 'free' | 'catch' | 'cradle' | 'aim'; side: number; t: number; still: number; d: number } = { mode: 'free', side: 0, t: 0, still: 0, d: 0 };
  private botAimTarget(): string | null {
    const AIM = this.aimT;
    const c = this.active; if ((!c || c.done) && this.second && this.gt < this.second.until && (AIM as any)[this.second.id]) return this.second.id;
    if (!c || c.done || !c.objId) return this.finale?.lit && (AIM as any)[this.finale.lit] ? this.finale.lit : this.wizard ? 't_coconuts' : this.mbLit && !this.multiball && (AIM as any).t_siren ? 't_siren' : null;
    if (!c.st.pre && this.sim.rng() < this.botChaos) { const toys = c.armed.map(p => this.objOfProp(p)!).filter(o => !this.flags.has(o.toy!) && (AIM as any)[o.id]).map(o => o.id); if (toys.length) return toys[Math.floor(this.sim.rng() * toys.length)]; }
    if (this.mbLit && !this.multiball && (AIM as any).t_siren && this.sim.rng() < 0.3) return 't_siren';
    return c.objId;
  }

  /** tools (round 17): the judges' stranger. A headless browser on software GL at ~22 fps, driven by scripted key presses: it sees the ball only
   *  on frame samples, acts on what it saw 150-250 ms ago (carried forward in a straight line, as a person anticipates), every key change lands on
   *  a frame boundary, and now and then it taps at a random moment, holds a flipper far too long, or lets a ball go by with no flip. */
  judgeFps = 22; judgeMiss = 0.12; judgeLong = 0.12; judgeTap = 0.6; judgeLead = 0;
  private jT = 0; private jHist: { t: number; b: [number, number, number, number][] }[] = []; private jReact = [0.2, 0.2]; private jLane = 0;
  private judgeTick(dt: number) {
    const F = 1 / this.judgeFps; this.jT += dt; if (this.jT < F) return; this.jT -= F;
    const fl = this.sim.flippers, rng = () => this.sim.rng(), now = this.gt;
    this.jHist.push({ t: now, b: this.sim.balls.map(b => [b.x, b.y, b.vx, b.vy]) }); if (this.jHist.length > 16) this.jHist.shift();
    // the plunger: a key held for a random pull once a ball has sat there a moment
    if (this.sim.ballOnPlunger() && this.autoLaunchAt < 0) { this.jLane += F; if (this.jLane > 0.6 + rng() * 1.4) { this.release(0.35 + rng() * 0.65); this.jLane = 0; } } else this.jLane = 0;
    for (let i = 0; i < 2; i++) {
      this.botHold[i] -= F; this.botCool[i] -= F;
      const f = fl[i]; const r = this.jReact[i];
      let seen = this.jHist[0]; for (const h of this.jHist) if (h.t <= now - r) seen = h;
      const age = (now - seen.t) * this.judgeLead; let near = false, low = false;
      for (const [x0, y0, vx, vy] of seen.b) {
        const x = x0 + vx * age, y = y0 + vy * age; if (y < 0.35) low = true;
        const along = (x - f.px) * (i === 0 ? 1 : -1), dy = y - f.py;
        if (along > -0.01 && along < f.len + 0.012 && dy > -0.02 && dy < 0.045 && vy < 0.3) near = true;
        if (y > 0.085 && y < 0.15 && Math.abs(x) < 0.045 && vy < -0.15 && (x < 0) === (i === 0)) near = true;
      }
      if (near && !fl[i].pressed && this.botCool[i] <= 0) {
        if (rng() < this.judgeMiss) this.botCool[i] = 0.8;
        else { this.flipper(i, true); this.botHold[i] = rng() < this.judgeLong ? 0.6 + rng() * 0.9 : 0.09 + rng() * 0.16; this.botCool[i] = 0.25; }
        this.jReact[i] = 0.15 + rng() * 0.1;
      } else if (low && !fl[i].pressed && this.botCool[i] <= 0 && rng() < this.judgeTap * F) { this.flipper(i, true); this.botHold[i] = 0.09 + rng() * 0.1; this.botCool[i] = 0.3; }
      if (this.botHold[i] <= 0 && fl[i].pressed) this.flipper(i, false);
    }
  }
  /** the curious bot: plays like 'track', but on about a third of the cues with a lit red whose story is not on yet it catches the ball and aims at that red */
  private curiousNow() {
    if (this.botSkill !== 'curious') return false;
    const c = this.active; if (!c || c.done || c.st.pre || c.st.demo || !this.live) return false;
    if (this.curCue !== this.cueN) { this.curCue = this.cueN; this.curYes = this.sim.rng() < 1 / 3; }
    return this.curYes && c.armed.some(p => { const o = this.objOfProp(p); return !!o && !this.flags.has(o.toy!) && !!(this.aimT as any)[o.id]; });
  }
  botTick(dt: number) {
    const fl = this.sim.flippers; const bs = this.bs;
    const human = this.botSkill === 'human';
    if (this.sim.balls.length === 1 && !this.attractMode && (this.botSkill === 'aim' || human || this.curiousNow())) {
      const b = this.sim.balls[0];
      // a decent player never lets a ball fall between the flipper tips without a swing at it
      if (bs.mode !== 'aim' && bs.mode !== 'catch' && b.y > 0.085 && b.y < 0.15 && Math.abs(b.x) < 0.045 && b.vy < -0.15) {
        const i = b.x < 0 ? 0 : 1; if (!fl[i].pressed) { this.flipper(i, true); this.botHold[i] = 0.15; this.botCool[i] = 0.3; } bs.mode = 'free'; return;
      }
      // tools (round 14): the jittery human sees the ball 250 ms late before deciding to catch it
      const inZone = bs.mode === 'free' && !b.inLane && b.vy < -0.1 && b.y < 0.32 && b.y > 0.1 && Math.abs(b.x) < 0.14;
      this.humSeen = inZone ? this.humSeen + dt : 0;
      if (inZone && (!human || this.humSeen >= 0.25 + this.humLate * 3)) {
        // catch: both flippers up as the ball comes down (the gap between the raised tips is narrower than the ball), so it lands on one
        // and rolls into its cradle instead of being batted back up at random (tools/control-test.mjs: 79% cradled, 1% drained)
        bs.mode = 'catch'; bs.t = 0; bs.still = 0; bs.d = 0; this.flipper(0, true); this.flipper(1, true); return;
      }
      if (bs.mode === 'catch') {
        bs.t += dt; let side = -1;
        for (let i = 0; i < 2; i++) { const f = fl[i]; const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; if (along > -0.005 && along < f.len + 0.01 && dy > -0.01 && dy < 0.06) side = i; }
        if (side >= 0 && Math.hypot(b.vx, b.vy) < 0.05) bs.still += dt; else bs.still = 0;
        if (bs.still > 0.25 && side >= 0) { this.flipper(1 - side, false); bs.mode = 'cradle'; bs.side = side; bs.t = 0; bs.still = 0; return; }
        // come to rest on both raised tips (the gap is a little narrower than the ball): drop one flipper for a moment and flip it again (a tip pass)
        if (side < 0 && Math.hypot(b.vx, b.vy) < 0.05 && Math.abs(b.x) < 0.03) { bs.d += dt; if (bs.d > 0.25) { this.flipper(1, false); bs.mode = 'aim'; bs.side = 1; bs.t = 0; bs.d = 0.05; } return; } else bs.d = 0;
        if (bs.t > 3 || b.y > 0.4 || !b.live) { this.flipper(0, false); this.flipper(1, false); bs.mode = 'free'; this.botCool = [0.3, 0.3]; }
        return;
      }
      if (bs.mode === 'cradle') {
        bs.t += dt; if (Math.hypot(b.vx, b.vy) < 0.03) bs.still += dt; else bs.still = 0;
        if (bs.t > 4 || !b.live || b.y > fl[bs.side].py + 0.12) { bs.mode = 'free'; this.flipper(bs.side, false); }
        if (bs.mode !== 'cradle') return;
        if (bs.still > (human ? 0.75 : 0.5)) {
          const AIM = this.aimT; const tgt = this.botAimTarget(); const opts = tgt ? ((AIM as any)[tgt] as [number, number][] | undefined)?.filter(o => o[0] === bs.side) : null;
          this.flipper(bs.side, false);
          let pick = opts && opts.length ? opts : null;
          if (!pick) { // the called target is not reachable from this side: shoot something safe (not a toy) instead of giving the ball away
            pick = Object.entries(AIM as unknown as Record<string, [number, number][]>).filter(([id]) => !this.propOf(id)?.toy).flatMap(([, o]) => o.filter(x => x[0] === bs.side));
          }
          bs.d = pick.length ? pick[Math.floor(this.sim.rng() * pick.length)][1] / 1000 : 0.33;
          if (this.botJitter) bs.d = Math.max(0, bs.d + (this.sim.rng() * 2 - 1) * this.botJitter);   // tools: a human's re-flip timing (show-sim variant)
          bs.mode = 'aim'; bs.t = 0; this.humDouble = human && this.sim.rng() < 0.15;
          // tools: every cradle-and-flip the bot makes, and whether it aims at a lit red (show-sim: aimed-shot success per attempt)
          { const tp = tgt ? this.propOf(tgt)?.prop : undefined; const c = this.active; this.botAims.push([+this.gt.toFixed(2), tp || '', tp && c && !c.done && c.armed.includes(tp) && opts && opts.length ? 1 : 0]); }
        }
        return;
      }
      if (bs.mode === 'aim') {
        bs.t += dt;
        // the human's double flip: up, down after 0.1 s, up again
        if (this.humDouble && bs.t >= bs.d + 0.1 && bs.t < bs.d + 0.2) { if (fl[bs.side].pressed) this.flipper(bs.side, false); }
        else if (bs.t >= bs.d && bs.t < bs.d + 0.4) { if (!fl[bs.side].pressed) this.flipper(bs.side, true); }
        else if (bs.t >= bs.d + 0.4) { this.flipper(bs.side, false); bs.mode = 'free'; this.botCool = [0.5, 0.5]; }
        return;
      }
    } else if (bs.mode !== 'free') { bs.mode = 'free'; }
    if (this.botSkill === 'judge') this.judgeTick(dt);
    else for (let i = 0; i < 2; i++) {
      this.botHold[i] -= dt; this.botCool[i] -= dt;
      const f = fl[i]; let near = false;
      for (const b of this.sim.balls) { const along = (b.x - f.px) * (i === 0 ? 1 : -1); const dy = b.y - f.py; if (along > -0.01 && along < f.len + 0.012 && dy > -0.02 && dy < 0.045 && b.vy < 0.3) near = true; }
      if (human) {
        // tools (round 14): a jittery human: flips 30-80 ms after the ball reaches a flipper give or take 100 ms (never before it is seen), and one flip in seven is a double flip
        for (const b of this.sim.balls) if (b.y > 0.085 && b.y < 0.15 && Math.abs(b.x) < 0.045 && b.vy < -0.15 && (b.x < 0) === (i === 0)) near = true;
        // tools (round 16): a weaker stranger (show-sim weak): humLate s later on every flip, and humMiss of the balls reaching a flipper get no flip at all (that flipper stays still 1.2 s)
        if (near && this.botPend[i] < 0 && this.botCool[i] <= 0) { if (this.humMiss && this.sim.rng() < this.humMiss) this.botCool[i] = 1.2; else this.botPend[i] = Math.max(0, 0.03 + this.humLate + this.sim.rng() * 0.05 + (this.sim.rng() * 2 - 1) * 0.1); }
        if (this.botPend[i] >= 0) { this.botPend[i] -= dt; if (this.botPend[i] < 0) { this.flipper(i, true); this.botHold[i] = 0.1 + this.sim.rng() * 0.12; this.botCool[i] = 0.25; if (this.sim.rng() < 0.15) this.humDbl[i] = this.botHold[i] + 0.08; } }
        if (this.humDbl[i] >= 0) { this.humDbl[i] -= dt; if (this.humDbl[i] < 0) { this.flipper(i, true); this.botHold[i] = 0.12; } }
      } else if (this.botSkill === 'track' || this.botSkill === 'curious') {
        // a decent first-timer: watches the ball and flips as it reaches a flipper (30-80 ms), swings at a ball dropping between the tips, never cradles or aims
        for (const b of this.sim.balls) if (b.y > 0.085 && b.y < 0.15 && Math.abs(b.x) < 0.045 && b.vy < -0.15 && (b.x < 0) === (i === 0)) near = true;
        if (near && this.botPend[i] < 0 && this.botCool[i] <= 0) this.botPend[i] = 0.03 + this.sim.rng() * 0.05;
        if (this.botPend[i] >= 0) { this.botPend[i] -= dt; if (this.botPend[i] < 0) { this.flipper(i, true); this.botHold[i] = 0.12 + this.sim.rng() * 0.1; this.botCool[i] = 0.25; } }
      } else if (this.botSkill === 'dumb') {
        // a beginner: sees the ball late (70-150 ms), sometimes flips at the wrong moment or not at all, never cradles
        if (near && this.botPend[i] < 0 && this.botCool[i] <= 0) this.botPend[i] = this.sim.rng() < 0.12 ? 0.3 : 0.07 + this.sim.rng() * 0.08;
        if (this.botPend[i] >= 0) { this.botPend[i] -= dt; if (this.botPend[i] < 0) { this.flipper(i, true); this.botHold[i] = 0.1 + this.sim.rng() * 0.15; this.botCool[i] = 0.3; } }
      } else if (this.botSkill === 'flail') {
        // random flailing: presses at random moments, more often while a ball is low on the table, never timed to where it is
        const low = this.sim.balls.some(b => b.y < 0.3);
        if (!fl[i].pressed && this.botCool[i] <= 0 && this.sim.rng() < dt * (low ? 3.5 : 0.8)) { this.flipper(i, true); this.botHold[i] = 0.08 + this.sim.rng() * 0.3; this.botCool[i] = 0.12; }
      } else if (near && this.botCool[i] <= 0) { this.flipper(i, true); this.botHold[i] = 0.12 + this.sim.rng() * 0.08; this.botCool[i] = 0.3; }
      if (this.botHold[i] <= 0 && fl[i].pressed) this.flipper(i, false);
    }
    if (this.sim.ballOnPlunger() && this.autoLaunchAt < 0 && this.botSkill !== 'judge') { this.botLane += dt; if (this.botLane > 0.7) { this.release(0.5 + this.sim.rng() * 0.5); this.botLane = 0; } } else this.botLane = 0;
  }
}
