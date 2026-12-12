// The backglass and the screens around the table: title, pause, the morning paper, credits.
import type { UIHooks, CueView, Result } from '../game/game.ts';
import { ENDINGS, loadEndings, SKILL_BANDS } from '../game/game.ts';
import ALIGN from '../data/align.json';
// written by tools/make-numbers.mjs before it builds the site (the same numbers as numbers.json "voice")
import NUM from '../data/proof.json';
const pl = (n: number, w: string) => (n === 1 ? w : w + 's');
import { drawIcon, paintBackglass, paintGlassFrame } from '../render/art.ts';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
// the strip keeps one previous line: a long one is cut to its last sentences (about two lines)
const ENDS = (w: string) => /[.!?\u2014]["'\u201d\u2019)]*$/.test(w) && !/^(Mrs?|Ms|Dr|St|Mt|Jr|Sr)\.$/.test(w);
const tailSent = (s: string) => { const ws = s.trim().split(/\s+/); const p: string[] = []; let cur: string[] = []; for (const w of ws) { cur.push(w); if (ENDS(w)) { p.push(cur.join(' ')); cur = []; } } if (cur.length) p.push(cur.join(' ')); let out = ''; for (let i = p.length - 1; i >= 0; i--) { const nx = out ? p[i] + ' ' + out : p[i]; if (out && nx.length > 96) break; out = nx; } return out.length < s.trim().length ? '\u2026 ' + out : out; };
const WHO: Record<string, string> = { DIRECTOR: 'THE DIRECTOR', ANNOUNCER: 'ANNOUNCER' };
export const ENDING_ORDER = ['', 'cow', 'horse', 'storm', 'cow-horse', 'cow-storm', 'horse-storm', 'cow-horse-storm', 'rough'];
/** the ending ladder: the first ending not found yet and what it takes (the same rules as game.ts endingTier), so a second show has a goal */
const TOYL: Record<string, string> = { cow: 'COWBELL', horse: 'HOOVES', storm: 'THUNDER' };
export function nextEnding(found: string[]): { n: number; text: string } | null {
  const i = ENDING_ORDER.findIndex(k => !found.includes(k)); if (i < 0) return null;
  const k = ENDING_ORDER[i]; const t = k ? k.split('-') : [];
  const text = k === 'rough' ? 'a show that goes badly wrong'
    : !t.length ? 'play it clean: 7 cues in 10 on the mark, no stand-by ball, no red shot'
    : t.length === 1 ? 'put the red ' + TOYL[t[0]] + ' on the air (one aimed shot: catch the ball, then flip it straight at the red), then play the rest clean'
    : 'put the red ' + t.map(x => TOYL[x]).join(t.length === 2 ? ' and ' : ', ').replace(/, ([A-Z]+)$/, ' and $1') + ' on the air (an aimed shot each) and answer six cues';
  return { n: i + 1, text };
}

export const KEYS_HTML = '<span class="kr"><kbd>Z</kbd><kbd>/</kbd> or <kbd class="w">Shift</kbd> or <kbd>&larr;</kbd><kbd>&rarr;</kbd> or <kbd class="w">mouse</kbd> <i>flippers</i></span> <span class="kr"><kbd class="sp">Space</kbd> <i>hold, release: plunger</i></span> <span class="kr"><kbd>X</kbd><kbd>C</kbd> <i>nudge</i> <kbd>P</kbd> <i>pause</i> <kbd>N</kbd> <i>mute</i></span>';

const COARSE = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
/** the launch prompt, the rehearsal skip plate and the strip's type size (placed each frame by main.ts placeLaunch) */
const HUD_CSS = `
/* a long line grows up the strip over the sunset art: a soft dark backing keeps the speaker and the words readable on it */
#line > .hist, #line > .who, #line > .text { background: rgba(14,9,5,.74); box-shadow: 0 0 14px 10px rgba(14,9,5,.74); }

#launch { position: fixed; left: 0; top: 0; z-index: 4; display: none; pointer-events: none; transform: translate(-50%, -50%); text-align: center; box-sizing: border-box; padding: .28em .45em .38em; background: rgba(16,10,5,.86); border: 2px solid #c9a24a; border-radius: 10px; box-shadow: 0 0 26px rgba(255,190,80,.35), 0 6px 18px rgba(0,0,0,.5); }
#launch b { display: block; font-family: 'Limelight', serif; font-weight: 400; color: #fff3d0; letter-spacing: .05em; line-height: 1.05; text-shadow: 0 0 18px rgba(255,190,80,.8); animation: cuepulse 1s infinite; white-space: nowrap; }
#launch i { display: block; font-style: normal; font-family: 'Courier Prime', monospace; font-weight: 700; color: #f1dcae; font-size: .46em; letter-spacing: .1em; margin-top: .3em; }
#launch .lm { display: block; position: relative; height: .82em; margin: .45em .3em 0; background: rgba(255,255,255,.1); border-radius: 3px; }
#launch .lm u { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: linear-gradient(90deg, rgba(95,211,196,.75), rgba(255,212,94,.85)); transform-origin: 0 50%; transform: scaleX(0); border-radius: 3px; }
/* the skill shot: three strength bands on the meter, the lit one gold (round 10) */
#launch .lm em { position: absolute; top: -2px; bottom: -2px; box-sizing: border-box; border: 2px solid rgba(241,220,174,.28); border-radius: 3px; font-style: normal; font-family: 'Limelight', serif; font-size: max(13px, .66em); line-height: 1; display: flex; align-items: center; justify-content: center; color: rgba(241,220,174,.38); }
#launch .lm em.on { border-color: #ffd45e; color: #fff3d0; background: rgba(255,212,94,.22); box-shadow: 0 0 12px rgba(255,212,94,.7); text-shadow: 0 0 8px #ffb030; animation: cuepulse .7s infinite; }
#launch .lm em.on.in { background: rgba(255,212,94,.6); color: #1a1006; text-shadow: none; }
#tNext, .paper .next { font-family: 'Courier Prime', monospace; font-weight: 700; letter-spacing: .04em; }
#tNext { margin-top: 10px; font-size: 14px; color: #f1dcae; } #tNext b { color: #ffd45e; font-family: 'Limelight', serif; font-weight: 400; letter-spacing: .08em; margin-right: .5em; }
.paper .next { margin-top: 6px; font-size: .82em; } .paper .next b { letter-spacing: .08em; }
#launch s { display: none; text-decoration: none; font-family: 'Courier Prime', monospace; font-weight: 700; color: #7fe6d6; font-size: .42em; letter-spacing: .08em; margin-top: .45em; }
#launch.reh s { display: block; }
#rehskip { position: fixed; z-index: 4; display: none; pointer-events: none; box-sizing: border-box; padding: .6em .6em .7em; background: rgba(16,10,5,.9); border: 2px solid #c9a24a; border-radius: 8px; color: #f1dcae; font-family: 'Courier Prime', monospace; font-weight: 700; text-align: center; line-height: 1.25; }
#rehskip b { display: block; font-family: 'Limelight', serif; font-weight: 400; color: #ffd45e; letter-spacing: .1em; font-size: 1.2em; margin-bottom: .35em; }
#rehskip span { display: block; } #rehskip .k { margin-top: .5em; color: #fff3d0; font-size: 1.1em; }
#rehskip kbd { display: inline-block; min-width: 1.4em; padding: 0 .3em; border: 2px solid #ffd45e; border-radius: 4px; color: #ffd45e; font-family: inherit; }
#callout i { font-size: .5em; letter-spacing: .12em; }
.stat { font-size: calc(17px * var(--ts)); } .stat .mode { font-size: 1.12em; } .stat .plg { font-size: 1.3em; }
@media (prefers-reduced-motion: reduce) { #launch b, #launch .lm em.on { animation: none; } }
`;
export function buildDom(root: HTMLElement) {
  root.innerHTML = `
<div id="room" aria-hidden="true"><canvas id="studio"></canvas><div id="roomfx"></div><div id="lamp"><span>ON AIR</span></div></div>
<canvas id="table" aria-label="Pinball table"></canvas>
<div id="castL" aria-hidden="true"></div>
<div id="flashfx" aria-hidden="true"><i class="g"></i><i class="c"></i></div>
<div id="castcap" aria-hidden="true"><div class="who"></div><div class="said"></div></div>
<div id="callout" class="hidden" aria-hidden="true"><canvas id="coIcon" width="96" height="96"></canvas><span class="co-t"><b id="coText"></b><i id="coSub"></i></span></div>
<div id="banner" aria-live="polite"></div>
<div id="launch" aria-hidden="true"><b>${COARSE ? 'HOLD BOTTOM RIGHT' : 'HOLD SPACE'}</b><i>LET GO ON THE GOLD LETTER: SKILL SHOT</i><span class="lm"><u></u>${['A', 'I', 'R'].map(k => '<em data-k="' + k + '" style="left:' + (SKILL_BANDS[k][0] * 100).toFixed(0) + '%;width:' + ((SKILL_BANDS[k][1] - SKILL_BANDS[k][0]) * 100).toFixed(0) + '%">' + k + '</em>').join('')}</span><s>S SKIPS THE REHEARSAL</s></div>
<div id="rehskip" aria-hidden="true"><b>REHEARSAL</b><span>One practice shot, no score.</span><span class="k">Press <kbd>S</kbd> to skip straight to the show</span></div>
<style>${HUD_CSS}</style>
<aside id="bg">
  <canvas id="bgArt" aria-hidden="true"></canvas>
  <header class="marq"><div class="logo">BUMPER <span>'36</span></div><div class="onair" id="onair">ON AIR</div></header>
  <div class="scene" id="scene">Uncle Sam's Forest Rangers &middot; The Lost Mine</div>
  <div class="score"><div class="lbl">LISTENERS</div><div class="num" id="num">&mdash;</div><div class="delta" id="delta"></div></div>
  <section class="cue idle" id="cue">
    <div class="cue-h"><span>SOUND CUE</span><span id="cueSecs"></span></div>
    <div class="cue-prop"><canvas id="cueIcon" width="112" height="112"></canvas><span id="cueProp">STAND BY</span><span id="cueSub"></span></div>
    <div class="cue-label" id="cueLabel">Wait for the director's call</div>
    <div class="cue-bar"><i id="cueBar"></i></div>
    <div class="cue-hint" id="cueHint"></div>
  </section>
  <section class="line" id="line"><div class="hist" id="hist"></div><div class="who" id="who">&nbsp;</div><div class="text" id="text">&nbsp;</div></section>
  <section class="event" id="event"><div class="ev-t" id="evT"></div><div class="ev-s" id="evS"></div></section>
  <footer class="stat" id="stat"></footer>
  <div class="keys">${KEYS_HTML}</div>
</aside>
<div id="title" class="ov">
  <div class="tcard">
    <div class="t-pre">NBC &middot; FRIDAY &middot; 1936 &middot; LIVE</div>
    <h1>BUMPER <span>'36</span></h1>
    <div class="t-sub">A pinball table that is a live radio western</div>
    <p class="t-pitch">Shoot the lit sound and it goes out on the air. Shoot a red one and it comes true on the table, and the cast has to play along.</p>
    <div class="t-ep">Tonight: <b>Uncle Sam's Forest Rangers &mdash; The Lost Mine</b></div>
    <button id="go" class="go"><span class="kb">PRESS SPACE TO GO ON AIR</span><span class="tp">TAP TO GO ON AIR</span></button>
    <div class="t-touch">Tap the left or right half of the table to flip &middot; hold the bottom-right corner to launch</div>
    <div class="t-keys">${KEYS_HTML}</div>
    <div class="t-links"><button id="tEnd">ENDINGS FOUND <span id="tEndN"></span></button><button id="tCred">CREDITS</button></div>
  </div>
</div>
<div id="pause" class="ov hidden"><div class="pcard"><h2>STAND BY</h2><p>Paused. <b>P</b> or <b>Esc</b> to go back on the air.</p><p class="small"><b>N</b> mutes &middot; <button id="pQuit">SIGN OFF</button></p><div class="t-keys">${KEYS_HTML}</div></div></div>
<div id="paper" class="ov hidden"><div class="paper" id="paperCard"></div></div>
<div id="credits" class="ov hidden"><div class="pcard cred">
  <h2>CREDITS</h2>
  <p><b>Built by AI agents (Claude) run by Touko Ursin.</b></p>
  <p>Voices, sound effects and music made with ElevenLabs.</p>
  <p>The two scripts are real NBC broadcasts of <i>Uncle Sam's Forest Rangers</i>, aired May 29 and June 5, 1936, from the National Farm and Home Hour (archive.org).</p>
  <p>Fonts: Limelight, Poiret One and Courier Prime, SIL Open Font License (OFL), via Fontsource. 3D: three.js (MIT). All table art, toys and textures are drawn in code for this game and released CC0; no third-party art or paid assets. No network logos.</p>
  <div class="howmade" id="howMade"></div>
  <p class="small">Esc or click to close</p>
</div></div>
<div id="gallery" class="ov hidden"><div class="pcard"><h2>ENDINGS FOUND</h2><div class="gal" id="galGrid"></div><p class="small">Every wrong sound that comes true changes how the announcer signs off. Esc or click to close.</p></div></div>
`;
}

export class UI implements UIHooks {
  bg = $('#bg'); bannerEl = $('#banner'); bannerT = 0;
  /** the backglass painting under the HUD: repainted only when the glass changes size */
  private bgKey = ''; private bgArt = (() => {
    const c = document.getElementById('bgArt') as HTMLCanvasElement | null; if (!c) return null;
    const paint = () => { const w = this.bg.clientWidth, h = this.bg.clientHeight, k = Math.min(1.5, window.devicePixelRatio || 1); const ts = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ts')) || 1; const key = w + 'x' + h + '@' + k + '/' + ts + document.documentElement.className; if (!w || !h || key === this.bgKey) return; this.bgKey = key; paintBackglass(c, w * k, h * k); paintGlassFrame(c, k, ts, document.documentElement.classList.contains('portrait')); };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(paint).observe(this.bg); paint(); return c;
  })();
  private lastBar = ''; private lastSecs = ''; private lastLow = false; private lastStat = '';
  private words: { el: HTMLElement; t: number; si: number }[] = []; private wordFile = '';
  private deltaT = 0; private lastScore = -1;
  enabled = true;
  // the last lines on the air stay above the current one, like a script page (the strip has the room for them)
  private hist: { who: string; text: string; kind: string }[] = []; private cur: { who: string; text: string; kind: string } | null = null;
  line(who: string, text: string, file: string, kind: 'line' | 'adlib' | 'director') {
    if (!this.enabled) return;
    if (this.cur && this.cur.text.trim()) { this.hist.push(this.cur); if (this.hist.length > 3) this.hist.shift(); this.renderHist(); }
    this.cur = { who: WHO[who] || who, text, kind };
    const L = $('#line'); L.className = 'line on ' + kind;
    $('#who').textContent = (WHO[who] || who) + (kind === 'adlib' ? '  \u00b7 AD-LIB' : '');
    const al = (ALIGN as any)[file]; const parts = text.split(/(\s+)/); const words = parts.filter(p => p.trim());
    const tEl = $('#text'); tEl.innerHTML = ''; this.words = []; this.wordFile = file;
    const ws: number[] = al && al.w && al.w.length === words.length ? al.w.map((w: number[]) => w[0]) : words.map((_, i) => (al ? (al.t1 - al.t0) * i / words.length : i * 0.3));
    // sentence by sentence: the strip shows the sentence being spoken (and the one before it), never a wall of grey text
    let wi = 0, n = 0; this.sents = []; let sent = document.createElement('span'); sent.className = 'sent'; tEl.append(sent); this.sents.push(sent);
    for (const p of parts) {
      if (!p.trim()) { sent.append(p); continue; }
      const s = document.createElement('span'); s.textContent = p; sent.append(s); this.words.push({ el: s, t: ws[wi++] ?? 0, si: this.sents.length - 1 }); n += p.length + 1;
      // a long sentence is also broken at a comma (or, failing that, anywhere past ~84 letters) so no group runs past a few strip lines
      const left = words.length - wi;
      if (left > 0 && (ENDS(p) || (left >= 3 && ((n >= 36 && /[,;:]["'\u201d\u2019)]*$/.test(p)) || n >= 84)))) { n = 0; sent = document.createElement('span'); sent.className = 'sent'; tEl.append(sent); this.sents.push(sent); }
    }
    this.curSent = -1; this.showSent(0);
  }
  private sents: HTMLElement[] = []; private curSent = -1;
  private showSent(i: number) {
    if (i === this.curSent) return; this.curSent = i;
    this.sents.forEach((s, k) => { s.classList.toggle('cur', k === i); s.classList.toggle('prev', k === i - 1); });
    $('#line').classList.toggle('mid', i > 0);
  }
  lineWords(file: string, t: number) {
    if (file !== this.wordFile) return; let first = -1;
    for (const w of this.words) { const said = w.t <= t; w.el.classList.toggle('said', said); if (!said && first < 0) first = w.si; }
    this.showSent(first < 0 ? this.sents.length - 1 : first);
  }
  lineEnd() { $('#line').classList.remove('on'); for (const w of this.words) w.el.classList.add('said'); this.showSent(this.sents.length - 1); }
  cue(c: CueView | null) {
    this.lastBar = ''; this.lastSecs = ''; this.lastLow = false;
    if (!this.enabled) return;
    const el = $('#cue');
    if (!c && this.okT > 0) return; if (c) { this.okT = 0; this.lastProp = c.prop; }
    this.cueIcon(c ? c.prop : ''); this.callout(c ? c.prop : '', c ? c.objLabel : '', c ? (c.demo ? 'THE WRONG ONE \u00b7 SHOOT IT' : c.rehearsal ? 'PRACTICE \u00b7 SHOOT IT' : c.hurry ? 'HURRY-UP \u00b7 SHOOT IT' : 'SHOOT IT') : '', c ? 'live' + (c.rehearsal ? ' reh' : '') : '');
    if (!c) { el.className = 'cue idle'; $('#cueProp').textContent = 'STAND BY'; $('#cueLabel').textContent = "Wait for the director's call"; $('#cueSecs').textContent = ''; $('#cueHint').textContent = ''; $('#cueSub').textContent = ''; ($('#cueBar') as HTMLElement).style.transform = 'scaleX(0)'; return; }
    el.className = 'cue live' + (c.rehearsal ? ' reh' : '') + (c.hurry ? ' hurry' : '') + (c.pencil ? ' pencil' : '');
    $('#cueProp').textContent = c.objLabel;
    // the band prints the call in one breath: SOUND CUE  [icon] COWBELL — SHOOT IT
    $('#cueSub').textContent = '\u2014 ' + (c.prop === 'all' ? 'EVERY TARGET' : c.demo ? 'THE WRONG ONE \u00b7 SHOOT IT' : c.rehearsal ? 'PRACTICE \u00b7 SHOOT IT' : c.hurry ? 'HURRY-UP \u00b7 SHOOT IT' : 'SHOOT IT');
    $('#cueLabel').textContent = (c.rehearsal ? 'REHEARSAL \u00b7 ' : '') + c.label;
    $('#cueHint').textContent = c.prop === 'all' ? 'Every target, every bumper' : c.hurry ? 'HURRY-UP: the faster you hit it, the more it pays' : c.demo ? 'Red sounds come true. Try it: no score yet.' : c.rehearsal ? 'Shoot the flashing target. No score yet.' : c.toyHint?.length ? 'Gold: the cue, wins listeners \u00b7 Red: ' + c.toyHint.join(' \u00b7 ') : 'Shoot the flashing target \u00b7 wrong sounds come true';
  }
  cueTick(frac: number, secs: number, hurry: number | null) {
    if (!this.enabled) return;
    // called every frame: touch the DOM only when something visible changed (each write repaints the backglass)
    const tf = 'scaleX(' + Math.max(0, Math.min(1, frac)).toFixed(3) + ')'; if (tf !== this.lastBar) { this.lastBar = tf; ($('#cueBar') as HTMLElement).style.transform = tf; }
    const st = hurry != null ? fmt(hurry) + ' \u00b7 ' + Math.ceil(secs) + 's' : Math.ceil(secs) + 's'; if (st !== this.lastSecs) { this.lastSecs = st; $('#cueSecs').textContent = st; }
    const low = frac < 0.3; if (low !== this.lastLow) { this.lastLow = low; $('#cue').classList.toggle('low', low); }
    // the last seconds count down on the table too, beside the called target
    if (this.coBase) { const cs = secs <= 6 ? this.coBase + ' \u00b7 ' + Math.max(0, Math.ceil(secs)) + 's' : this.coBase; if (cs !== this.lastCo) { this.lastCo = cs; $('#coSub').textContent = cs; } }
  }
  private okT = 0; private lastProp = ''; private coBase = ''; private lastCo = '';
  private cueIcon(prop: string) {
    const cv = $('#cueIcon') as HTMLCanvasElement; const g = cv.getContext('2d')!; g.clearRect(0, 0, cv.width, cv.height);
    cv.style.display = prop && prop !== 'all' ? '' : 'none'; if (!prop || prop === 'all') return;
    g.fillStyle = '#f6ead0'; g.beginPath(); g.arc(56, 56, 52, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#d9b25a'; g.lineWidth = 5; g.stroke();
    drawIcon(g, prop, 56, 56, 74, '#3a1d0e');
  }
  /** the cue callout over the called target on the playfield (the view positions it every frame) */
  private callout(prop: string, text: string, sub: string, cls: string) {
    const co = $('#callout'); this.coBase = ''; if (!prop || prop === 'all') { co.className = 'hidden'; return; }
    co.className = cls; $('#coText').textContent = text; $('#coSub').textContent = sub; this.coBase = cls.startsWith('live') ? sub : ''; this.lastCo = sub;
    const cv = $('#coIcon') as HTMLCanvasElement; const g = cv.getContext('2d')!; g.clearRect(0, 0, 96, 96);
    g.fillStyle = cls === 'ok' ? '#e9ffef' : '#f6ead0'; g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill(); g.strokeStyle = cls === 'ok' ? '#8ff0a8' : '#d9b25a'; g.lineWidth = 5; g.stroke();
    drawIcon(g, prop, 48, 48, 62, '#3a1d0e');
  }
  /** the hit frame of a good cue: the card stamps ON THE AIR, the table flashes gold; chaos flashes the table red */
  private flash(kind: string) { const f = $('#flashfx'); f.className = ''; void f.offsetWidth; f.className = 'on ' + kind; }
  event(title: string, sub: string, kind: 'good' | 'bad' | 'chaos' | 'info') {
    if (!this.enabled) return;
    if (kind === 'good' && title.startsWith('ON CUE')) {
      const el = $('#cue'); el.className = 'cue ok'; this.cueIcon(this.lastProp); $('#cueProp').textContent = title.replace('ON CUE: ', ''); $('#cueLabel').textContent = 'ON THE AIR'; $('#cueSub').textContent = '\u2014 ON THE AIR'; $('#cueSecs').textContent = ''; $('#cueHint').textContent = 'The real effect goes out to the nation';
      this.callout(this.lastProp, title.replace('ON CUE: ', ''), 'ON THE AIR', 'ok');
      ($('#cueBar') as HTMLElement).style.transform = 'scaleX(1)'; this.lastBar = ''; this.lastSecs = ''; this.lastLow = false; this.okT = 1.5; this.flash('good');
    } else if (kind === 'chaos') this.flash('chaos');
    const e = $('#event'); e.className = 'event ' + kind; void e.offsetWidth; e.classList.add('pop');
    $('#evT').textContent = title.includes('ON AIR') && kind === 'chaos' ? title + ' \u2014 ' + sub : title; $('#evS').textContent = title.includes('ON AIR') && kind === 'chaos' ? '' : sub;
  }
  banner(text: string, kind: 'good' | 'bad' | 'chaos' | 'info' = 'info') { if (!this.enabled) return; const b = this.bannerEl; b.textContent = text; b.className = 'show ' + kind; void b.offsetWidth; b.classList.add('pop'); this.bannerT = 2.2; }
  score(listeners: number, delta: number, why: string) {
    if (!this.enabled) return;
    $('#num').textContent = listeners > 0 || this.lastScore >= 0 ? fmt(listeners) : '\u2014'; this.lastScore = listeners;
    if (delta) { const d = $('#delta'); d.textContent = (delta > 0 ? '+' : '\u2212') + fmt(Math.abs(delta)) + (why ? '  ' + why : ''); d.className = 'delta show ' + (delta > 0 ? 'up' : 'down'); this.deltaT = why ? 2.2 : 0.9; }
  }
  status(s: { ball: number; balls: number; combo: number; story: number; flags: string[]; mode: string; tiltWarn: number; save: boolean; plunger: boolean }) {
    if (!this.enabled) return;
    const f = (k: string, n: string) => '<span class="flag' + (s.flags.includes(k) ? ' on' : '') + '">' + n + '</span>';
    const [mode, ...hints] = s.mode.split(' \u00b7 ');   // the mode on its own line; a hint after a dot is its own unbroken item
    const html = '<span class="mode">' + esc(mode) + '</span>' + hints.map(h => '<span class="mhint">' + esc(h) + '</span>').join('') + '<span class="cnt"><span>BALL <b>' + s.ball + '</b>/' + s.balls + '</span><span class="cln">CLEAN \u00d7<b>' + s.combo + '</b></span><span>STORY <b>' + s.story + '</b></span>' + f('cow', 'COW') + f('storm', 'STORM') + f('horse', 'HORSE') + (s.save ? '<span class="save">BALL SAVE</span>' : '') + (s.tiltWarn ? '<span class="tilt">TILT ' + '\u25cf'.repeat(s.tiltWarn) + '</span>' : '') + '</span>' + (s.plunger ? '<span class="plg">' + (COARSE ? 'HOLD BOTTOM RIGHT, LET GO' : 'HOLD SPACE, LET GO') + '</span>' : '');
    if (html !== this.lastStat) { this.lastStat = html; $('#stat').innerHTML = html; }
  }
  onAir(on: boolean) { $('#onair').classList.toggle('lit', on); $('#lamp').classList.toggle('lit', on); }
  scene(title: string) { if (this.enabled) { $('#scene').textContent = title; this.renderHist(); } }
  /** the script page above the current line: the last lines on the air, or before the first one the evening's billing */
  private renderHist() {
    $('#hist').innerHTML = this.hist.length ? this.hist.map(h => '<p class="' + h.kind + '"><b>' + esc(h.who) + '</b> ' + esc(tailSent(h.text)) + '</p>').join('')
      : '<p class="prog"><b>TONIGHT</b> ' + esc($('#scene').textContent || '') + '. Shoot the sound the director calls; the wrong one comes true.</p>';
  }
  endedCb: (r: Result) => void = () => {};
  ended(r: Result) { this.endedCb(r); }
  tick(dt: number) {
    if (this.okT > 0) { this.okT -= dt; if (this.okT <= 0 && $('#cue').classList.contains('ok')) this.cue(null); }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.className = ''; }
    if (this.deltaT > 0) { this.deltaT -= dt; if (this.deltaT <= 0) $('#delta').classList.remove('show'); }
  }
  /** on a touch screen, the first seconds of a show mark where to tap: the two flipper halves and the launch corner (main.ts touchStart) */
  tapZones() {
    if (!matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    let z = document.getElementById('tapz'); if (!z) { z = document.createElement('div'); z.id = 'tapz'; z.setAttribute('aria-hidden', 'true'); z.innerHTML = '<i class="l"><b>FLIP</b></i><i class="r"><b>FLIP</b></i><i class="p"><b>LAUNCH</b></i>'; document.body.append(z); }
    z.classList.remove('on'); void z.offsetWidth; z.classList.add('on');
  }
  reset() {
    this.lastScore = -1; this.okT = 0; $('#num').textContent = '\u2014'; $('#scene').textContent = "Uncle Sam's Forest Rangers \u00b7 The Lost Mine";
    this.tapZones();
    $('#text').innerHTML = '&nbsp;'; $('#who').innerHTML = '&nbsp;'; this.hist = []; this.cur = null; this.renderHist(); $('#evT').textContent = ''; $('#evS').textContent = ''; $('#event').className = 'event'; this.cue(null); this.onAir(false);
  }
  paper(r: Result, board: Promise<{ name: string; score: number; me: boolean }[] | null>) {
    const e = ENDINGS[r.ending] || ENDINGS['']; const n = ENDING_ORDER.indexOf(r.ending) + 1;
    const card = $('#paperCard'); card.classList.remove('slam'); void card.offsetWidth; card.classList.add('slam');
    card.innerHTML = `
<div class="mast">THE MORNING RADIO HERALD</div>
<div class="dateline"><span>${r.date || 'SATURDAY, JUNE 6, 1936'}</span><span>RADIO EDITION</span><span>TWO CENTS</span></div>
<h2 class="head">${esc(r.head || e.head)}</h2>
<div class="sub">${esc(r.sub || e.sub)}${r.endedEarly ? ' Station cut to the closing early.' : ''}</div>
<div class="cols">
  <div class="big"><div class="k">LISTENERS</div><div class="v">${fmt(r.listeners)}</div><div class="k2">tuned in at sign-off</div></div>
  <div class="facts">
    <div><b>${r.clean - (r.both || 0)}</b> ${pl(r.clean - (r.both || 0), 'cue')} on the mark</div>
    <div><b>${r.wrong - (r.both || 0)}</b> wrong ${pl(r.wrong - (r.both || 0), 'sound')} on the air${r.both ? ' &middot; <b>' + r.both + '</b> wrong ' + pl(r.both, 'sound') + ' the cast saved' : ''}</div>
    <div><b>${r.missed}</b> ${pl(r.missed, 'cue')} missed &middot; <b>${r.drains ?? 0}</b> ${pl(r.drains ?? 0, 'drain')}${r.standby ? ' &middot; <b>' + r.standby + '</b> stand-by' : ''}</div>
    <div><b>${r.story}</b> ${pl(r.story, 'thing')} came true${r.came?.length ? ': ' + esc(r.came.join(', ')) : ''}</div>
    <div>best clean run <b>\u00d7${r.bestCombo}</b> &middot; <b>${r.adlibs}</b> ${pl(r.adlibs, 'ad-lib')}${r.combos ? ' &middot; <b>' + r.combos + '</b> ' + pl(r.combos, 'combo') : ''}${r.skill ? ' &middot; <b>' + r.skill + '</b> skill ' + pl(r.skill, 'shot') : ''}</div>${r.finale?.steps ? '<div>gold run at the close <b>' + r.finale.hits + '</b> of ' + r.finale.steps + '</div>' : ''}${r.dare ? '<div>director\'s dare <b>' + (r.dare.made ? 'MADE' : 'missed') + '</b> &middot; ' + esc(r.dare.short || r.dare.text) + '</div>' : ''}${r.twist ? '<div>twist <b>' + esc(r.twist.name) + '</b> &middot; ' + (r.twist.pts ? '+' + fmt(r.twist.pts) : 'not paid') + '</div>' : ''}
  </div>
</div>
<div class="ending">${r.tier === 'good' ? 'A GOOD SHOW \u00b7 ' + (r.tease ? esc(r.tease.toUpperCase()) + ' AND ENDING ' + n + ' OF ' + ENDING_ORDER.length + ' IS YOURS' + (r.how ? ' (' + esc(r.how) + ')' : '') : 'ENDING ' + n + ' OF ' + ENDING_ORDER.length + ' STAYS LOCKED: ' + esc((r.why || '') + (r.how ? ' (' + r.how + ')' : ''))) : r.tier === 'flop' ? 'ENDING ' + ENDING_ORDER.length + ' OF ' + ENDING_ORDER.length + ': <b>' + esc(ENDINGS.rough.name) + '</b> \u00b7 ENDING ' + n + ' STAYS LOCKED: ' + (r.why ? esc(r.why + (r.how ? ' (' + r.how + ')' : '')) : !(r.clean + r.wrong) || (r.clean + r.wrong) < 0.5 * (r.clean + r.wrong + r.missed) ? 'answer half the cues' : r.standby ? 'it needs a show with no stand-by ball' : 'it needs three clean cues in a row') : 'ENDING ' + n + ' OF ' + ENDING_ORDER.length + ': <b>' + esc(e.name) + '</b>'}</div>
${(() => { const nx = nextEnding(r.endingsFound); return nx ? '<div class="next">NEXT: <b>ENDING ' + nx.n + '</b> &middot; ' + esc(nx.text) + '</div>' : ''; })()}
<div class="gal small">${galleryHtml(r.endingsFound, r.tier === 'flop' ? 'rough' : r.ending)}</div>
<div class="board" id="board">Leaderboard: checking&hellip;</div>
<div class="pbtn"><button id="again" class="go">AGAIN (ENTER)</button><button id="pCred">CREDITS</button></div>`;
    board.then(b => { const el = document.getElementById('board'); if (!el) return; el.innerHTML = b && b.length ? '<b>TOP LISTENERS</b> ' + b.map((x, i) => '<span' + (x.me ? ' class="me"' : '') + '>' + (i + 1) + '. ' + esc(x.name) + ' ' + fmt(x.score) + '</span>').join(' ') : ''; }).catch(() => {});
  }
}
export function galleryHtml(found: string[], cur?: string) {
  return ENDING_ORDER.map((k, i) => { const e = ENDINGS[k]; const has = found.includes(k); return '<div class="gcell' + (has ? ' has' : '') + (k === cur ? ' cur' : '') + '"><span class="gn">' + (i + 1) + '</span>' + (has ? esc(e.name) : '? ? ?') + '</div>'; }).join('');
}
/** "How the show is made" in the credits: one sentence per measured number, all from numbers.json (tools/make-numbers.mjs) */
export function howMadeHtml(): string {
  const v = (NUM as any).voice; if (!v) return '';
  const ms = (x: number) => Math.round(x * 1000).toLocaleString('en-US') + ' ms';
  const s: string[] = [];
  if (v.lines) s.push(v.lines.total + ' recorded lines: ' + v.lines.branch + ' of them are takes for a story branch or a cover the cast only says if you set something loose.');
  if (v.cover) s.push('The cast answers a wrong sound ' + ms(v.cover.med) + ' after the hit (median, 95% within ' + ms(v.cover.p95) + '; the wrong sound itself has the first 550 ms), measured on the audio clock to the first sound of the cover line in ' + v.cover.shows + ' bot shows.');
  if (v.highlight) s.push('The lit caption word is ' + ms(v.highlight.timestamps.med) + ' from the spoken word (median, ' + v.highlight.words.toLocaleString('en-US') + ' words) using the ElevenLabs character timestamps of each recording; spread evenly over each clip it would be ' + ms(v.highlight.even.med) + ' off.');
  return '<h3>HOW THE SHOW IS MADE</h3>' + s.map(x => '<p>' + esc(x) + '</p>').join('') + '<p class="small">Measured by tools/make-numbers.mjs; the details are in numbers.json.</p>';
}
export function showGallery() { $('#galGrid').innerHTML = galleryHtml(loadEndings()); }
