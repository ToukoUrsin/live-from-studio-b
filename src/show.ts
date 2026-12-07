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
  | { k: 'line' | 'flagline'; id: string; who: Who; text: string; dir?: string; flag?: string; alt?: Record<string, string>; pre?: boolean }
  /** pre: the director's rehearsal before the show (not scored); flag: a cue that is in the show only once that story branch is on */
  | { k: 'cue'; id: string; prop: Action; label: string; miss: Said; wrong?: Record<string, Said>; pre?: boolean; flag?: string };
export type Episode = { id: string; title: string; series: string; year: number; aired?: string; source: { url: string; note: string; broadcast?: string }; steps: Step[] };
export const EPISODES = [EP1, EP2] as unknown as Episode[];
export const EPISODE = EPISODES[0];
const GENERIC = GEN as Record<string, Record<string, string>>;
const AL = ALIGN as unknown as Record<string, { t0: number; t1: number; e: number; w: [number, number, number, number][] }>;

// early: a press this far before the mark still counts (as early), so a press as the line ends is never a miss
export const WIN = { perfect: 0.06, good: 0.15, edge: 0.35, early: 0.5 };
export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'miss' | 'wrong';
export interface CueResult { id: string; label: string; expect: Action; got?: Action; grade: Grade; dms?: number; gag?: string; pre?: boolean }
export type ShowEvent =
  | { t: 'scene'; id: string; title: string }
  | { t: 'music'; track: string }
  | { t: 'skip'; id: string }
  | { t: 'line'; id: string; row?: string; audio: string; who: Who; text: string; dir?: string; at: number; dur: number; words: [number, number, number, number][]; kind: 'script' | 'adlib' | 'reaction' }
  | { t: 'cue'; id: string; label: string; mark: number; open: number; close: number; expect: Action; pre?: boolean; branch?: boolean }
  | { t: 'onair' }
  | { t: 'result'; r: CueResult }
  | { t: 'sound'; action: Action; at: number; scripted: boolean }
  | { t: 'cut'; id: string; at: number }
  | { t: 'end'; ep: string; results: CueResult[]; gags: string[]; noises: number };

/** Every ad-lib an episode can produce: miss covers, wrong-prop covers, generic reactions, flag lines and alt lines. */
export function gagsOf(ep: Episode): string[] {
  const g = new Set<string>();
  for (const s of ep.steps) if (s.k === 'cue' && !s.pre) { g.add('M_' + s.id); for (const p of Object.keys(s.wrong ?? {})) g.add('W_' + s.id + '_' + p); }
  for (const p of Object.keys(GENERIC)) g.add('G_' + p);
  for (const s of ep.steps) if (s.k === 'flagline') g.add(s.id); else if (s.k === 'line' && s.alt) for (const f of Object.keys(s.alt)) g.add(s.id + '_' + f);
  return [...g];
}
export const ALL_GAGS = gagsOf(EPISODE);
/** Line audio an episode needs: its own lines and covers plus the shared generic reactions. */
function lineIds(ep: Episode): string[] {
  const own = new Set<string>();
  for (const s of ep.steps) {
    if (s.k === 'line' || s.k === 'flagline') { own.add(s.id); for (const f of Object.keys((s as { alt?: Record<string, string> }).alt ?? {})) own.add(s.id + '_' + f); }
    if (s.k === 'cue') { own.add('M_' + s.id); for (const p of Object.keys(s.wrong ?? {})) own.add('W_' + s.id + '_' + p); }
  }
  return Object.keys(AL).filter(id => own.has(id) || id.startsWith('G_'));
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
  private reaction: null | { who: Who; id: string; text: string } = null;
  private lastReaction = -99;
  private lastWho: Who | null = null;
  private lastPress = -99;
  private lastAct: Action | null = null;
  private skipLines = 0;
  /** what the run loop is waiting for: only a gap before a script line may be cut into by a reaction */
  private waiting: 'line' | 'other' = 'other';
  /** seconds the rest of the show moved back because an actor stopped mid-line to react */
  private shift = 0;
  private curLine: null | { id: string; row?: string; who: Who; text: string; dir?: string; start: number; dur: number; src?: AudioBufferSourceNode; words: [number, number, number, number][]; off: number; ref?: number; toCue?: boolean } = null;
  private under: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  /** play the director's rehearsal before the show */
  rehearse: boolean;
  private inPre = false;
  constructor(a: AudioEngine, on: (e: ShowEvent) => void, ep: Episode = EPISODE, opts: { rehearse?: boolean } = {}) { this.rehearse = opts.rehearse ?? false; this.a = a; this.on = on; this.ep = ep; this.jimHere = ep.id !== 'ep1'; this.scene = ep.steps[0]?.id ?? 'S1'; }

  static audioKeys(ep: Episode = EPISODE): [string, string][] {
    const k: [string, string][] = [];
    for (const id of lineIds(ep)) k.push(['line:' + id, 'audio/lines/' + id + '.mp3']);
    for (const s of ['bell', 'phone', 'hangup', 'door_slam', 'door_open', 'knock', 'motor', 'motor_run', 'motor_up', 'motor_stop', 'gears', 'siren', 'horn', 'horn_long', 'squeal', 'punch', 'gunshot', 'cowbell', 'coconuts', 'thunder', 'wind', 'bird', 'cellophane', 'roomtone', 'onair', 'buzzer', 'applause']) k.push(['sfx:' + s, 'audio/sfx/' + s + '.mp3']);
    for (const m of ['theme_open', 'transition', 'theme_close']) k.push(['music:' + m, 'audio/music/' + m + '.mp3']);
    return k;
  }

  private async until(t: number) { while (!this.stopped && this.a.now < t + this.shift) await new Promise(r => setTimeout(r, Math.min(40, Math.max(4, (t + this.shift - this.a.now) * 1000 - 8)))); }

  private say(id: string, who: Who, text: string, at: number, kind: 'script' | 'adlib' | 'reaction', dir?: string, row?: string) {
    const al = AL[id]; if (!al) { console.warn('no align', id); return { start: at, end: at, spoken: at }; }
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
      // the volume control on a cue that starts the motor starts it, loud
      if (expect === 'motor' && !this.a.hasBed('motor')) { this.a.bed('motor', this.scene === 'S1' ? 'sfx:motor' : 'sfx:motor_run', this.scene === 'S1' ? 0.45 : 0.6, 0.25); this.a.bedGain('motor', 1.0, 0.8); real = 'motor'; sfx = ''; }
      else this.a.bedGain('motor', 1.0, 0.8);
    }
    else if (act === 'phone') { sfx = this.offHook ? 'hangup' : 'phone'; this.offHook = !this.offHook; }
    else if (act === 'horn' && this.pending?.step.label.includes('INSISTENT')) sfx = 'horn_long';
    if (sfx) this.a.play('sfx:' + sfx, at, { gain: 0.9 });
    return real;
  }

  /** A press from the player (keyboard, mouse or touch). evStamp is the DOM event's timeStamp. */
  press(act: Action, evStamp: number) {
    if (this.stopped) return;
    const pt = this.a.pressTime(evStamp);
    const now = this.a.now;
    // a doubled input (key bounce, or key and click on the same prop together) counts once
    if (act === this.lastAct && pt - this.lastPress < 0.25) return;
    this.lastPress = pt; this.lastAct = act;
    const real = this.perform(act, now);
    const p = this.pending;
    if (p && pt >= p.open && pt <= p.close + 0.02) {
      this.on({ t: 'sound', action: real, at: now, scripted: true });
      const same = real === p.step.prop || (!!FAMILY[real] && FAMILY[real] === FAMILY[p.step.prop] && !p.step.wrong?.[real]);
      p.resolve({ kind: same ? 'hit' : 'wrong', at: pt, act: real });
      return;
    }
    this.noises++;
    this.on({ t: 'sound', action: real, at: now, scripted: false });
    // an unscripted noise: somebody on mike reacts after the current line, now and then
    const key = String(real === 'motor_stop' ? 'motor_stop' : real);
    // each prop's reaction is heard once a show: the cast stops remarking on a noise it has already remarked on
    if (!p && !this.inPre && now - this.lastReaction > 7 && GENERIC[key] && !this.gags.has('G_' + key)) {
      const who: Who = this.jimHere ? 'JIM' : 'BESS';
      this.reaction = { who, id: 'G_' + key + '_' + who, text: GENERIC[key][who] };
      this.lastReaction = now;
      this.cutIn();
    }
  }

  /** A stray noise in the middle of a long line: the actor stops at the next word, reacts, then picks the line up again. */
  private cutIn() {
    const c = this.curLine, r = this.reaction, a = this.a;
    if (!c || !r || this.waiting !== 'line' || !c.src || c.who === 'ANNOUNCER') return;
    const now = a.now, rel = now + 0.12 - c.start;
    if (c.start + c.dur - now < 1.6 || rel < 0) return;
    const w = c.words.find(x => x[0] >= rel && x[0] > 0.3); if (!w || c.dur - w[0] < 0.8) return;
    const cutAt = c.start + w[0];
    try { c.src.stop(cutAt); } catch { return; }
    this.reaction = null;
    const said = this.say(r.id, r.who, r.text, cutAt + 0.12, 'reaction');
    this.gags.add('G_' + r.id.split('_').slice(1, -1).join('_'));
    const resumeAt = said.end + 0.3, rest = c.dur - w[0];
    const p = a.play('line:' + c.id, resumeAt, { offset: c.off + w[0], dur: rest });
    const back = { ...c, start: resumeAt - w[0], src: p?.src, ref: c.ref === undefined ? undefined : c.ref + (resumeAt - cutAt) };
    this.curLine = back;
    setTimeout(() => { if (!this.stopped) { this.on({ t: 'line', id: c.id, row: c.row, audio: 'line:' + c.id, who: c.who, text: c.text, dir: c.dir, at: back.start, dur: c.dur, words: c.words, kind: 'script' }); this.lastWho = c.who; } }, Math.max(0, (resumeAt - a.now) * 1000 - 30));
    this.shift += resumeAt - cutAt;
  }

  stop() { this.stopped = true; this.a.stopAllBeds(); }

  /** The director's "cut to the cue" signal: the actor drops the rest of the line at the next word, and the show moves on. */
  hurry(): boolean {
    const c = this.curLine, a = this.a;
    if (this.stopped || !c || !c.src || c.ref === undefined || this.pending) return false;
    const now = a.now, rel = now + 0.06 - c.start;
    if (rel < 0.2 || c.start + c.dur - now < 0.45) return false;
    const w = c.words.find(x => x[0] >= rel);
    const cutAt = w ? c.start + w[0] : now + 0.06;
    if (c.start + c.dur - cutAt < 0.3) return false;
    try { c.src.stop(cutAt); } catch { return false; }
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
        const said = this.say(r.id, r.who, r.text, t + 0.1, 'reaction');
        this.gags.add('G_' + r.id.split('_').slice(1, -1).join('_'));
        t = said.end + GAP_OTHER;
      }
      if (s.k === 'line' || s.k === 'flagline') {
        if (this.skipLines > 0) { this.skipLines--; this.on({ t: 'skip', id: s.id }); continue; }
        let id = s.id, text = s.text;
        if (s.k === 'line' && s.alt) for (const [f, tx] of Object.entries(s.alt)) if (this.flags.has(f)) { id = s.id + '_' + f; text = tx; this.gags.add(id); }
        if (s.k === 'flagline') this.gags.add(s.id);
        await this.until(t - LOOKAHEAD); t += this.shift; this.shift = 0;
        if (this.reaction) { i--; continue; } // a noise came in while waiting: the reaction goes first
        const at = t;
        const said = this.say(id, s.who, text, at, 'script', s.dir, s.id);
        const nx = steps.slice(i + 1).find(x => x.k !== 'scene' && this.live(x));
        t = nx && (nx.k === 'line' || nx.k === 'flagline') ? said.end + (this.lastWho === nx.who ? GAP_SAME : GAP_OTHER) : nx && nx.k === 'cue' ? said.spoken + BEAT : said.end + BEAT;
        if (this.curLine && this.curLine.id === id) { this.curLine.toCue = !!nx && nx.k === 'cue'; this.curLine.ref = this.curLine.toCue ? said.spoken : said.end; }
        continue;
      }
      if (s.k === 'cue') t = await this.cue(s, t);
    }
    if (this.stopped) return;
    await this.until(t + 0.5);
    this.on({ t: 'end', ep: this.ep.id, results: this.results, gags: [...this.gags], noises: this.noises });
  }

  private async cue(step: Extract<Step, { k: 'cue' }>, mark: number): Promise<number> {
    const a = this.a;
    let open = mark - WIN.early, close = mark + WIN.edge;
    this.shift = 0;
    await this.until(open - 0.25);
    // the line before the cue was cut short: the mark moves with it
    if (this.shift) { mark += this.shift; open = mark - WIN.early; close = mark + WIN.edge; this.shift = 0; }
    this.curLine = null;
    if (this.under) { const u = this.under; this.under = null; u.gain.gain.cancelScheduledValues(a.now); u.gain.gain.setValueAtTime(u.gain.gain.value, a.now); u.gain.gain.linearRampToValueAtTime(0, a.now + 0.5); try { u.src.stop(a.now + 0.6); } catch { /* ended */ } }
    // the cover line is scheduled now and cancelled by a press, so a miss never waits on a timer
    const missId = 'M_' + step.id;
    const missAt = close + 0.05;
    const al = AL[missId];
    const mp = a.play('line:' + missId, missAt, { offset: al.t0, dur: al.t1 - al.t0 });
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
    // rehearsal results are shown but never scored or counted
    const post = (res: CueResult) => { if (step.pre) res.pre = true; else this.results.push(res); this.on({ t: 'result', r: res }); };
    if (r.kind === 'miss') {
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
      const hold = HOLD[step.prop === 'motor' ? (this.scene === 'S1' ? 'motor' : 'motor_run') : step.prop] ?? 0.6;
      return a.now + hold;
    }
    // wrong prop: the cast covers for it, and some covers change the story
    const act = r.act!;
    const sp = step.wrong?.[act];
    let id: string, who: Who, text: string;
    if (step.pre) { id = missId; who = step.miss.who; text = step.miss.text; } // the director names the right prop
    else if (sp) { id = 'W_' + step.id + '_' + act; who = sp.who; text = sp.text; if (sp.flag) this.flags.add(sp.flag); this.skipLines = sp.skip ?? 0; }
    else if (this.gags.has('G_' + act) && !this.gags.has(missId)) { id = missId; who = step.miss.who; text = step.miss.text; this.skipLines = step.miss.skip ?? 0; }
    else { who = this.jimHere ? 'JIM' : 'BESS'; const key = act; id = 'G_' + key + '_' + who; text = GENERIC[key]?.[who] ?? ''; }
    // the generic reaction to a prop is heard once a show; after that the actor covers the cue with its own line
    const gag = sp || id === missId ? id : 'G_' + act;
    if (!step.pre) this.gags.add(gag);
    post({ id: step.id, label: step.label, expect: step.prop, got: act, grade: 'wrong', dms: Math.round(d * 1000), gag: step.pre ? undefined : gag });
    const said = this.say(id, who, text, a.now + (HOLD[act] ?? 0.8), 'adlib');
    return said.end + GAP_OTHER;
  }
}
