/** The called cue where the eyes are: a plate over the cream apron card just below the flippers, with the prop's icon, its
 *  name in big type and the clock (bar and seconds). It mirrors the band's cue card (ui.ts keeps #cue current), so the
 *  band can carry the dialogue alone. main.ts places it each frame; the launch prompt takes the same plate while a ball
 *  waits in the plunger lane. */
export interface ApronRect { x: number; y: number; w: number; h: number }

export class ApronCue {
  readonly el: HTMLElement;
  private icon: HTMLCanvasElement; private prop: HTMLElement; private secs: HTMLElement; private bar: HTMLElement;
  private dare: HTMLElement; private dareT = ''; private wide = false;
  private key = ''; private stKey = ''; private iconKey = ''; private barT = ''; private secT = ''; private propT = '';
  private src: { cue: HTMLElement; prop: HTMLElement; secs: HTMLElement; bar: HTMLElement; icon: HTMLCanvasElement } | null = null;
  constructor() {
    const el = this.el = document.createElement('div'); el.id = 'apcue'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<canvas width="112" height="112"></canvas><b></b><p class="dr"></p><span></span><i><u></u></i>';
    this.icon = el.querySelector('canvas')!; this.prop = el.querySelector('b')!; this.secs = el.querySelector('span')!; this.bar = el.querySelector('u')!; this.dare = el.querySelector('.dr')!;
    document.body.appendChild(el);
  }
  /** r: the apron on screen (null when it is off screen or the band is not up); returns whether the plate is showing */
  update(r: ApronRect | null, blocked: boolean): boolean {
    const s = this.src ||= (() => { const q = (id: string) => document.getElementById(id); const cue = q('cue'), prop = q('cueProp'), secs = q('cueSecs'), bar = q('cueBar'), icon = q('cueIcon') as HTMLCanvasElement | null; return cue && prop && secs && bar && icon ? { cue, prop, secs, bar, icon } : null; })();
    const cls = s ? s.cue.className : '';
    const st = !s || !r || blocked ? '' : / ok\b/.test(' ' + cls) ? 'ok' : / live\b/.test(' ' + cls) ? 'live' + (/ low\b/.test(cls) ? ' low' : '') + (/ hurry\b/.test(cls) ? ' hurry' : '') + (/ reh\b/.test(cls) ? ' reh' : '') : '';
    if (!st || !s || !r) { if (this.stKey) { this.stKey = ''; this.key = ''; this.el.style.display = 'none'; document.documentElement.classList.remove('apc'); } return false; }
    const p = s.prop.textContent || '';
    const k = [r.x, r.y, r.w, r.h].map(Math.round).join(',') + '|' + p.length;
    if (k !== this.key) {
      this.key = k;
      // one line: icon, word, seconds; the word's type fits both the plate's height and its width
      const fs = Math.max(13, Math.min(r.h * 0.56, 44, (r.w - r.h * 1.05 - r.h * 1.3) / (Math.max(6, p.length) * 0.78)));
      Object.assign(this.el.style, { display: 'flex', left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', fontSize: fs.toFixed(1) + 'px' });
      this.icon.style.width = this.icon.style.height = Math.round(r.h * 0.82) + 'px';
      this.secs.style.fontSize = Math.max(12, Math.min(r.h * 0.4, 30)).toFixed(1) + 'px';
      this.wide = r.w >= 330 + p.length * fs * 0.78; this.dare.style.fontSize = Math.max(10, Math.min(r.h * 0.26, 17)).toFixed(1) + 'px';
    }
    if (st !== this.stKey) { if (!this.stKey) document.documentElement.classList.add('apc'); this.stKey = st; this.el.className = st; }
    // round 16 (u10: "cue card with timer, dare line" were two of six text channels): the director's dare rides on the plate as
    // its pips (the band's dare row steps aside while the plate is up, html.apc); a narrow plate keeps the call alone
    const dp = this.wide && document.documentElement.classList.contains('rpdr') ? document.querySelector('#bdare .p') : null;
    const dt = dp ? 'DARE ' + dp.innerHTML : ''; if (dt !== this.dareT) { this.dareT = dt; this.dare.innerHTML = dt; this.dare.style.display = dt ? '' : 'none'; }
    if (p !== this.propT) { this.propT = p; this.prop.textContent = p; }
    const sec = st === 'ok' ? 'ON AIR' : (s.secs.textContent || ''); if (sec !== this.secT) { this.secT = sec; this.secs.textContent = sec; }
    const bt = st === 'ok' ? 'scaleX(1)' : s.bar.style.transform; if (bt !== this.barT) { this.barT = bt; this.bar.style.transform = bt; }
    const ik = st.split(' ')[0] + p; if (ik !== this.iconKey) { this.iconKey = ik; const g = this.icon.getContext('2d'); if (g) { g.clearRect(0, 0, 112, 112); g.drawImage(s.icon, 0, 0, 112, 112); } }
    return true;
  }
}

/** The line on the air where the eyes are (u8 judge: the story ran on the top band while the ball was at the flippers): one
 *  row just above the apron card, in the dead space under the flipper tips and the centre post where only a draining ball
 *  passes, wider than the apron (its ends run over the outlane walls). It mirrors the band's line (ui.ts keeps #who/#text
 *  current, word by word): who says it, then the words, paged so a page is one row; the page with the next word to be said
 *  shows. The director's calls are teal like the band's. It holds a finished line for 2.5 s, then goes. */
export class ApronLine {
  readonly el: HTMLElement; private who: HTMLElement; private txt: HTMLElement;
  private key = ''; private pageKey = ''; private emW = 0; private rw = 0; private pos = ''; private shown = false; private endT = 0;
  private src: { line: HTMLElement; who: HTMLElement; text: HTMLElement } | null = null;
  constructor() {
    const el = this.el = document.createElement('div'); el.id = 'apline'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<em></em><span></span>'; this.who = el.querySelector('em')!; this.txt = el.querySelector('span')!;
    document.body.appendChild(el);
  }
  private hide() { if (this.shown) { this.shown = false; this.el.style.display = 'none'; this.key = ''; this.pageKey = ''; document.documentElement.classList.remove('apl'); } }
  update(r: ApronRect | null, now: number) {
    const s = this.src ||= (() => { const q = (id: string) => document.getElementById(id); const line = q('line'), who = q('who'), text = q('text'); return line && who && text ? { line, who, text } : null; })();
    if (!r || !s) { this.hide(); return; }
    const on = s.line.classList.contains('on');
    if (on) this.endT = 0; else if (!this.endT) this.endT = now;
    const words = s.text.querySelectorAll('.sent > span');
    if (!words.length || (!on && now - this.endT > 2500)) { this.hide(); return; }
    const who = (s.who.textContent || '').replace(/\s+\u00b7 AD-LIB$/, '').trim();
    const kind = / director\b/.test(s.line.className) ? 'director' : / adlib\b/.test(s.line.className) ? 'adlib' : '';
    const fs = r.h / 1.42;
    // (round 16 stall hunt: the row followed the camera with a new box, and new pages, several times a second, each a fresh raster
    // on software GL: it moves by transform, and keeps its width while within 6 px of the apron's)
    const rw = this.rw && Math.abs(r.w - this.rw) < 6 ? this.rw : (this.rw = Math.round(r.w));
    const pos = 'translate(' + Math.round(r.x + (r.w - rw) / 2) + 'px,' + Math.round(r.y) + 'px)'; if (pos !== this.pos) { this.pos = pos; this.el.style.transform = pos; }
    const k = [rw, Math.round(r.h)].join(',') + '|' + who + '|' + kind;
    if (k !== this.key) {
      this.key = k; this.pageKey = '';
      Object.assign(this.el.style, { display: 'flex', width: rw + 'px', height: r.h + 'px', fontSize: fs.toFixed(1) + 'px' });
      this.el.className = kind; this.who.textContent = who; if (!this.shown) document.documentElement.classList.add('apl'); this.shown = true;
      this.emW = this.who.getBoundingClientRect().width;
    }
    // pages of whole words, each one row: Courier Prime's advance is 0.6 em; the name takes its own width first
    // (and never more than the name's measured width leaves, less one letter for rounding: r144 caught a 1366 page one letter too long)
    const nameW = Math.max((who.length * 0.66 + 0.55) * fs * 0.78, this.emW + fs * 0.55);
    const cap = Math.max(12, Math.floor((rw - fs * 1.1 - nameW) / (fs * 0.6)) - 1);
    let first = -1; const ws: string[] = []; const said: boolean[] = [];
    words.forEach((w, i) => { ws.push(w.textContent || ''); const sd = w.classList.contains('said'); said.push(sd); if (!sd && first < 0) first = i; });
    if (first < 0) first = ws.length - 1;
    // (a new sentence starts a new page: the row never shows the end of one and the start of the next; with more than one page,
    // three letters are kept for the ellipses)
    const paginate = (c: number) => { const pg = [0]; let n = 0; for (let i = 0; i < ws.length; i++) { const L = ws[i].length + (n ? 1 : 0); if (n && (n + L > c || /[.!?]["'\u201d\u2019)]*$/.test(ws[i - 1]))) { pg.push(i); n = ws[i].length; } else n += L; } return pg; };
    let pages = paginate(cap); if (pages.length > 1) pages = paginate(cap - 3);
    let p0 = 0;
    for (const p of pages) if (p <= first) p0 = p;
    const p1 = pages.find(p => p > p0) ?? ws.length;
    let saidN = 0; for (let i = p0; i < p1; i++) if (said[i]) saidN++;
    const pk = ws.length + '|' + p0 + '|' + saidN + '|' + ws[p0];
    if (pk !== this.pageKey) {
      this.pageKey = pk; let h = '';
      for (let i = p0; i < p1; i++) h += (i > p0 ? ' ' : '') + '<i' + (said[i] ? ' class="s"' : '') + '>' + ws[i].replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</i>';
      const end = (w: string) => /[.!?]["'\u201d\u2019)]*$/.test(w);
      this.txt.innerHTML = (p0 > 0 && !end(ws[p0 - 1]) ? '\u2026' : '') + h + (p1 < ws.length && !end(ws[p1 - 1]) ? ' \u2026' : '');
    }
    this.el.style.opacity = on ? '' : '0.7';
  }
}
