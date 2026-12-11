// The title's attract mode, like a pinball machine in a dark arcade: while the title card is up the table plays itself and
// runs the show's twist on a loop. A red sound lights, the ball "hits" it, the story comes true on the table (the cow walks
// on, the storm comes up, the car turns into a horse), the cast throws their arms up and the line they ad-lib is captioned.
// Seeded and timed from the title's first frame, so the first seconds after load (the gallery's cover and hover clip) show
// the twist. Silent: the title never makes a sound before the first input (the voice is only a caption here).
import ALIGN from '../data/align.json';
import GEN from '../data/generic.json';

type Toy = 'cow' | 'storm' | 'horse';
interface DemoGame { attractMode: boolean; props: { id: string; label: string; toy?: string }[]; flash: Map<string, number>; comeTrue(toy: Toy, label: string): void; attractReset(): void }
interface Beat { at: number; toy: Toy; key: string; who: 'BESS' | 'JIM'; head: string }
// three stories ~7.5 s apart, then the studio is tidied and the loop starts again (the cow comes on 2.3 s after the title)
const BEATS: Beat[] = [
  { at: 1.0, toy: 'cow', key: 'cowbell', who: 'BESS', head: 'THE COW IS IN THE SHOW' },
  { at: 8.6, toy: 'storm', key: 'thunder', who: 'JIM', head: 'THE STORM IS IN THE SHOW' },
  { at: 16.2, toy: 'horse', key: 'coconuts', who: 'BESS', head: 'THE CAR IS A HORSE NOW' },
];
const LOOP = 26.5, TIDY = 23.6, ARM = 1.3, SAY = 0.55;
const AL = ALIGN as unknown as Record<string, { t0: number; t1: number; w: number[][] }>;
const GL = GEN as unknown as Record<string, Record<string, string>>;

export interface DemoOut { board: unknown; cast: { who: string; text: string; age: number; len: number } | null; hi: string | null }
export class AttractDirector {
  private g: DemoGame | null = null; private t = 0; private done = new Set<string>(); private el: HTMLElement; private elKey = '';
  constructor() {
    const e = this.el = document.createElement('div'); e.id = 'attbn'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<i></i><b></b>'; document.body.append(e); (window as unknown as { __demo: unknown }).__demo = this;
  }
  /** per frame while the title is up (the wall clock, capped like the game's); null hides everything */
  tick(game: DemoGame | null, dt: number, onTitle: boolean, tableX: number, top: number): DemoOut | null {
    if (!onTitle || !game || !game.attractMode) { this.show('', 0, 0); if (!onTitle) this.g = null; return null; }
    if (game !== this.g) { this.g = game; this.t = 0; this.done.clear(); }
    this.t += Math.min(0.1, dt); if (this.t >= LOOP) { this.t -= LOOP; this.done.clear(); }
    const t = this.t; let hi: string | null = null, board: Record<string, unknown> | null = null, cast: DemoOut['cast'] = null, bn = '', sub = '';
    for (const b of BEATS) {
      const p = game.props.find(q => q.toy === b.toy); if (!p) continue;
      const u = t - b.at; if (u < 0 || u > 7) continue;
      if (u < ARM) hi = p.id;
      if (u >= ARM && !this.done.has(b.toy)) { this.done.add(b.toy); game.flash.set(p.id, 1); game.comeTrue(b.toy, p.label); }
      const k = 'G_' + b.key + '_' + b.who, al = AL[k], text = GL[b.key]?.[b.who] || ''; const len = al ? al.t1 - al.t0 + 0.2 : 2;
      const la = u - ARM - SAY;
      if (u >= ARM) board = { event: { kind: 'chaos', title: p.label + ' ON AIR', sub: b.head, age: u - ARM }, result: null,
        line: la >= 0 && text ? { who: b.who, text, kind: 'adlib', words: al ? al.w.map(w => w[0]) : [], ends: al ? al.w.map(w => w[1]) : [], said: 0, age: la, len, mute: true } : null };
      if (la >= 0 && la < len + 1.8 && text) cast = { who: b.who, text, age: la, len: len + 1.8 };
      if (u >= ARM && u < ARM + 3.6) { bn = b.head; sub = 'WRONG SOUND \u00b7 ' + p.label; }
    }
    if (t >= TIDY && !this.done.has('tidy')) { this.done.add('tidy'); game.attractReset(); }
    this.show(bn, tableX, top, sub);
    return { board, cast, hi };
  }
  private show(text: string, x: number, y: number, sub = '') {
    const key = text ? text + '|' + Math.round(x) + ',' + Math.round(y) : '';
    if (key === this.elKey) return; const fresh = !this.elKey || this.elKey.split('|')[0] !== text; this.elKey = key;
    const e = this.el; if (!text) { e.className = ''; return; }
    if (fresh) { (e.firstElementChild as HTMLElement).textContent = sub; (e.lastElementChild as HTMLElement).textContent = text; e.className = ''; void e.offsetWidth; }
    e.className = 'show'; e.style.left = x.toFixed(0) + 'px'; e.style.top = y.toFixed(0) + 'px';
  }
}
