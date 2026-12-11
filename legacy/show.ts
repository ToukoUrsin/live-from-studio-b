// The live broadcast: runs the script on the audio clock, judges cues, branches on misses and wrong props.
import { AudioEngine } from './audio';
import { HOLD, type Action } from './props';
import EP1 from './data/episode1.json';
import EP2 from './data/episode2.json';
import GEN from './data/generic.json';
import ALIGN from './data/align.json';

export type Who = 'ANNOUNCER' | 'BESS' | 'JIM' | 'JERRY' | 'MARY' | 'SHERIFF' | 'THIEF' | 'DIRECTOR' | 'KYGER' | 'TOM';
type Said = { who: Who; text: string; flag?: string; skip?: number };
type Step =
  | { k: 'scene'; id: string; title: string; pre?: boolean }
  | { k: 'music'; id: string; track: string; stopBeds?: boolean; under?: number }
  | { k: 'line' | 'flagline'; id: string; who: Who; text: string; dir?: string; flag?: string; alt?: Record<string, string>; pre?: boolean; cut?: boolean; keep?: [number, number][] }
  /** pre: the director's rehearsal before the show (not scored); flag: a cue that is in the show only once that story branch is on; ride: a sound the player keeps going after the cue, until a later step */
  | { k: 'cue'; id: string; prop: Action; label: string; miss?: Said; wrong?: Record<string, Said>; pre?: boolean; flag?: string; ride?: RideSpec; pencil?: boolean; ok?: Action[] };
/** A ride: after its cue, the player keeps a sound going by tapping its prop (a crank, hooves) until the script reaches step 'until'. */
export type RideSpec = { prop?: Action; label: string; loop?: string; tap?: string; until: string; drop?: Said };
export type Ride = { id: string; label: string; prop: Action; key: string; until: string; e: number; last: number; grace: number; ok: number; total: number; low: number | null; dropped: boolean; loop?: string; tap?: string; drop?: Said; flip: boolean };
export type Episode = { id: string; title: string; series: string; year: number; aired?: string; source: { url: string; note: string; broadcast?: string }; steps: Step[] };
export const EPISODES = [EP1, EP2] as unknown as Episode[];
export const EPISODE = EPISODES[0];
const GENERIC = GEN as Record<string, Record<string, string>>;
const AL = ALIGN as unknown as Record<string, { t0: number; t1: number; e: number; w: [number, number, number, number][] }>;

// early: a press this far before the mark still counts (as early), so a press as the line ends is never a miss
export const WIN = { perfect: 0.06, good: 0.15, edge: 0.35, early: 0.5 };
export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'miss' | 'wrong';
export interface CueResult { id: string; label: string; expect: Action; got?: Action; grade: Grade; dms?: number; gag?: string; pre?: boolean; ride?: number; fresh?: boolean; quiet?: boolean }
export type ShowEvent =
  | { t: 'scene'; id: string; title: string }
  | { t: 'music'; track: string }
  | { t: 'skip'; id: string }
  | { t: 'line'; id: string; row?: string; audio: string; who: Who; text: string; dir?: string; at: number; dur: number; words: [number, number, number, number][]; kind: 'script' | 'adlib' | 'reaction'; m?: number[] }
  | { t: 'cue'; id: string; label: string; mark: number; open: number; close: number; expect: Action; pre?: boolean; branch?: boolean }
  | { t: 'onair' }
  | { t: 'result'; r: CueResult }
  | { t: 'sound'; action: Action; at: number; scripted: boolean }
  | { t: 'cut'; id: string; at: number }
  | { t: 'ride'; id: string; label: string; prop: Action }
  | { t: 'rideEnd'; r: CueResult }
  | { t: 'end'; strays?: number; ep: string; results: CueResult[]; rides: CueResult[]; gags: string[]; noises: number };

/** Every ad-lib an episode can produce: miss covers, wrong-prop covers, generic reactions, flag lines and alt lines. */
export function gagsOf(ep: Episode): string[] {
  const g = new Set<string>();
  for (const s of ep.steps) if (s.k === 'cue' && !s.pre) { if (s.miss) g.add('M_' + s.id); for (const p of Object.keys(s.wrong ?? {})) g.add('W_' + s.id + '_' + p); if (s.ride?.drop) g.add('R_' + s.id); }
  for (const p of Object.keys(GENERIC)) g.add('G_' + p);
  for (const s of ep.steps) if (s.k === 'line' || s.k === 'flagline') { if (s.k === 'flagline') g.add(s.id); for (const f of Object.keys(s.alt ?? {})) g.add(s.id + '_' + f); }
  return [...g];
}
export const ALL_GAGS = gagsOf(EPISODE);
/** Line audio an episode needs: its own lines and covers plus the shared generic reactions. */
function lineIds(ep: Episode): string[] {
  const own = new Set<string>();
  for (const s of ep.steps) {
    if (s.k === 'line' || s.k === 'flagline') { own.add(s.id); for (const f of Object.keys((s as { alt?: Record<string, string> }).alt ?? {})) own.add(s.id + '_' + f); }
    if (s.k === 'cue') { if (s.miss) own.add('M_' + s.id); for (const p of Object.keys(s.wrong ?? {})) own.add('W_' + s.id + '_' + p); if (s.ride?.drop) own.add('R_' + s.id); }
  }
  return Object.keys(AL).filter(id => own.has(id) || id.startsWith('G_'));
}

/** Cut for time inside a line: only these runs of words (indexes into the line's word timestamps) are spoken, back to back, with a short breath between.
 * The word timestamps place each cut on a word boundary; the text shows the cut as " … ". Returns null when the line has no such cut. */
export function trimLine(id: string, text: string, keep?: [number, number][]) {
  const al = AL[id]; if (!keep?.length || !al) return null;
  const W = al.w, D = al.t1 - al.t0, BREATH = 0.35;
  const segs: { from: number; to: number; v: number }[] = []; const words: [number, number, number, number][] = []; const m: number[] = [];
  // a head or a tail left out shows as "…" too, so every trimmed line says so on the page
  let v = 0, out = keep[0][0] > 0 ? '… ' : '', e = 0, first = true;
  for (const [a, b] of keep) {
    // a little air either side of the kept words, never into a dropped word
    const from = Math.max(0, W[a][0] - 0.05, a > 0 ? W[a - 1][1] + 0.01 : 0), to = Math.min(D, W[b][1] + 0.12, b + 1 < W.length ? W[b + 1][0] - 0.01 : D);
    const raw = text.slice(a === 0 ? 0 : W[a - 1][3], W[b][3]), lead = raw.length - raw.trimStart().length, c0 = (a === 0 ? 0 : W[a - 1][3]) + lead, piece = raw.trim();
    if (!first) out += ' … '; first = false;
    const base = out.length; out += piece;
    for (let k = a; k <= b; k++) words.push([W[k][0] - from + v, W[k][1] - from + v, Math.min(out.length, base + Math.max(0, W[k][2] - 1 - c0)), Math.min(out.length, base + W[k][3] - c0)]);
    const mo = AL[id] as unknown as { m?: number[] };
    for (let i = 0; i + 1 < (mo.m?.length ?? 0); i += 2) { const s = Math.max(mo.m![i], from), t = Math.min(mo.m![i + 1], to); if (t > s) m.push(s - from + v, t - from + v); }
    e = W[b][1] - from + v;
    segs.push({ from, to, v }); v += to - from + BREATH;
  }
  if (keep[keep.length - 1][1] < W.length - 1) out += ' …';
  return { segs, words, text: out, m, dur: v - BREATH, e };
}

// BEAT: a cue's mark sits this long after the speech of the line before it ends (end from the ElevenLabs timestamps)
const GAP_SAME = 0.18, GAP_OTHER = 0.32, BEAT = 0.12, LOOKAHEAD = 0.45;
/** Props that do the same job: a door cue takes either door, a motor cue either motor control (unless the script has a cover for that prop on that cue). */
const FAMILY: Partial<Record<Action, string>> = { door_open: 'door', door_slam: 'door', motor: 'motor', motor_up: 'motor' };

export class Show {
  a: AudioEngine;
  on: (e: ShowEvent) => void;
  flags = new Set<string>();
  results: CueResult[] = [];
  gags = new Set<string>();
  noises = 0;
  offHook = false;
  jimHere: boolean;
  ep: Episode;
  scene = 'S1';
  stopped = false;
  pending: null | { step: Extract<Step, { k: 'cue' }>; mark: number; open: number; close: number; missSrc: AudioBufferSourceNode | null; resolve: (v: { kind: 'hit' | 'wrong'; at: number; act: Action }) => void } = null;
  private reaction: null | { who: Who; id: string; text: string; gag: string } = null;
  private lastReaction = -99;
  private lastAgain = -99; private agains = 0;
  /** when each prop last hit its cue: a second tap on it straight after is not a stray noise */
  private hitAt = new Map<string, number>();
  /** rides running now: sounds the player keeps going (siren crank, hooves, wind machine) */
  rides: Ride[] = [];
  rideResults: CueResult[] = [];
  private rideTimer = 0;
  private lastWho: Who | null = null;
  private lastPress = -99;
  private lastAct: Action | null = null;
  private skipLines = 0;
  private strayAt: number[] = [];
  /** the first line on air has been spoken */
  private aired = false;
  /** what the run loop is waiting for: only a gap before a script line may be cut into by a reaction */
  private waiting: 'line' | 'other' = 'other';
  /** seconds the rest of the show moved back because an actor stopped mid-line to react */
  private shift = 0;
  private curLine: null | { id: string; row?: string; who: Who; text: string; dir?: string; start: number; dur: number; src?: AudioBufferSourceNode; srcs?: AudioBufferSourceNode[]; words: [number, number, number, number][]; off: number; ref?: number; toCue?: boolean } = null;
  private under: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  /** play the director's rehearsal before the show */
  rehearse: boolean;
  private inPre = false;
  /** full: every line of the 1936 script; otherwise the lines marked cut are left out (cut for time) */
  full: boolean;
  constructor(a: AudioEngine, on: (e: ShowEvent) => void, ep: Episode = EPISODE, opts: { rehearse?: boolean; full?: boolean } = {}) { this.rehearse = opts.rehearse ?? false; this.full = opts.full ?? false; this.a = a; this.on = on; this.ep = ep; this.jimHere = ep.id !== 'ep1'; this.scene = ep.steps[0]?.id ?? 'S1'; }

  static audioKeys(ep: Episode = EPISODE): [string, string][] {
    const k: [string, string][] = [];
    for (const id of lineIds(ep)) k.push(['line:' + id, 'audio/lines/' + id + '.mp3']);
    for (const s of ['bell', 'phone', 'hangup', 'door_slam', 'door_open', 'knock', 'motor', 'motor_run', 'motor_up', 'motor_stop', 'gears', 'siren', 'horn', 'horn_long', 'squeal', 'punch', 'gunshot', 'cowbell', 'coconuts', 'thunder', 'wind', 'bird', 'cellophane', 'roomtone', 'onair', 'buzzer', 'applause', 'siren_loop', 'wind_loop', 'clop', 'chirp', 'crackle_loop']) k.push(['sfx:' + s, 'audio/sfx/' + s + '.mp3']);
    for (const m of ['theme_open', 'transition', 'theme_close']) k.push(['music:' + m, 'audio/music/' + m + '.mp3']);
    return k;
  }

  private async until(t: number) { while (!this.stopped && this.a.now < t + this.shift) await new Promise(r => setTimeout(r, Math.min(40, Math.max(4, (t + this.shift - this.a.now) * 1000 - 8)))); }

  private say(id: string, who: Who, text: string, at: number, kind: 'script' | 'adlib' | 'reaction', dir?: string, row?: string, keep?: [number, number][]) {
    const al = AL[id]; if (!al) { console.warn('no align', id); return { start: at, end: at, spoken: at }; }
    const tr = trimLine(id, text, keep);
    if (tr) {
      // a line cut for time inside: its kept runs play back to back; the director's signal stops every piece still to come, and a stray noise waits for its end
      let start = at; const srcs: AudioBufferSourceNode[] = [];
      tr.segs.forEach((g, i) => { const p = this.a.play('line:' + id, start + g.v, { offset: al.t0 + g.from, dur: g.to - g.from }); if (i === 0 && p) start = p.at; if (p?.src) srcs.push(p.src); });
      this.on({ t: 'line', id, row, audio: 'line:' + id, who, text: tr.text, dir, at: start, dur: tr.dur, words: tr.words, kind, m: tr.m });
      this.lastWho = who;
      if (kind === 'script') this.curLine = { id, row, who, text: tr.text, dir, start, dur: tr.dur, words: tr.words, off: al.t0, srcs };
      return { start, end: start + tr.dur, spoken: start + tr.e };
    }
    const dur = al.t1 - al.t0;
    const p = this.a.play('line:' + id, at, { offset: al.t0, dur });
    const start = p?.at ?? at;
    this.on({ t: 'line', id, row, audio: 'line:' + id, who, text, dir, at: start, dur, words: al.w, kind });
    this.lastWho = who;
    if (kind === 'script') this.curLine = { id, row, who, text, dir, start, dur, src: p?.src, words: al.w, off: al.t0 };
    return { start, end: start + dur, spoken: start + al.e, src: p?.src };
  }
  private gapFor(who: Who) { return this.lastWho === who ? GAP_SAME : GAP_OTHER; }

  /** The sound a press makes, given the table's state. Returns the action actually performed. */
  perform(act: Action, at: number): Action {
    let real: Action = act; let sfx: string = act;
    const expect = this.pending?.step.prop;
    if (act === 'motor') {
      const on = this.a.hasBed('motor');
      if (expect === 'motor_stop' || (on && expect !== 'motor' && expect !== 'motor_up')) { real = 'motor_stop'; sfx = 'motor_stop'; this.a.stopBed('motor', 1.4); }
      else if (on && expect === 'motor_up') { this.a.bedGain('motor', 1.0, 0.8); real = 'motor_up'; sfx = ''; } // the motor control rides it up too
      else if (on) { this.a.bedGain('motor', 0.8, 0.3); sfx = ''; } // the cue wants the motor and it is already running: keep it going
      else { this.a.bed('motor', this.scene === 'S1' ? 'sfx:motor' : 'sfx:motor_run', this.scene === 'S1' ? 0.45 : 0.6, 0.25); sfx = ''; }
    } else if (act === 'motor_up') {
      // the volume control on a cue that fades the motor out fades it out: it does the same job as lifting the record
      if (expect === 'motor_stop' && this.a.hasBed('motor')) { this.a.stopBed('motor', 2.2); real = 'motor_stop'; sfx = ''; }
      // the volume control on a cue that starts the motor starts it, loud
      else if (expect === 'motor' && !this.a.hasBed('motor')) { this.a.bed('motor', this.scene === 'S1' ? 'sfx:motor' : 'sfx:motor_run', this.scene === 'S1' ? 0.45 : 0.6, 0.25); this.a.bedGain('motor', 1.0, 0.8); real = 'motor'; sfx = ''; }
      else this.a.bedGain('motor', 1.0, 0.8);
    }
    else if (act === 'phone') { sfx = this.offHook ? 'hangup' : 'phone'; this.offHook = !this.offHook; }
    else if (act === 'horn' && this.pending?.step.label.includes('INSISTENT')) sfx = 'horn_long';
    // a cue that starts a looped ride (the siren crank): the loop is the sound, not the one-shot
    const pr = this.pending?.step.ride; if (pr?.loop && !pr.prop && act === expect) sfx = '';
    if (sfx) this.a.play('sfx:' + sfx, at, { gain: 0.9 });
    return real;
  }

  /** A press from the player (keyboard, mouse or touch). evStamp is the DOM event's timeStamp. */
  press(act: Action, evStamp: number) {
    if (this.stopped) return;
    const pt = this.a.pressTime(evStamp);
    const now = this.a.now;
    // a tap on a ride's prop keeps the ride going (unless a cue for that very prop is open)
    const ride = this.rides.find(r => r.prop === act);
    const pe = this.pending;
    if (ride && !(pe && pe.step.prop === act && pt >= pe.open && pt <= pe.close + 0.02)) {
      if (act === this.lastAct && pt - this.lastPress < 0.06) return;
      this.lastPress = pt; this.lastAct = act;
      this.feed(ride, now);
      if (ride.tap) { ride.flip = !ride.flip; this.a.play('sfx:' + ride.tap, now, { gain: 0.95, rate: ride.flip ? 1 : 1.09 }); }
      this.on({ t: 'sound', action: act, at: now, scripted: true });
      return;
    }
    // the ride just ended: a tap or two that runs on past it is absorbed, not a stray noise
    if (!ride && now - (this.rideEnded.get(act) ?? -99) < 3 && !(pe && pt >= pe.open && pt <= pe.close + 0.02)) return;
    // a second tap on the prop that just hit its cue is part of the same hit, not a stray noise
    if (now - (this.hitAt.get(act) ?? -99) < 1.5 && !(pe && pt >= pe.open && pt <= pe.close + 0.02)) return;
    // a doubled input (key bounce, or key and click on the same prop together) counts once
    if (act === this.lastAct && pt - this.lastPress < 0.25) return;
    this.lastPress = pt; this.lastAct = act;
    const real = this.perform(act, now);
    const p = this.pending;
    if (p && pt >= p.open && pt <= p.close + 0.02) {
      this.on({ t: 'sound', action: real, at: now, scripted: true });
      const same = real === p.step.prop || !!p.step.ok?.includes(real) || (!!FAMILY[real] && FAMILY[real] === FAMILY[p.step.prop] && !p.step.wrong?.[real]);
      if (same) this.hitAt.set(act, now);
      p.resolve({ kind: same ? 'hit' : 'wrong', at: pt, act: real });
      return;
    }
    this.noises++;
    this.on({ t: 'sound', action: real, at: now, scripted: false });
    // a clatter (three or more stray noises inside two seconds) gets no reaction: the cast ignores a sound man mashing the table
    this.strayAt = [...this.strayAt.filter(x => now - x < 2), now]; const mash = this.strayAt.length >= 3;
    // an unscripted noise: somebody on mike reacts after the current line, now and then
    const key = String(real === 'motor_stop' ? 'motor_stop' : real);
    // each prop's own reaction is heard once a show; after that a repeat gets "there it goes again" (at most every 15 s, twice a show), then only a jump
    // and nobody reacts before the first line on air (the theme is still playing)
    if (!p && !this.inPre && this.aired && !mash && !this.reaction && now - this.lastReaction > 3.5) {
      const who: Who = this.jimHere ? 'JIM' : 'BESS';
      let k = '';
      if (GENERIC[key] && !this.gags.has('G_' + key)) k = key;
      else if (now - this.lastAgain > 15 && this.agains < 2) { k = 'again'; this.lastAgain = now; this.agains++; }
      if (k) { this.reaction = { who, id: 'G_' + k + '_' + who, text: GENERIC[k][who], gag: 'G_' + k }; this.lastReaction = now; this.cutIn(); }
    }
  }

  /** A stray noise in the middle of a long line: the actor stops at the next word, reacts, then picks the line up again. */
  private cutIn() {
    const c = this.curLine, r = this.reaction, a = this.a;
    if (!c || !r || this.waiting !== 'line' || !c.src) return;
    const now = a.now, rel = now + 0.12 - c.start;
    if (c.start + c.dur - now < 1.6 || rel < 0) return;
    const w = c.words.find(x => x[0] >= rel && x[0] > 0.3); if (!w || c.dur - w[0] < 0.8) return;
    const cutAt = c.start + w[0];
    try { c.src.stop(cutAt); } catch { return; }
    this.reaction = null;
    const said = this.say(r.id, r.who, r.text, cutAt + 0.12, r.gag.startsWith('R_') ? 'adlib' : 'reaction');
    this.gags.add(r.gag);
    const resumeAt = said.end + 0.3, rest = c.dur - w[0];
    const p = a.play('line:' + c.id, resumeAt, { offset: c.off + w[0], dur: rest });
    const back = { ...c, start: resumeAt - w[0], src: p?.src, ref: c.ref === undefined ? undefined : c.ref + (resumeAt - cutAt) };
    this.curLine = back;
    setTimeout(() => { if (!this.stopped) { this.on({ t: 'line', id: c.id, row: c.row, audio: 'line:' + c.id, who: c.who, text: c.text, dir: c.dir, at: back.start, dur: c.dur, words: c.words, kind: 'script' }); this.lastWho = c.who; } }, Math.max(0, (resumeAt - a.now) * 1000 - 30));
    this.shift += resumeAt - cutAt;
  }

  stop() { this.stopped = true; for (const r of [...this.rides]) this.endRide(r, this.a.now, false); this.a.stopAllBeds(); }

  // ---------- rides ----------
  static RIDE = { decay: 0.45, feed: 0.45, ok: 0.3, grace: 1.5, dropAfter: 1.5 };
  /** when each prop's ride last ended: taps that run on a moment past the end are not stray noises */
  private rideEnded = new Map<string, number>();
  private startRide(step: Extract<Step, { k: 'cue' }>, hit: boolean) {
    const sp = step.ride!; const prop = sp.prop ?? step.prop; const now = this.a.now;
    const r: Ride = { id: step.id, label: sp.label, prop, key: prop, until: sp.until, e: hit && !sp.prop ? 0.85 : 0, last: now, grace: now + Show.RIDE.grace, ok: 0, total: 0, low: null, dropped: false, loop: sp.loop, tap: sp.tap, drop: sp.drop, flip: false };
    if (r.loop) this.a.bed('ride:' + r.id, 'sfx:' + r.loop, 0, 0.05);
    this.rides.push(r);
    this.on({ t: 'ride', id: r.id, label: r.label, prop });
    if (!this.rideTimer) this.rideTimer = setInterval(() => { if (this.stopped) return; const n = this.a.now; for (const x of this.rides) this.rideTick(x, n); }, 50) as unknown as number;
  }
  private rideTick(r: Ride, now: number) {
    const dt = Math.max(0, now - r.last); if (!dt) return;
    const e0 = r.e; r.e = e0 * Math.exp(-Show.RIDE.decay * dt); r.last = now;
    if (now > r.grace) { const d = Math.min(dt, now - r.grace); r.total += d; if ((e0 + r.e) / 2 >= Show.RIDE.ok) r.ok += d; }
    if (r.loop) { const b = this.a.beds.get('ride:' + r.id); if (b) { b.gain.gain.setTargetAtTime(0.85 * Math.min(1, r.e * 1.25), now, 0.06); b.src.playbackRate.setTargetAtTime(0.72 + 0.4 * r.e, now, 0.12); } }
    // the sound has died away: an actor covers for it, once a ride
    if (now > r.grace && r.e < Show.RIDE.ok) { r.low ??= now; if (!r.dropped && r.drop && now - r.low > Show.RIDE.dropAfter && !this.reaction) { r.dropped = true; this.reaction = { who: r.drop.who, id: 'R_' + r.id, text: r.drop.text, gag: 'R_' + r.id }; this.lastReaction = now; this.cutIn(); } }
    else r.low = null;
  }
  private feed(r: Ride, now: number) { this.rideTick(r, now); r.e += (1 - r.e) * Show.RIDE.feed; }
  /** the script has reached the step the ride runs until: the sound winds down and the ride is scored */
  private endRidesAt(stepId: string, at: number) {
    for (const r of this.rides.filter(x => x.until === stepId)) setTimeout(() => this.endRide(r, Math.max(at, this.a.now)), Math.max(0, (at - this.a.now) * 1000));
  }
  private endRide(r: Ride, at: number, post = true) {
    if (!this.rides.includes(r)) return;
    this.rideTick(r, at); this.rides = this.rides.filter(x => x !== r); this.rideEnded.set(r.prop, Math.max(at, this.a.now));
    if (r.loop) { const b = this.a.beds.get('ride:' + r.id); if (b) b.src.playbackRate.setTargetAtTime(0.5, this.a.now, 0.5); this.a.stopBed('ride:' + r.id, 1.6); }
    if (!this.rides.length && this.rideTimer) { clearInterval(this.rideTimer); this.rideTimer = 0; }
    if (!post) return;
    const pct = r.total > 0.2 ? r.ok / r.total : 0;
    const res: CueResult = { id: r.id + '~', label: r.label, expect: r.prop, grade: pct >= 0.85 ? 'perfect' : pct >= 0.6 ? 'good' : pct >= 0.3 ? 'late' : 'miss', ride: Math.round(pct * 100) / 100 };
    this.rideResults.push(res);
    this.on({ t: 'rideEnd', r: res });
  }

  /** The director's "cut to the cue" signal: the actor drops the rest of the line at the next word, and the show moves on. */
  hurry(): boolean {
    const c = this.curLine, a = this.a;
    if (this.stopped || !c || !(c.src || c.srcs?.length) || c.ref === undefined || this.pending) return false;
    const now = a.now, rel = now + 0.06 - c.start;
    if (rel < 0.2 || c.start + c.dur - now < 0.45) return false;
    const w = c.words.find(x => x[0] >= rel);
    const cutAt = w ? c.start + w[0] : now + 0.06;
    if (c.start + c.dur - cutAt < 0.3) return false;
    try { for (const s of c.srcs ?? [c.src!]) s.stop(cutAt); } catch { return false; }
    // the next line follows at its usual gap; a cue gets its mark 0.9 s after the cut, so its window opens after the line stops
    this.shift += cutAt - c.ref + (c.toCue ? 0.9 : 0);
    this.curLine = null;
    this.hurried++;
    this.on({ t: 'cut', id: c.row ?? c.id, at: cutAt });
    return true;
  }
  hurried = 0;

  /** a step that is in tonight's show: rehearsal only when rehearsing, branch lines and cues only once their story flag is on */
  private live(s: Step) {
    if ((s as { pre?: boolean }).pre && !this.rehearse) return false;
    if ((s.k === 'flagline' || s.k === 'cue') && s.flag && !this.flags.has(s.flag)) return false;
    return true;
  }

  async run() {
    const a = this.a;
    let t = a.now + 0.4;
    a.play('sfx:roomtone', a.now, { gain: 2.5, bus: a.room });
    const steps = this.ep.steps;
    for (let i = 0; i < steps.length && !this.stopped; i++) {
      const s = steps[i];
      if (!this.live(s)) continue;
      if ((s as { pre?: boolean }).pre) this.inPre = true;
      else if (this.inPre) {
        // the rehearsal is over: a clean table, and the ON AIR light goes on
        this.inPre = false; a.stopAllBeds(); this.offHook = false; this.noises = 0; this.lastWho = null; this.on({ t: 'onair' });
      }
      this.waiting = s.k === 'line' || s.k === 'flagline' ? 'line' : 'other';
      if (s.k === 'scene') { await this.until(t - 0.2); t += this.shift; this.shift = 0; this.scene = s.id; this.on({ t: 'scene', id: s.id, title: s.title }); continue; }
      if (s.k === 'music') {
        await this.until(t - LOOKAHEAD); t += this.shift; this.shift = 0;
        if (s.stopBeds) a.stopAllBeds();
        const b = a.bufs.get('music:' + s.track);
        const mp = a.play('music:' + s.track, t, { gain: 0.55 });
        this.on({ t: 'music', track: s.track });
        if (s.under && mp) {
          // the theme plays on under the announcer, ducked, and fades before the first cue
          mp.gain.gain.setValueAtTime(0.55, t + s.under - 0.4); mp.gain.gain.linearRampToValueAtTime(0.16, t + s.under + 0.2);
          this.under = { gain: mp.gain, src: mp.src }; t += s.under; this.lastWho = null; continue;
        }
        const next = steps[i + 1];
        t += (b?.duration ?? 4) - (next && next.k === 'line' ? 1.2 : 0.4);
        this.lastWho = null;
        continue;
      }
      if (this.reaction && s.k !== 'cue') {
        await this.until(t - LOOKAHEAD); t += this.shift; this.shift = 0;
        const r = this.reaction; this.reaction = null;
        if (!r) { i--; continue; }
        const said = this.say(r.id, r.who, r.text, t + 0.1, r.gag.startsWith('R_') ? 'adlib' : 'reaction');
        this.gags.add(r.gag);
        t = said.end + GAP_OTHER;
      }
      if (s.k === 'line' || s.k === 'flagline') {
        // cut for time: a pencilled-out line is never spoken; a sound kept going until it ends there
        if (s.k === 'line' && s.cut && !this.full) { this.endRidesAt(s.id, t + this.shift); continue; }
        if (this.skipLines > 0) { this.skipLines--; this.on({ t: 'skip', id: s.id }); continue; }
        let id = s.id, text = s.text;
        // the alt line for the most story branches that are all on (cow, cow-horse, cow-horse-storm): branches stack
        let best = 0;
        for (const [f, tx] of Object.entries(s.alt ?? {})) { const fl = f.split('-'); if (fl.length > best && fl.every(x => this.flags.has(x))) { best = fl.length; id = s.id + '_' + f; text = tx; } }
        await this.until(t - LOOKAHEAD); t += this.shift; this.shift = 0;
        if (this.reaction) { i--; continue; } // a noise came in while waiting: the reaction goes first
        if (best) this.gags.add(id);
        if (s.k === 'flagline') this.gags.add(s.id);
        const at = t;
        this.endRidesAt(s.id, at);
        const said = this.say(id, s.who, text, at, 'script', s.dir, s.id, s.k === 'line' && id === s.id && !this.full ? s.keep : undefined);
        if (!this.inPre) this.aired = true;
        const nx = steps.slice(i + 1).find(x => x.k !== 'scene' && this.live(x) && !(x.k === 'line' && x.cut && !this.full));
        t = nx && (nx.k === 'line' || nx.k === 'flagline') ? said.end + (this.lastWho === nx.who ? GAP_SAME : GAP_OTHER) : nx && nx.k === 'cue' ? said.spoken + BEAT : said.end + BEAT;
        if (this.curLine && this.curLine.id === id) { this.curLine.toCue = !!nx && nx.k === 'cue'; this.curLine.ref = this.curLine.toCue ? said.spoken : said.end; }
        continue;
      }
      if (s.k === 'cue') t = await this.cue(s, t);
    }
    if (this.stopped) return;
    await this.until(t + 0.5);
    for (const r of [...this.rides]) this.endRide(r, this.a.now);
    this.on({ t: 'end', ep: this.ep.id, results: this.results, rides: this.rideResults, gags: [...this.gags], noises: this.noises });
  }

  private async cue(step: Extract<Step, { k: 'cue' }>, mark: number): Promise<number> {
    const a = this.a;
    // a cue straight after another cue: its STAND BY gets its full half second after the last one is done
    mark = Math.max(mark, a.now + WIN.early + 0.6);
    let open = mark - WIN.early, close = mark + WIN.edge;
    this.shift = 0;
    await this.until(open - 0.25);
    // the line before the cue was cut short: the mark moves with it
    if (this.shift) { mark += this.shift; open = mark - WIN.early; close = mark + WIN.edge; this.shift = 0; }
    this.curLine = null;
    this.endRidesAt(step.id, open);
    if (this.under) { const u = this.under; this.under = null; u.gain.gain.cancelScheduledValues(a.now); u.gain.gain.setValueAtTime(u.gain.gain.value, a.now); u.gain.gain.linearRampToValueAtTime(0, a.now + 0.5); try { u.src.stop(a.now + 0.6); } catch { /* ended */ } }
    // the cover line is scheduled now and cancelled by a press, so a miss never waits on a timer
    const missId = 'M_' + step.id;
    const missAt = close + 0.05;
    // a pencilled cue for a sound under the scene may have no cover: missed, it simply never starts, and nothing is scored
    const al = step.miss ? AL[missId] : undefined;
    const mp = al ? a.play('line:' + missId, missAt, { offset: al.t0, dur: al.t1 - al.t0 }) : null;
    this.on({ t: 'cue', id: step.id, label: step.label, mark, open, close, expect: step.prop, pre: step.pre, branch: !!step.flag });
    const r = await new Promise<{ kind: 'hit' | 'wrong' | 'miss'; at: number; act?: Action }>(resolve => {
      // presses are taken from a quarter second before the window opens (graded early), so a press as the cue lights is never a stray noise
      this.pending = { step, mark, open: open - 0.25, close, missSrc: mp?.src ?? null, resolve };
      // a miss is called only from a tick that follows a short wait: after a long main-thread stall, presses queued during it are handled first
      // a miss is called only after one extra yield following a long stall (at most one per check), so a slow machine never hangs on a miss
      let last = performance.now(), yielded = false;
      const tick = () => { if (this.stopped) return; const w = performance.now(); const stalled = w - last > 60; last = w; if (a.now >= close + 0.02 && (!stalled || yielded)) resolve({ kind: 'miss', at: close }); else { yielded = stalled && a.now >= close + 0.02; setTimeout(tick, stalled ? 0 : 5); } };
      tick();
    });
    this.pending = null;
    if (!step.pre && (step.id === 'C04' || this.scene !== 'S1')) this.jimHere = true;
    // a sound under the scene only runs once it is in the show: a miss or a wrong prop has its own cover, so no ride
    if (step.ride && !step.pre && r.kind === 'hit') this.startRide(step, true);
    // rehearsal results are shown but never scored or counted
    const post = (res: CueResult) => { if (step.pre) res.pre = true; else this.results.push(res); this.on({ t: 'result', r: res }); };
    if (r.kind === 'miss' && (!step.miss || !al)) { this.on({ t: 'result', r: { id: step.id, label: step.label, expect: step.prop, grade: 'miss', quiet: true } }); return close + 0.1; }
    if (r.kind === 'miss' && step.miss && al) {
      if (!step.pre) this.gags.add(missId);
      this.on({ t: 'line', id: missId, audio: 'line:' + missId, who: step.miss.who, text: step.miss.text, at: mp?.at ?? missAt, dur: al.t1 - al.t0, words: al.w, kind: 'adlib' });
      post({ id: step.id, label: step.label, expect: step.prop, grade: 'miss', gag: step.pre ? undefined : missId });
      this.lastWho = step.miss.who;
      this.skipLines = step.miss.skip ?? 0;
      return (mp?.at ?? missAt) + (al.t1 - al.t0) + GAP_OTHER;
    }
    try { mp?.src.stop(); } catch { /* not started */ }
    const d = r.at - mark;
    if (r.kind === 'hit') {
      const ad = Math.abs(d);
      const grade: Grade = ad <= WIN.perfect ? 'perfect' : ad <= WIN.good ? 'good' : d < 0 ? 'early' : 'late';
      post({ id: step.id, label: step.label, expect: step.prop, got: r.act, grade, dms: Math.round(d * 1000) });
      if (step.prop === 'motor_stop' && r.act !== 'motor_stop' && a.hasBed('motor')) a.stopBed('motor', 2.2);
      const hold = HOLD[step.prop === 'motor' ? (this.scene === 'S1' ? 'motor' : 'motor_run') : step.prop] ?? 0.6;
      return a.now + hold;
    }
    // wrong prop: the cast covers for it, and some covers change the story
    const act = r.act!;
    const sp = step.wrong?.[act];
    let id: string, who: Who, text: string;
    if (step.pre && step.miss) { id = missId; who = step.miss.who; text = step.miss.text; } // the director names the right prop
    else if (sp) { id = 'W_' + step.id + '_' + act; who = sp.who; text = sp.text; if (sp.flag) this.flags.add(sp.flag); this.skipLines = sp.skip ?? 0; }
    else {
      // no cover written for this prop on this cue: the prop's own reaction the first time in a show, "there it goes again" after that
      who = this.jimHere ? 'JIM' : 'BESS'; const key = GENERIC[act] && !this.gags.has('G_' + act) ? act : 'again';
      id = 'G_' + key + '_' + who; text = GENERIC[key][who];
    }
    const gag = sp || id === missId ? id : 'G_' + id.split('_').slice(1, -1).join('_');
    if (!step.pre) this.gags.add(gag);
    post({ id: step.id, label: step.label, expect: step.prop, got: act, grade: 'wrong', dms: Math.round(d * 1000), gag: step.pre ? undefined : gag });
    const said = this.say(id, who, text, a.now + (HOLD[act] ?? 0.8), 'adlib');
    return said.end + GAP_OTHER;
  }
}
