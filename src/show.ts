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
  | { k: 'scene'; id: string; title: string }
  | { k: 'music'; id: string; track: string; stopBeds?: boolean; under?: number }
  | { k: 'line' | 'flagline'; id: string; who: Who; text: string; dir?: string; flag?: string; alt?: Record<string, string> }
  | { k: 'cue'; id: string; prop: Action; label: string; miss: Said; wrong?: Record<string, Said> };
export type Episode = { id: string; title: string; series: string; year: number; aired?: string; source: { url: string; note: string; broadcast?: string }; steps: Step[] };
export const EPISODES = [EP1, EP2] as unknown as Episode[];
export const EPISODE = EPISODES[0];
const GENERIC = GEN as Record<string, Record<string, string>>;
const AL = ALIGN as unknown as Record<string, { t0: number; t1: number; e: number; w: [number, number, number, number][] }>;

// early: a press this far before the mark still counts (as early), so a press as the line ends is never a miss
export const WIN = { perfect: 0.06, good: 0.15, edge: 0.35, early: 0.5 };
export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'miss' | 'wrong';
export interface CueResult { id: string; label: string; expect: Action; got?: Action; grade: Grade; dms?: number; gag?: string }
export type ShowEvent =
  | { t: 'scene'; id: string; title: string }
  | { t: 'music'; track: string }
  | { t: 'skip'; id: string }
  | { t: 'line'; id: string; row?: string; audio: string; who: Who; text: string; dir?: string; at: number; dur: number; words: [number, number, number, number][]; kind: 'script' | 'adlib' | 'reaction' }
  | { t: 'cue'; id: string; label: string; mark: number; open: number; close: number; expect: Action }
  | { t: 'result'; r: CueResult }
  | { t: 'sound'; action: Action; at: number; scripted: boolean }
  | { t: 'end'; results: CueResult[]; gags: string[]; noises: number };

/** Every ad-lib an episode can produce: miss covers, wrong-prop covers, generic reactions, flag lines and alt lines. */
export function gagsOf(ep: Episode): string[] {
  const g = new Set<string>();
  for (const s of ep.steps) if (s.k === 'cue') { g.add('M_' + s.id); for (const p of Object.keys(s.wrong ?? {})) g.add('W_' + s.id + '_' + p); }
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
  private under: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  constructor(a: AudioEngine, on: (e: ShowEvent) => void, ep: Episode = EPISODE) { this.a = a; this.on = on; this.ep = ep; this.jimHere = ep.id !== 'ep1'; this.scene = ep.steps[0]?.id ?? 'S1'; }

  static audioKeys(ep: Episode = EPISODE): [string, string][] {
    const k: [string, string][] = [];
    for (const id of lineIds(ep)) k.push(['line:' + id, 'audio/lines/' + id + '.mp3']);
    for (const s of ['bell', 'phone', 'hangup', 'door_slam', 'door_open', 'knock', 'motor', 'motor_run', 'motor_up', 'motor_stop', 'gears', 'siren', 'horn', 'horn_long', 'squeal', 'punch', 'gunshot', 'cowbell', 'coconuts', 'thunder', 'wind', 'bird', 'cellophane', 'roomtone', 'onair', 'buzzer', 'applause']) k.push(['sfx:' + s, 'audio/sfx/' + s + '.mp3']);
    for (const m of ['theme_open', 'transition', 'theme_close']) k.push(['music:' + m, 'audio/music/' + m + '.mp3']);
    return k;
  }

  private async until(t: number) { while (!this.stopped && this.a.now < t) await new Promise(r => setTimeout(r, Math.min(40, Math.max(4, (t - this.a.now) * 1000 - 8)))); }

  private say(id: string, who: Who, text: string, at: number, kind: 'script' | 'adlib' | 'reaction', dir?: string, row?: string) {
    const al = AL[id]; if (!al) { console.warn('no align', id); return { start: at, end: at, spoken: at }; }
    const dur = al.t1 - al.t0;
    const p = this.a.play('line:' + id, at, { offset: al.t0, dur });
    const start = p?.at ?? at;
    this.on({ t: 'line', id, row, audio: 'line:' + id, who, text, dir, at: start, dur, words: al.w, kind });
    this.lastWho = who;
    return { start, end: start + dur, spoken: start + al.e, src: p?.src };
  }
  private gapFor(who: Who) { return this.lastWho === who ? GAP_SAME : GAP_OTHER; }

  /** The sound a press makes, given the table's state. Returns the action actually performed. */
  perform(act: Action, at: number): Action {
    let real: Action = act; let sfx: string = act;
    const expect = this.pending?.step.prop;
    if (act === 'motor') {
      const on = this.a.hasBed('motor');
      if (expect === 'motor_stop' || (on && expect !== 'motor')) { real = 'motor_stop'; sfx = 'motor_stop'; this.a.stopBed('motor', 1.4); }
      else if (on) { this.a.bedGain('motor', 0.8, 0.3); sfx = ''; } // the cue wants the motor and it is already running: keep it going
      else { this.a.bed('motor', this.scene === 'S1' ? 'sfx:motor' : 'sfx:motor_run', this.scene === 'S1' ? 0.45 : 0.6, 0.25); sfx = ''; }
    } else if (act === 'motor_up') { this.a.bedGain('motor', 1.0, 0.8); }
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
      p.resolve({ kind: real === p.step.prop ? 'hit' : 'wrong', at: pt, act: real });
      return;
    }
    this.noises++;
    this.on({ t: 'sound', action: real, at: now, scripted: false });
    // an unscripted noise: somebody on mike reacts after the current line, now and then
    const key = String(real === 'motor_stop' ? 'motor_stop' : real);
    if (!p && now - this.lastReaction > 7 && GENERIC[key]) {
      const who: Who = this.jimHere ? 'JIM' : 'BESS';
      this.reaction = { who, id: 'G_' + key + '_' + who, text: GENERIC[key][who] };
      this.lastReaction = now;
    }
  }

  stop() { this.stopped = true; this.a.stopAllBeds(); }

  async run() {
    const a = this.a;
    let t = a.now + 0.4;
    a.play('sfx:roomtone', a.now, { gain: 2.5, bus: a.room });
    const steps = this.ep.steps;
    for (let i = 0; i < steps.length && !this.stopped; i++) {
      const s = steps[i];
      if (s.k === 'scene') { await this.until(t - 0.2); this.scene = s.id; this.on({ t: 'scene', id: s.id, title: s.title }); continue; }
      if (s.k === 'music') {
        await this.until(t - LOOKAHEAD);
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
        await this.until(t - LOOKAHEAD);
        const r = this.reaction; this.reaction = null;
        const said = this.say(r.id, r.who, r.text, t + 0.1, 'reaction');
        this.gags.add('G_' + r.id.split('_').slice(1, -1).join('_'));
        t = said.end + GAP_OTHER;
      }
      if (s.k === 'line' || s.k === 'flagline') {
        if (s.k === 'flagline' && !this.flags.has(s.flag!)) continue;
        if (this.skipLines > 0) { this.skipLines--; this.on({ t: 'skip', id: s.id }); continue; }
        let id = s.id, text = s.text;
        if (s.k === 'line' && s.alt) for (const [f, tx] of Object.entries(s.alt)) if (this.flags.has(f)) { id = s.id + '_' + f; text = tx; this.gags.add(id); }
        if (s.k === 'flagline') this.gags.add(s.id);
        await this.until(t - LOOKAHEAD);
        const at = t + (this.lastWho ? 0 : 0);
        const said = this.say(id, s.who, text, at, 'script', s.dir, s.id);
        const nx = steps.slice(i + 1).find(x => x.k !== 'scene');
        t = nx && (nx.k === 'line' || nx.k === 'flagline') ? said.end + (this.lastWho === nx.who ? GAP_SAME : GAP_OTHER) : nx && nx.k === 'cue' ? said.spoken + BEAT : said.end + BEAT;
        continue;
      }
      if (s.k === 'cue') t = await this.cue(s, t);
    }
    if (this.stopped) return;
    await this.until(t + 0.5);
    this.on({ t: 'end', results: this.results, gags: [...this.gags], noises: this.noises });
  }

  private async cue(step: Extract<Step, { k: 'cue' }>, mark: number): Promise<number> {
    const a = this.a;
    const open = mark - WIN.early, close = mark + WIN.edge;
    await this.until(open - 0.25);
    if (this.under) { const u = this.under; this.under = null; u.gain.gain.cancelScheduledValues(a.now); u.gain.gain.setValueAtTime(u.gain.gain.value, a.now); u.gain.gain.linearRampToValueAtTime(0, a.now + 0.5); try { u.src.stop(a.now + 0.6); } catch { /* ended */ } }
    // the cover line is scheduled now and cancelled by a press, so a miss never waits on a timer
    const missId = 'M_' + step.id;
    const missAt = close + 0.05;
    const al = AL[missId];
    const mp = a.play('line:' + missId, missAt, { offset: al.t0, dur: al.t1 - al.t0 });
    this.on({ t: 'cue', id: step.id, label: step.label, mark, open, close, expect: step.prop });
    const r = await new Promise<{ kind: 'hit' | 'wrong' | 'miss'; at: number; act?: Action }>(resolve => {
      this.pending = { step, mark, open, close, missSrc: mp?.src ?? null, resolve };
      // a miss is called only from a tick that follows a short wait: after a long main-thread stall, presses queued during it are handled first
      let last = performance.now();
      const tick = () => { if (this.stopped) return; const w = performance.now(); const stalled = w - last > 60; last = w; if (a.now >= close + 0.02 && !stalled) resolve({ kind: 'miss', at: close }); else setTimeout(tick, stalled ? 0 : 5); };
      tick();
    });
    this.pending = null;
    if (step.id === 'C04' || this.scene !== 'S1') this.jimHere = true;
    if (r.kind === 'miss') {
      this.results.push({ id: step.id, label: step.label, expect: step.prop, grade: 'miss', gag: missId });
      this.gags.add(missId);
      this.on({ t: 'line', id: missId, audio: 'line:' + missId, who: step.miss.who, text: step.miss.text, at: mp?.at ?? missAt, dur: al.t1 - al.t0, words: al.w, kind: 'adlib' });
      this.on({ t: 'result', r: this.results.at(-1)! });
      this.lastWho = step.miss.who;
      this.skipLines = step.miss.skip ?? 0;
      return (mp?.at ?? missAt) + (al.t1 - al.t0) + GAP_OTHER;
    }
    try { mp?.src.stop(); } catch { /* not started */ }
    const d = r.at - mark;
    if (r.kind === 'hit') {
      const ad = Math.abs(d);
      const grade: Grade = ad <= WIN.perfect ? 'perfect' : ad <= WIN.good ? 'good' : d < 0 ? 'early' : 'late';
      const res: CueResult = { id: step.id, label: step.label, expect: step.prop, got: r.act, grade, dms: Math.round(d * 1000) };
      this.results.push(res); this.on({ t: 'result', r: res });
      const hold = HOLD[step.prop === 'motor' ? (this.scene === 'S1' ? 'motor' : 'motor_run') : step.prop] ?? 0.6;
      return a.now + hold;
    }
    // wrong prop: the cast covers for it, and some covers change the story
    const act = r.act!;
    const sp = step.wrong?.[act];
    let id: string, who: Who, text: string;
    if (sp) { id = 'W_' + step.id + '_' + act; who = sp.who; text = sp.text; if (sp.flag) this.flags.add(sp.flag); this.skipLines = sp.skip ?? 0; }
    else if (this.gags.has('G_' + act) && !this.gags.has(missId)) { id = missId; who = step.miss.who; text = step.miss.text; this.skipLines = step.miss.skip ?? 0; }
    else { who = this.jimHere ? 'JIM' : 'BESS'; const key = act; id = 'G_' + key + '_' + who; text = GENERIC[key]?.[who] ?? ''; }
    // the generic reaction to a prop is heard once a show; after that the actor covers the cue with its own line
    const gag = sp || id === missId ? id : 'G_' + act;
    this.gags.add(gag);
    const res: CueResult = { id: step.id, label: step.label, expect: step.prop, got: act, grade: 'wrong', dms: Math.round(d * 1000), gag };
    this.results.push(res); this.on({ t: 'result', r: res });
    const said = this.say(id, who, text, a.now + (HOLD[act] ?? 0.8), 'adlib');
    return said.end + GAP_OTHER;
  }
}
