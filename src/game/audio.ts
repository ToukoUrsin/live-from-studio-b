// Audio: five buses (voice, on-air effects, table mechanics, music, beds) into a gentle compressor.
// While a line plays the table bus ducks by 12 dB so no cue is lost under the machine.
// Table sounds are synthesised; on-air effects, lines and music are the recorded files in public/audio.
export type BusName = 'voice' | 'onair' | 'table' | 'music' | 'bed';
/** at: the audio-clock time the source starts; first: the audio-clock time of its first audible sample (|x| > 0.02) */
export interface Playing { src: AudioBufferSourceNode; gain: GainNode; dur: number; ended: Promise<void>; at?: number; first?: number }
/** seconds from `from` to the first sample louder than -34 dBFS (the first audible sound of a recording) */
export function onsetOf(b: AudioBuffer, from = 0): number {
  const d = b.getChannelData(0), sr = b.sampleRate; const i0 = Math.max(0, Math.floor(from * sr)), i1 = Math.min(d.length, i0 + sr * 3);
  for (let i = i0; i < i1; i++) if (d[i] > 0.02 || d[i] < -0.02) return (i - i0) / sr;
  return 0;
}

export class AudioEngine {
  ctx: AudioContext; master: GainNode; buses: Record<BusName, GainNode>; duckNode: GainNode; musicDuck: GainNode;
  private bufs = new Map<string, Promise<AudioBuffer | null>>();
  // compressed bytes, fetched once (in show order by prefetch, or on demand); decoded buffers of spoken lines are dropped after a while
  private bytes = new Map<string, Promise<ArrayBuffer | null>>(); private queue: string[] = []; private inflight = 0; private lineLru: string[] = [];
  late: string[] = []; loadedBytes = 0;
  private noise: AudioBuffer; private rollGain: GainNode; private rollFilter: BiquadFilterNode;
  private voices = 0; muted = false; played: string[] = [];
  /** ctx: an OfflineAudioContext for the mix measurements (tools/sfx-mix.mjs); the game always makes its own */
  constructor(given?: AudioContext) {
    const AC = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    const ctx = this.ctx = given ?? new AC({ latencyHint: 'interactive' });
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.duckNode = ctx.createGain(); this.duckNode.connect(this.master);
    this.musicDuck = ctx.createGain(); this.musicDuck.connect(this.master);
    const bus = (g: number, dest: AudioNode) => { const n = ctx.createGain(); n.gain.value = g; n.connect(dest); return n; };
    this.buses = { voice: bus(1.0, this.master), onair: bus(0.8, this.master), table: bus(0.42, this.duckNode), music: bus(0.42, this.musicDuck), bed: bus(0.32, this.musicDuck) };
    const nb = this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; this.rollFilter = ctx.createBiquadFilter(); this.rollFilter.type = 'lowpass'; this.rollFilter.frequency.value = 260; this.rollGain = ctx.createGain(); this.rollGain.gain.value = 0;
    src.connect(this.rollFilter); this.rollFilter.connect(this.rollGain); this.rollGain.connect(this.buses.table); src.start();
    // the coil and rubber thumps go through a soft saturator, so a hit has body without a higher peak
    const sh = ctx.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } sh.curve = cv; sh.oversample = '2x';
    this.body = ctx.createGain(); this.body.gain.value = 0.8; this.body.connect(sh); sh.connect(this.buses.table);
  }
  private body: GainNode;
  get now() { return this.ctx.currentTime; }
  resume() { if (this.ctx.state !== 'running') void this.ctx.resume(); }
  setMuted(m: boolean) { this.muted = m; this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.now, 0.02); }
  private fetchBytes(url: string): Promise<ArrayBuffer | null> {
    let p = this.bytes.get(url);
    if (!p) {
      p = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(b => { this.loadedBytes += b.byteLength; return b; }).catch(() => null);
      this.bytes.set(url, p);
    }
    return p;
  }
  /** queue files to download in this order, a few at a time, without decoding them (the page never waits on this) */
  prefetch(urls: string[], front = false) {
    const fresh = urls.filter(u => !this.bytes.has(u) && !this.queue.includes(u));
    this.queue = front ? [...fresh, ...this.queue] : [...this.queue, ...fresh];
    this.pump();
  }
  private pump() {
    while (this.inflight < 3 && this.queue.length) {
      const u = this.queue.shift()!; if (this.bytes.has(u)) continue;
      this.inflight++; void this.fetchBytes(u).finally(() => { this.inflight--; this.pump(); });
    }
  }
  /** true once the file's bytes are here (it can play without a network wait) */
  async ready(url: string) { return this.bytes.has(url) && !!(await this.bytes.get(url)); }
  load(url: string): Promise<AudioBuffer | null> {
    let p = this.bufs.get(url);
    if (!p) {
      p = this.fetchBytes(url).then(b => b ? this.ctx.decodeAudioData(b.slice(0)) : null).catch(() => null); this.bufs.set(url, p);
      if (url.includes('/lines/')) { this.lineLru.push(url); if (this.lineLru.length > 24) this.bufs.delete(this.lineLru.shift()!); }
    }
    return p;
  }
  /** deadline (s, wall clock): if the file is not loaded by then, give up and return null (the caller shows a caption instead) */
  async play(url: string, bus: BusName, o: { gain?: number; loop?: boolean; rate?: number; when?: number; deadline?: number; segs?: [number, number][]; offset?: number } = {}): Promise<Playing | null> {
    let b: AudioBuffer | null | undefined;
    const dl = o.deadline ?? (o.loop ? undefined : url.includes('/music/') ? 2 : url.includes('/sfx/') ? 0.5 : undefined);
    if (dl != null) {
      b = await Promise.race([this.load(url), new Promise<undefined>(r => setTimeout(() => r(undefined), dl * 1000))]);
      if (b === undefined) { this.late.push(url.split('/').pop()!); return null; }
    } else b = await this.load(url);
    if (!b) return null;
    const ctx = this.ctx; let src = ctx.createBufferSource(); src.buffer = b; src.loop = !!o.loop; src.playbackRate.value = o.rate ?? 1;
    const gain = ctx.createGain(); gain.gain.value = o.gain ?? 1; gain.connect(this.buses[bus]);
    const off = Math.max(0, Math.min(o.offset ?? 0, b.duration - 0.05));
    let dur = (b.duration - off) / (o.rate ?? 1); let at = 0, first = 0;
    if (o.segs?.length) {
      // only these stretches of the recording, back to back with a breath between, each faded in and out over 12 ms
      const t0 = Math.max(ctx.currentTime, o.when ?? 0); at = t0; first = t0 + onsetOf(b, o.segs[0][0]);
      o.segs.forEach(([off, len], k) => {
        const s = k ? ctx.createBufferSource() : src; if (k) s.buffer = b; const g = ctx.createGain(); s.connect(g); g.connect(gain);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 0.012); g.gain.setValueAtTime(1, at + Math.max(0.013, len - 0.012)); g.gain.linearRampToValueAtTime(0, at + len);
        s.start(at, off, len); at += len + 0.06; src = s;
      });
      dur = at - 0.06 - t0; at = t0;
    } else { src.connect(gain); at = Math.max(ctx.currentTime, o.when ?? 0); src.start(at, off); first = at + (bus === 'voice' ? onsetOf(b, off) : 0); }
    this.played.push(url.split('/').pop()!); if (this.played.length > 400) this.played.shift();
    const ended = new Promise<void>(r => { src.onended = () => r(); });
    if (bus === 'voice') { this.voiceOn(); void ended.then(() => this.voiceOff()); }
    return { src, gain, dur, ended, at, first };
  }
  /** the music swells (house lights up) or settles back: level 1 is the normal mix */
  swell(level: number, t = 0.8) { this.buses.music.gain.setTargetAtTime(0.42 * level, this.now, t / 3); }
  fadeOut(p: Playing | null, t = 0.4) { if (!p) return; try { p.gain.gain.setTargetAtTime(0, this.now, t / 3); p.src.stop(this.now + t + 0.1); } catch { /* already stopped */ } }
  private voiceOn() { this.voices++; this.duckNode.gain.setTargetAtTime(this.covering ? 0.1 : 0.25, this.now, 0.03); this.musicDuck.gain.setTargetAtTime(this.covering ? 0.25 : 0.5, this.now, 0.05); }
  private voiceOff() { this.voices = Math.max(0, this.voices - 1); if (!this.voices && !this.covering) { this.duckNode.gain.setTargetAtTime(1, this.now + 0.15, 0.12); this.musicDuck.gain.setTargetAtTime(1, this.now + 0.2, 0.2); } }
  /** the cast covering a wrong sound: the table drops 20 dB and the music and beds to a quarter, so the cover line is heard over the toy */
  private covering = false;
  coverDuck(on: boolean) {
    this.covering = on;
    if (on) { this.duckNode.gain.setTargetAtTime(0.1, this.now, 0.03); this.musicDuck.gain.setTargetAtTime(0.25, this.now, 0.05); }
    else if (this.voices) { this.duckNode.gain.setTargetAtTime(0.25, this.now, 0.1); this.musicDuck.gain.setTargetAtTime(0.5, this.now, 0.1); }
    else { this.duckNode.gain.setTargetAtTime(1, this.now + 0.15, 0.12); this.musicDuck.gain.setTargetAtTime(1, this.now + 0.2, 0.2); }
  }
  get speaking() { return this.voices > 0; }
  /** table mechanics on or off (off on the title, where the table plays itself) */
  tableOn(on: boolean) { this.buses.table.gain.setTargetAtTime(on ? 0.42 : 0, this.now, 0.05); }

  // ---------- synthesised table mechanics ----------
  private nz(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', bus: BusName = 'table') {
    const t = this.now, c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(f); f.connect(g); g.connect(this.buses[bus]); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  private tone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', bus: BusName = 'table', delay = 0, dest?: AudioNode, atk = 0.004) {
    const t = this.now + delay, c = this.ctx; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.6);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + atk); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); g.connect(dest ?? this.buses[bus]); o.start(t); o.stop(t + dur + 0.05);
  }
  /** the attack: a few ms of bright noise, the strike of metal on metal or ball on rubber */
  private click(gain: number, hp = 3000, dur = 0.008) { this.nz(dur, hp, 0.7, gain, 'highpass'); }
  /** the weight: a sine that drops fast in pitch (a coil or a rubber ring giving), through the soft saturator */
  private thump(f0: number, f1: number, dur: number, gain: number, delay = 0) { this.tone(f0, f1, dur, gain, 'sine', 'table', delay, this.body, 0.0015); }
  chime(f: number, gain = 0.35, delay = 0) { [1, 2.76, 5.4].forEach((m, i) => this.tone(f * m, f * m * 0.998, 1.3 / (i + 1), gain / (i * 1.8 + 1), 'sine', 'table', delay)); }
  // a flipper: the coil slams the bat (click and a low clunk), the linkage rattles; letting go is a softer clack
  flip(up: boolean) {
    if (up) { this.click(0.45, 2400, 0.007); this.thump(118, 46, 0.1, 0.9); this.nz(0.06, 650, 1.3, 0.4); this.tone(150, 70, 0.07, 0.35, 'triangle'); }
    else { this.click(0.16, 2000, 0.005); this.thump(85, 44, 0.05, 0.35); this.nz(0.04, 1200, 1, 0.2); }
  }
  // a pop bumper: the ring snaps down hard (click, a heavy thump, a burst of metal) and the deco bell answers, quieter than before
  bumper() { this.click(0.6, 2600, 0.009); this.thump(150, 50, 0.14, 1.0); this.nz(0.06, 1500, 1, 0.45); this.tone(240, 80, 0.09, 0.35, 'triangle'); this.chime(1046, 0.13); }
  // a slingshot: a hard snap and the rubber band's twang
  sling() { this.click(0.55, 2000, 0.008); this.thump(125, 52, 0.09, 0.85); this.nz(0.06, 900, 0.8, 0.45); this.tone(390, 260, 0.08, 0.14, 'triangle'); }
  // a target: a sharp knock with a woody ring
  target() { this.click(0.5, 3400, 0.006); this.thump(185, 90, 0.07, 0.7); this.nz(0.09, 1250, 7, 1.1); this.tone(320, 130, 0.06, 0.22, 'square'); }
  post(v: number) { const k = Math.min(1, v * 0.4); this.nz(0.035, 1700, 1.2, 0.5 * k); this.thump(160, 70, 0.045, 0.45 * k); }
  wall(v: number) { this.nz(0.03, 900, 0.8, Math.min(0.4, v * 0.12)); }
  plunge(p: number) { this.nz(0.22, 380 + 900 * p, 0.7, 0.8); this.tone(95, 45, 0.18, 0.75, 'triangle'); }
  pull() { this.nz(0.12, 300, 0.6, 0.15); }
  // the drain: the ball drops into the trough (a deep thud and a rattle), then the falling tone
  drain() { this.thump(72, 30, 0.38, 1.0); this.nz(0.22, 320, 0.7, 0.45, 'lowpass'); this.tone(330, 110, 0.6, 0.4, 'triangle', 'table', 0.06); this.tone(220, 70, 0.8, 0.32, 'sine', 'table', 0.18); }
  lane() { this.chime(1568, 0.18); }
  /** FOOTSTEPS: one footstep on the foley gravel tray (a soft heel thump and a short crunch, all code-made) */
  step() { this.thump(110, 60, 0.06, 0.35); this.nz(0.07, 2400, 0.9, 0.3); this.nz(0.05, 900, 0.8, 0.22, 'bandpass', 'table'); }
  /** WIND MACHINE: one turn of the spinner's crank, a small wooden tick */
  tick(hp = 3000) { this.click(0.1, hp, 0.004); }
  /** WIND MACHINE: the drum spinning down after a crank. Noise through a band that falls in pitch, pulsed at the blade rate as it slows: a whir, not a click per turn */
  whir(speed: number) {
    const c = this.ctx, t = this.now; const T = Math.max(0.3, Math.log((1.2 * speed + 1.5) / 1.5) / 1.2);
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(700 + speed * 45, t); f.frequency.exponentialRampToValueAtTime(420, t + T);
    const am = c.createGain(); am.gain.value = 0.55; const lfo = c.createOscillator(); lfo.type = 'triangle'; const depth = c.createGain(); depth.gain.value = 0.45; lfo.connect(depth); depth.connect(am.gain);
    lfo.frequency.setValueAtTime(Math.max(3, speed * 2), t); lfo.frequency.exponentialRampToValueAtTime(3, t + T);
    const g = c.createGain(); const peak = Math.min(0.2, 0.05 + speed / 130); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.03); g.gain.setTargetAtTime(0.0001, t + 0.05, T / 3);
    s.connect(f); f.connect(am); am.connect(g); g.connect(this.buses.table); s.start(t, Math.random() * 1.5); lfo.start(t); s.stop(t + T + 0.2); lfo.stop(t + T + 0.2);
  }
  rollover() { this.nz(0.03, 3500, 2, 0.25); this.chime(1318, 0.15); }
  /** a cue goes live: the studio's two-note cue light, over the table and under the voices */
  cueCall() { this.chime(988, 0.34); this.chime(1318, 0.34, 0.13); }
  // on the mark: the knocker-like thump lands with the hit, then the three-note studio chime
  cueOk() { this.click(0.4, 2600, 0.01); this.thump(105, 42, 0.22, 1.0); this.chime(784, 0.4); this.chime(988, 0.36, 0.11); this.chime(1175, 0.36, 0.22); }
  miss() { this.tone(220, 180, 0.35, 0.3, 'sawtooth'); this.tone(165, 120, 0.45, 0.3, 'sawtooth', 'table', 0.12); }
  knocker() { this.tone(70, 35, 0.25, 1.0, 'square'); this.nz(0.12, 300, 0.7, 0.9); }
  tiltWarn() { this.tone(110, 100, 0.3, 0.6, 'sawtooth'); }
  nudge() { this.nz(0.08, 160, 0.7, 0.7, 'lowpass'); }
  /** the morning paper lands: a low thump and a slap of paper */
  thud() { this.tone(90, 40, 0.35, 1.0, 'sine', 'onair'); this.nz(0.09, 1800, 0.6, 0.7, 'bandpass', 'onair'); this.nz(0.2, 500, 0.5, 0.5, 'lowpass', 'onair'); }
  jackpot() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.chime(f, 0.32, i * 0.07)); }
  roll(speed: number, live: boolean) {
    const g = live ? Math.min(0.55, speed * 0.16) : 0; this.rollGain.gain.setTargetAtTime(g, this.now, 0.05);
    this.rollFilter.frequency.setTargetAtTime(180 + speed * 140, this.now, 0.05);
  }
}
