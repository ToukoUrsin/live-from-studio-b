// Web Audio engine: one context, buses, buffers, beds, press-to-audio-clock mapping.
export type Buf = AudioBuffer;
// the show's audio starts downloading while the title is up, so pressing Go on the air rarely waits
const pre = new Map<string, Promise<ArrayBuffer>>();
export function prefetch(urls: string[]) { for (const u of urls) if (!pre.has(u)) pre.set(u, fetch(u).then(r => { if (!r.ok) throw new Error('audio ' + u + ' ' + r.status); return r.arrayBuffer(); })); }
export class AudioEngine {
  ctx: AudioContext;
  master: GainNode;
  air: GainNode;      // what goes out on the air (voices, foley, music)
  room: GainNode;     // studio room tone, UI clicks
  comp: DynamicsCompressorNode; radioIn: AudioNode; radioOn = false;
  bufs = new Map<string, Buf>();
  beds = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  offsetMs = 0;       // player's calibration: added to press times
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(this.master);
    this.air = this.ctx.createGain(); this.air.connect(comp); this.comp = comp;
    // the listener's set at home: a narrow band and a little grit, switched in on demand
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 280;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.9;
    const sh = this.ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } sh.curve = c;
    const mk = this.ctx.createGain(); mk.gain.value = 1.5;
    hp.connect(lp); lp.connect(sh); sh.connect(mk); mk.connect(comp); this.radioIn = hp;
    this.room = this.ctx.createGain(); this.room.connect(this.master);
  }
  setRadio(on: boolean) { if (on === this.radioOn) return; this.radioOn = on; this.air.disconnect(); this.air.connect(on ? this.radioIn : this.comp); }
  get now() { return this.ctx.currentTime; }
  async resume() { if (this.ctx.state !== 'running') await this.ctx.resume(); }
  async load(key: string, url: string) {
    if (this.bufs.has(key)) return this.bufs.get(key)!;
    prefetch([url]); let raw: ArrayBuffer;
    try { raw = (await pre.get(url)!).slice(0); } catch { pre.delete(url); const r = await fetch(url); if (!r.ok) throw new Error('audio ' + url + ' ' + r.status); raw = await r.arrayBuffer(); }
    const b = await this.ctx.decodeAudioData(raw);
    this.bufs.set(key, b); return b;
  }
  /** Map a DOM event timestamp (performance.now() clock) to the audio clock. */
  pressTime(evStamp: number): number {
    const ts = (this.ctx as AudioContext & { getOutputTimestamp?: () => AudioTimestamp }).getOutputTimestamp?.();
    let t: number;
    if (ts && ts.contextTime !== undefined && ts.performanceTime) t = ts.contextTime + (evStamp - ts.performanceTime) / 1000;
    else t = this.ctx.currentTime - (performance.now() - evStamp) / 1000;
    return t - this.offsetMs / 1000;
  }
  play(key: string, when = 0, opts: { gain?: number; offset?: number; dur?: number; bus?: AudioNode; rate?: number } = {}) {
    const b = this.bufs.get(key); if (!b) { console.warn('missing buffer', key); return null; }
    const src = this.ctx.createBufferSource(); src.buffer = b;
    if (opts.rate) src.playbackRate.value = opts.rate;
    const g = this.ctx.createGain(); g.gain.value = opts.gain ?? 1;
    src.connect(g); g.connect(opts.bus ?? this.air);
    const at = Math.max(when, this.ctx.currentTime);
    if (opts.dur !== undefined) src.start(at, opts.offset ?? 0, opts.dur); else src.start(at, opts.offset ?? 0);
    return { src, gain: g, at };
  }
  bed(name: string, key: string, gain: number, fade = 0.4) {
    this.stopBed(name, 0.2);
    const b = this.bufs.get(key); if (!b) return;
    const src = this.ctx.createBufferSource(); src.buffer = b; src.loop = true;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, this.now); g.gain.linearRampToValueAtTime(gain, this.now + fade);
    src.connect(g); g.connect(this.air); src.start();
    this.beds.set(name, { src, gain: g });
  }
  bedGain(name: string, gain: number, ramp = 0.6) {
    const b = this.beds.get(name); if (!b) return;
    b.gain.gain.cancelScheduledValues(this.now); b.gain.gain.setValueAtTime(b.gain.gain.value, this.now);
    b.gain.gain.linearRampToValueAtTime(gain, this.now + ramp);
  }
  stopBed(name: string, fade = 1.2) {
    const b = this.beds.get(name); if (!b) return;
    this.beds.delete(name);
    b.gain.gain.cancelScheduledValues(this.now); b.gain.gain.setValueAtTime(b.gain.gain.value, this.now);
    b.gain.gain.linearRampToValueAtTime(0, this.now + fade);
    b.src.stop(this.now + fade + 0.05);
  }
  hasBed(name: string) { return this.beds.has(name); }
  stopAllBeds() { for (const k of [...this.beds.keys()]) this.stopBed(k, 0.8); }
}
