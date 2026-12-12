// The title's attract mode, like a pinball machine in a dark arcade: while the title card is up the table plays itself and
// runs the show's twist on a loop. A red sound lights, the ball is cradled on a flipper and shot at it for real, the story
// comes true on the table (the cow walks on, the storm comes up, the car turns into a horse), the cast throws their arms up
// and the line they ad-lib is captioned. The shot is the table's own physics: each one is found and recorded in a private
// copy of the sim (the cradle, the flipper's re-fire delay from the aim tables) and played back on the live ball, so it is
// the same shot on every load. Silent: the title never makes a sound before the first input (the voice is only a caption).
import ALIGN from '../data/align.json';
import GEN from '../data/generic.json';
import AIM_DRY from '../data/aim.json';
import AIM_WET from '../data/aim-wet.json';
import { Sim, DT, type Ball, type SimParams } from '../sim/physics.ts';
import { buildTable } from '../sim/table.ts';

type Toy = 'cow' | 'storm' | 'horse';
interface DemoGame { attractMode: boolean; bot: boolean; storm: number; sim: Sim; props: { id: string; label: string; toy?: string }[]; flash: Map<string, number>; comeTrue(toy: Toy, label: string): void; attractReset(): void }
interface Beat { toy: Toy; key: string; who: 'BESS' | 'JIM'; head: string }
const BEATS: Beat[] = [
  { toy: 'cow', key: 'cowbell', who: 'BESS', head: 'THE COW IS IN THE SHOW' },
  { toy: 'storm', key: 'thunder', who: 'JIM', head: 'THE STORM IS IN THE SHOW' },
  { toy: 'horse', key: 'coconuts', who: 'BESS', head: 'THE CAR IS A HORSE NOW' },
];
// seconds: the first call lights at once; the next one 6.4 s after a story came true; the studio is tidied 5.4 s after the
// last, and the loop calls again 1.6 s later. A call waits at most 7 s for a ball it can cradle, then plays without the shot
const FIRST = 0.25, NEXT = 6.4, TIDY = 5.4, AGAIN = 1.6, WAIT = 7, HOLD = 0.5, SAY = 0.55;
const AL = ALIGN as unknown as Record<string, { t0: number; t1: number; w: number[][] }>;
const GL = GEN as unknown as Record<string, Record<string, string>>;
type AimTable = Record<string, number[][]>;
interface Cradle { x: number; y: number; vx: number; vy: number; spin: number; a: number }
interface Shot { side: number; d: number; tr: Float32Array; fa: Float32Array; n: number; post: number[] }
type Phase = 'off' | 'arm' | 'glide' | 'hold' | 'shot' | 'after' | 'tidy';

export interface DemoOut { board: unknown; cast: { who: string; text: string; age: number; len: number } | null; hi: string | null }
interface ViewBits { balls: { id: number; x: number; y: number; vx: number; vy: number }[]; flip: number[] }
export class AttractDirector {
  private g: DemoGame | null = null; t = 0; private el: HTMLElement; private elKey = '';
  phase: Phase = 'off'; beat = 0; private pt = 0; private hits: number[] = []; private planned = false;
  /** what each call did (read by tools/r7b.mjs): its target, when it lit, was shot and came true, and how */
  log: { k: string; arm: number; shot?: number; hit?: number; how?: string; d?: number }[] = [];
  private side = 0; private cr: Cradle | null = null; private crKey = ''; private shot: Shot | null = null; private tries: number[] = []; private tried = 0;
  private cache = new Map<string, Shot | null>(); private path: number[][] = []; private pathLen = 0; private glideT = 0; private ballId = -1;
  constructor() {
    const e = this.el = document.createElement('div'); e.id = 'attbn'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<i></i><b></b>'; document.body.append(e); if (import.meta.env.VITE_TEST || import.meta.env.DEV) (window as unknown as { __demo: unknown }).__demo = this;
  }
  /** per frame while the title is up (the wall clock, capped like the game's); null hides everything. vb: this frame's view
   *  (already built from the sim), patched with the played-back ball and flipper so the picture is the shot's own frame */
  tick(game: DemoGame | null, dt: number, onTitle: boolean, tableX: number, top: number, vb?: ViewBits): DemoOut | null {
    if (!onTitle || !game || !game.attractMode) { this.show('', 0, 0); if (!onTitle) this.g = null; return null; }
    if (game !== this.g) { this.g = game; this.t = 0; this.hits = []; this.log = []; this.beat = 0; this.planned = false; this.go('arm'); this.pt = -FIRST; this.cradleNow(game); }
    const h = Math.min(0.1, dt); this.t += h; this.pt += h;
    this.direct(game, vb);
    const t = this.t; let board: Record<string, unknown> | null = null, cast: DemoOut['cast'] = null, bn = '', sub = '';
    const B = BEATS[this.beat], P = game.props.find(q => q.toy === B.toy);
    const hi = P && (this.phase === 'arm' || this.phase === 'glide' || this.phase === 'hold' || this.phase === 'shot') && this.pt >= 0 ? P.id : null;
    for (let i = 0; i < BEATS.length; i++) {
      const b = BEATS[i], at = this.hits[i]; if (at == null) continue; const p = game.props.find(q => q.toy === b.toy); if (!p) continue;
      const u = t - at; if (u < 0 || u > 7) continue;
      const k = 'G_' + b.key + '_' + b.who, al = AL[k], text = GL[b.key]?.[b.who] || ''; const len = al ? al.t1 - al.t0 + 0.2 : 2;
      const la = u - SAY;
      board = { event: { kind: 'chaos', title: 'DEMO \u00b7 ' + p.label + ' ON AIR', sub: b.head, age: u }, result: null,   // round 18: the title's self-playing table says it is a demo (judge u9 read its cover line as a real show)
        line: la >= 0 && text ? { who: 'DEMO \u00b7 ' + b.who, text, kind: 'adlib', words: al ? al.w.map(w => w[0]) : [], ends: al ? al.w.map(w => w[1]) : [], said: 0, age: la, len, mute: true } : null };
      if (la >= 0 && la < len + 1.8 && text) cast = { who: b.who, text, age: la, len: len + 1.8 };
      if (u < 3.6) { bn = b.head; sub = 'DEMO \u00b7 WRONG SOUND \u00b7 ' + p.label; }
    }
    this.show(bn, tableX, top, sub);
    return { board, cast, hi };
  }
  private go(p: Phase) { this.phase = p; this.pt = 0; }
  private ball(game: DemoGame): Ball | null { return game.sim.balls.find(b => b.live) ?? null; }
  private target(game: DemoGame) { const p = game.props.find(q => q.toy === BEATS[this.beat].toy); return p ? p.id : ''; }
  /** the call's flipper (the aim table's side for its target, wet after the storm) and the shots worth trying, best first */
  private plan(game: DemoGame) {
    const A = (game.storm > 0 ? AIM_WET : AIM_DRY) as unknown as AimTable; const rows = A[this.target(game)] || [];
    const sides = [0, 1].map(s => rows.filter(r => r[0] === s)); this.side = sides[0].length >= sides[1].length ? 0 : 1;
    // the middle of each run of neighbouring delays first (the widest windows), then the rest
    const ds = sides[this.side].map(r => r[1]); const runs: number[][] = [];
    for (const d of ds) { const r = runs[runs.length - 1]; if (r && d - r[r.length - 1] <= 5) r.push(d); else runs.push([d]); }
    runs.sort((a, b) => b.length - a.length); this.tries = runs.flatMap(r => { const m = Math.floor(r.length / 2); return [r[m], ...r.filter((_, i) => i !== m)]; }).slice(0, 10);
    this.tried = 0; this.shot = null; this.job = null;
  }
  /** the title's first frame: the served ball is already cradled on the first call's flipper */
  private cradleNow(game: DemoGame) {
    const b = this.ball(game); if (!b) return; this.plan(game); const c = this.cradle(game); if (!c) return;
    this.planned = true; this.log.push({ k: BEATS[0].key, arm: 0 }); b.inLane = false; this.place(b, c.x, c.y, 0, 0); this.ballId = b.id; game.bot = false; this.flips(game, this.side, c.a); this.go('hold'); this.pt = -FIRST;
  }
  /** the settled cradle on this flipper, from a private copy of the sim (the live table's present rubber and roll) */
  private cradle(game: DemoGame): Cradle | null {
    const key = this.side + JSON.stringify(game.sim.p); if (this.cr && this.crKey === key) return this.cr;
    const s = new Sim(7, buildTable(), { ...(game.sim.p as SimParams) }); const f = s.flippers[this.side];
    s.setFlipper(this.side, true); for (let i = 0; i < 100; i++) s.step();
    const b = s.addBall(f.px + Math.cos(f.a) * f.len * 0.6, f.py + Math.sin(f.a) * f.len * 0.6 + 0.03);
    for (let i = 0; i < 1000 && b.live; i++) s.step(); if (!b.live) return null;
    this.crKey = key; return (this.cr = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, spin: b.spin, a: f.a });
  }
  /** one try: drop the flipper, re-fire it after d ms, and keep the shot if the first thing it scores on is the target.
   *  Worked in slices of 240 steps a frame (work()), so the title never drops a frame for it; the same call on the same
   *  table is the same shot, worked out once per load */
  private *trialGen(game: DemoGame, d: number, ck: string): Generator<undefined, Shot | null> {
    const c = this.cr!, side = this.side, tid = this.target(game);
    const s = new Sim(7, buildTable(), { ...(game.sim.p as SimParams) }); const f = s.flippers[side];
    f.pressed = true; f.a = c.a; f.w = 0; const b = s.addBall(c.x, c.y, c.vx, c.vy); b.spin = c.spin; s.drainEvents();
    const tr: number[] = [], fa: number[] = []; let out: Shot | null = null;
    run: for (let k = 0; k < 1400; k++) {
      if (k % 240 === 239) yield;
      const t = k * DT; s.setFlipper(side, t >= d / 1000 && t < d / 1000 + 0.4); s.step(); tr.push(b.x, b.y, b.vx, b.vy); fa.push(f.a);
      for (const e of s.drainEvents()) {
        if (e.type === 'drain') break run;
        if (e.type === 'hit' && (e.kind === 'target' || e.kind === 'bumper' || e.kind === 'sling')) {
          if (e.id !== tid) break run;
          for (let j = 0; j < 4; j++) s.step();
          out = { side, d, tr: Float32Array.from(tr), fa: Float32Array.from(fa), n: fa.length, post: [b.x, b.y, b.vx, b.vy, b.spin] }; break run;
        }
      }
      if (!b.live) break;
    }
    this.cache.set(ck, out); return out;
  }
  private job: Generator<undefined, Shot | null> | null = null;
  /** this frame's slice of the search for the call's shot */
  private work(game: DemoGame) {
    if (this.shot) return;
    if (!this.job) {
      if (this.tried >= this.tries.length) return; const d = this.tries[this.tried++], ck = this.target(game) + '|' + this.crKey + '|' + d;
      if (this.cache.has(ck)) { this.shot = this.cache.get(ck)!; return; } this.job = this.trialGen(game, d, ck);
    }
    const r = this.job.next(); if (r.done) { this.job = null; this.shot = r.value ?? null; }
  }
  private place(b: Ball, x: number, y: number, vx: number, vy: number) { b.x = b.px = x; b.y = b.py = y; b.vx = vx; b.vy = vy; }
  private flips(game: DemoGame, up: number, a?: number) { game.sim.flippers.forEach((f, i) => { f.pressed = i === up; if (i === up && a != null) { f.a = a; f.w = 0; } }); }
  private direct(game: DemoGame, vb?: ViewBits) {
    const ph = this.phase, B = BEATS[this.beat];
    const patch = (b: Ball | null) => { if (!vb) return; if (b) { const q = vb.balls.find(o => o.id === b.id); if (q) { q.x = b.x; q.y = b.y; q.vx = b.vx; q.vy = b.vy; } } game.sim.flippers.forEach((f, i) => { vb.flip[i] = f.a; }); };
    if (ph === 'arm') {
      if (this.pt < 0) return; if (!this.planned) { this.planned = true; this.plan(game); this.log.push({ k: B.key, arm: +this.t.toFixed(2) }); }
      // the private copy works while the ball comes down: one try a frame
      if (!this.cradle(game)) return this.fallback(game, 'no-cradle');
      this.work(game);
      const b = this.ball(game);
      if (b && !b.inLane && b.y < 0.36 && b.y > 0.12 && Math.abs(b.x) < 0.2 && b.vy < 0.2) {
        // the glide into the cradle: across the tips first when the ball is on the other flipper's side
        const c = this.cr!, sx = this.side === 0 ? -1 : 1; const pts = [[b.x, b.y]]; if (b.x * sx < -0.03) pts.push([0, 0.17]); pts.push([c.x, c.y]);
        let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        this.path = pts; this.pathLen = L; this.glideT = Math.max(0.22, Math.min(0.6, L / 0.75)); this.ballId = b.id;
        game.bot = false; this.flips(game, this.side); this.go('glide'); return;
      }
      if (this.pt > WAIT) return this.fallback(game, 'no-ball');
      return;
    }
    if (ph === 'glide' || ph === 'hold') {
      this.work(game);
      const b = game.sim.balls.find(q => q.id === this.ballId && q.live); if (!b) { this.go('arm'); game.bot = true; return; }
      const c = this.cr!;
      if (ph === 'glide') {
        const u = Math.min(1, this.pt / this.glideT), e = 1 - (1 - u) * (1 - u); let s = e * this.pathLen, i = 1;
        for (; i < this.path.length; i++) { const l = Math.hypot(this.path[i][0] - this.path[i - 1][0], this.path[i][1] - this.path[i - 1][1]); if (s <= l || i === this.path.length - 1) { const k = l > 0 ? Math.min(1, s / l) : 1; const p0 = this.path[i - 1], p1 = this.path[i]; const sp = 2 * (1 - u) * this.pathLen / this.glideT;
          this.place(b, p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k, l > 0 ? (p1[0] - p0[0]) / l * sp : 0, l > 0 ? (p1[1] - p0[1]) / l * sp : 0); break; } s -= l; }
        this.flips(game, this.side); patch(b); if (u >= 1) this.go('hold'); return;
      }
      this.place(b, c.x, c.y, 0, 0); this.flips(game, this.side, c.a); patch(b);
      if (this.pt >= HOLD) {
        if (this.shot) { this.log[this.log.length - 1].shot = +this.t.toFixed(2); this.log[this.log.length - 1].d = this.shot.d; this.go('shot'); }
        else if (this.tried >= this.tries.length && !this.job) this.fallback(game, 'no-shot');
      }
      return;
    }
    if (ph === 'shot') {
      const S = this.shot!; const b = game.sim.balls.find(q => q.id === this.ballId && q.live); if (!b) return this.fallback(game, 'lost');
      const k = Math.floor(this.pt / DT), f = game.sim.flippers[S.side];
      if (k >= S.n) { const p = S.post; this.place(b, p[0], p[1], p[2], p[3]); b.spin = p[4]; f.pressed = false; patch(b); this.hit(game, 'shot'); return; }
      this.place(b, S.tr[k * 4], S.tr[k * 4 + 1], S.tr[k * 4 + 2], S.tr[k * 4 + 3]); f.a = S.fa[k]; f.w = 0; f.pressed = k * DT >= S.d / 1000 && k * DT < S.d / 1000 + 0.4;
      game.sim.flippers.forEach((o, i) => { if (i !== S.side) o.pressed = false; }); patch(b); return;
    }
    if (ph === 'after' && this.pt >= (this.beat === BEATS.length - 1 ? TIDY : NEXT)) {
      if (this.beat === BEATS.length - 1) { game.attractReset(); this.go('tidy'); return; }
      this.beat++; this.planned = false; this.go('arm'); return;
    }
    if (ph === 'tidy' && this.pt >= AGAIN) { this.beat = 0; this.hits = []; this.planned = false; this.go('arm'); }
  }
  /** the story comes true: the target flashes as the ball strikes it, the toy arrives, play goes back to the house bot */
  private hit(game: DemoGame, how: string) {
    const B = BEATS[this.beat], P = game.props.find(q => q.toy === B.toy);
    if (P) { game.flash.set(P.id, 1); game.comeTrue(B.toy, P.label); }
    this.hits[this.beat] = this.t; const L = this.log[this.log.length - 1]; if (L) { L.hit = +this.t.toFixed(2); L.how = how; }
    game.bot = true; game.sim.flippers.forEach(f => { f.pressed = false; }); this.go('after');
  }
  private fallback(game: DemoGame, why: string) { if (!this.log.length || this.log[this.log.length - 1].hit != null) this.log.push({ k: BEATS[this.beat].key, arm: +this.t.toFixed(2) }); this.hit(game, why); }
  private show(text: string, x: number, y: number, sub = '') {
    const key = text ? text + '|' + Math.round(x) + ',' + Math.round(y) : '';
    if (key === this.elKey) return; const fresh = !this.elKey || this.elKey.split('|')[0] !== text; this.elKey = key;
    const e = this.el; if (!text) { e.className = ''; return; }
    if (fresh) { (e.firstElementChild as HTMLElement).textContent = sub; (e.lastElementChild as HTMLElement).textContent = text; e.className = ''; void e.offsetWidth; }
    e.className = 'show'; e.style.left = x.toFixed(0) + 'px'; e.style.top = y.toFixed(0) + 'px';
  }
}
