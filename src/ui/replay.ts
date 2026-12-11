/** Round 11 on the band (look round 10, item 5): the director's twist as a hot strip over the line while it runs, with a
 *  draining bar and the targets it wants; the director's dare as a quiet row under the line with its progress, stamped MADE.
 *  Both sit in the band's middle column, which carries only dialogue now the call is on the apron (html.apcue). The goal
 *  line stops repeating them while they are drawn here. main.ts calls update() each frame. */
type Dare = { id: string; text: string; short: string; n: number; goal: number; made: boolean };
type Twist = { id: string; name: string; text: string; secs: number; frac: number; targets: string[]; got: string[] };
export interface ReplayLike { dare: Dare | null; twist: Twist | null }

const pretty = (id: string) => id.replace(/^t_/, '').replace(/_/g, ' ').toUpperCase();

export class ReplayBand {
  private tw: HTMLElement | null = null; private dr: HTMLElement | null = null;
  private twKey = ''; private drKey = ''; private barT = ''; private secT = ''; private on = '';
  update(r: ReplayLike | undefined, show: boolean) {
    const bg = document.getElementById('bg'); if (!bg) return;
    if (!this.tw) {
      this.tw = document.createElement('div'); this.tw.id = 'btwist'; this.tw.setAttribute('aria-hidden', 'true');
      this.tw.innerHTML = '<span class="k">TWIST</span><b></b><span class="g"></span><span class="s"></span><i><u></u></i>';
      this.dr = document.createElement('div'); this.dr.id = 'bdare'; this.dr.setAttribute('aria-hidden', 'true');
      this.dr.innerHTML = '<span class="k">DIRECTOR\u2019S DARE</span><b></b><span class="p"></span>';
      bg.append(this.tw, this.dr);
    }
    const tw = show && r?.twist ? r.twist : null, dr = show && r?.dare ? r.dare : null;
    const on = (tw ? 't' : '') + (dr ? 'd' : '');
    if (on !== this.on) { this.on = on; const c = document.documentElement.classList; c.toggle('rptw', !!tw); c.toggle('rpdr', !!dr); }
    if (tw) {
      const k = tw.id + '|' + tw.got.join(',');
      if (k !== this.twKey) {
        this.twKey = k; (this.tw.querySelector('b') as HTMLElement).textContent = tw.name;
        // the found targets get a tick; a twist with no targets prints what it pays
        (this.tw.querySelector('.g') as HTMLElement).innerHTML = tw.targets.length ? tw.targets.map(t => '<em' + (tw.got.includes(t) ? ' class="got"' : '') + '>' + pretty(t) + '</em>').join('') : '';
      }
      const s = Math.ceil(tw.secs) + 's'; if (s !== this.secT) { this.secT = s; (this.tw.querySelector('.s') as HTMLElement).textContent = s; }
      const b = 'scaleX(' + Math.max(0, Math.min(1, tw.frac)).toFixed(3) + ')'; if (b !== this.barT) { this.barT = b; (this.tw.querySelector('u') as HTMLElement).style.transform = b; }
    } else this.twKey = '';
    if (dr) {
      const k = dr.id + '|' + dr.n + '|' + (dr.made ? 1 : 0);
      if (k !== this.drKey) {
        this.drKey = k; (this.dr!.querySelector('b') as HTMLElement).textContent = dr.short; this.dr!.classList.toggle('made', dr.made);
        // small goals as pips, big ones (150 turns, 90 s) as a count
        (this.dr!.querySelector('.p') as HTMLElement).innerHTML = dr.made ? 'MADE' : dr.goal <= 5 ? Array.from({ length: dr.goal }, (_, i) => '<em' + (i < dr.n ? ' class="on"' : '') + '></em>').join('') : dr.n + ' / ' + dr.goal;
      }
    } else this.drKey = '';
    // the goal line stops repeating what the band now draws
    const m = document.querySelector('#stat .mode') as HTMLElement | null;
    if (m) { const t = m.textContent || ''; const dup = (!!tw && t.startsWith('TWIST:')) || (!!dr && t.startsWith('DARE:')); if (m.classList.contains('rpdup') !== dup) m.classList.toggle('rpdup', dup); }
  }
}
