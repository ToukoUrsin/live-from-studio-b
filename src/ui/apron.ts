/** The called cue where the eyes are: a plate over the cream apron card just below the flippers, with the prop's icon, its
 *  name in big type and the clock (bar and seconds). It mirrors the band's cue card (ui.ts keeps #cue current), so the
 *  band can carry the dialogue alone. main.ts places it each frame; the launch prompt takes the same plate while a ball
 *  waits in the plunger lane. */
export interface ApronRect { x: number; y: number; w: number; h: number }

export class ApronCue {
  readonly el: HTMLElement;
  private icon: HTMLCanvasElement; private prop: HTMLElement; private secs: HTMLElement; private bar: HTMLElement;
  private key = ''; private stKey = ''; private iconKey = ''; private barT = ''; private secT = ''; private propT = '';
  private src: { cue: HTMLElement; prop: HTMLElement; secs: HTMLElement; bar: HTMLElement; icon: HTMLCanvasElement } | null = null;
  constructor() {
    const el = this.el = document.createElement('div'); el.id = 'apcue'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<canvas width="112" height="112"></canvas><b></b><span></span><i><u></u></i>';
    this.icon = el.querySelector('canvas')!; this.prop = el.querySelector('b')!; this.secs = el.querySelector('span')!; this.bar = el.querySelector('u')!;
    document.body.appendChild(el);
  }
  /** r: the apron on screen (null when it is off screen or the band is not up); returns whether the plate is showing */
  update(r: ApronRect | null, blocked: boolean): boolean {
    const s = this.src ||= (() => { const q = (id: string) => document.getElementById(id); const cue = q('cue'), prop = q('cueProp'), secs = q('cueSecs'), bar = q('cueBar'), icon = q('cueIcon') as HTMLCanvasElement | null; return cue && prop && secs && bar && icon ? { cue, prop, secs, bar, icon } : null; })();
    const cls = s ? s.cue.className : '';
    const st = !s || !r || blocked ? '' : / ok\b/.test(' ' + cls) ? 'ok' : / live\b/.test(' ' + cls) ? 'live' + (/ low\b/.test(cls) ? ' low' : '') + (/ hurry\b/.test(cls) ? ' hurry' : '') + (/ reh\b/.test(cls) ? ' reh' : '') : '';
    if (!st || !s || !r) { if (this.stKey) { this.stKey = ''; this.key = ''; this.el.style.display = 'none'; } return false; }
    const p = s.prop.textContent || '';
    const k = [r.x, r.y, r.w, r.h].map(Math.round).join(',') + '|' + p.length;
    if (k !== this.key) {
      this.key = k;
      // one line: icon, word, seconds; the word's type fits both the plate's height and its width
      const fs = Math.max(13, Math.min(r.h * 0.56, 44, (r.w - r.h * 1.05 - r.h * 1.3) / (Math.max(6, p.length) * 0.78)));
      Object.assign(this.el.style, { display: 'flex', left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', fontSize: fs.toFixed(1) + 'px' });
      this.icon.style.width = this.icon.style.height = Math.round(r.h * 0.82) + 'px';
      this.secs.style.fontSize = Math.max(12, Math.min(r.h * 0.4, 30)).toFixed(1) + 'px';
    }
    if (st !== this.stKey) { this.stKey = st; this.el.className = st; }
    if (p !== this.propT) { this.propT = p; this.prop.textContent = p; }
    const sec = st === 'ok' ? 'ON AIR' : (s.secs.textContent || ''); if (sec !== this.secT) { this.secT = sec; this.secs.textContent = sec; }
    const bt = st === 'ok' ? 'scaleX(1)' : s.bar.style.transform; if (bt !== this.barT) { this.barT = bt; this.bar.style.transform = bt; }
    const ik = st.split(' ')[0] + p; if (ik !== this.iconKey) { this.iconKey = ik; const g = this.icon.getContext('2d'); if (g) { g.clearRect(0, 0, 112, 112); g.drawImage(s.icon, 0, 0, 112, 112); } }
    return true;
  }
}
