import { useEffect, useRef, useState, useCallback } from 'react';
import { AudioEngine, prefetch } from './audio';
import { Show, EPISODE, ALL_GAGS, type ShowEvent, type CueResult } from './show';
import { PROP_BY_KEY, PROP_BY_ID, type Action } from './props';
import { Studio } from './studio3d';
import { bindAudio, ready, track, submitScore } from './platform';
import './app.css';

type Row = { cut?: boolean; prop?: Action; key: string; kind: 'line' | 'cue' | 'scene' | 'music' | 'adlib' | 'reaction'; who?: string; text: string; dir?: string; id?: string; at?: number; dur?: number; words?: [number, number, number, number][]; result?: CueResult };

function scriptRows(): Row[] {
  const rows: Row[] = [];
  for (const s of EPISODE.steps) {
    if (s.k === 'scene') rows.push({ key: s.id, kind: 'scene', text: s.title });
    else if (s.k === 'music') rows.push({ key: s.id, kind: 'music', text: 'MUSIC' });
    else if (s.k === 'line') rows.push({ key: s.id, kind: 'line', who: s.who, text: s.text, dir: s.dir, id: s.id });
    else if (s.k === 'cue') rows.push({ key: s.id, kind: 'cue', text: 'SOUND: (' + s.label + ')', id: s.id, prop: s.prop });
  }
  return rows;
}
const GRADE_TXT: Record<string, string> = { perfect: 'ON THE MARK', good: 'CLOSE', early: 'EARLY', late: 'LATE', miss: 'MISSED', wrong: 'WRONG PROP' };

export default function App() {
  const eng = useRef<AudioEngine | null>(null);
  const show = useRef<Show | null>(null);
  const [phase, setPhase] = useState<'title' | 'calib' | 'loading' | 'live' | 'end'>('title');
  const [load, setLoad] = useState(0);
  const [rows, setRows] = useState<Row[]>(scriptRows);
  const [cur, setCur] = useState<string | null>(null);
  const [stamp, setStamp] = useState<{ txt: string; sub: string; grade: string; n: number } | null>(null);
  const [standby, setStandby] = useState(false);
  const [end, setEnd] = useState<Extract<ShowEvent, { t: 'end' }> | null>(null);
  const [scene, setScene] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const tick = useRef(0); const [, force] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null); const labels = useRef<HTMLDivElement>(null);
  const studio = useRef<Studio | null>(null);
  const spk = useRef(0);
  const [assist, setAssist] = useState(() => localStorage.getItem('sb.assist') !== null ? localStorage.getItem('sb.assist') === '1' : Number(localStorage.getItem('sb.shows') || 0) < 1);
  const [radio, setRadio] = useState(() => localStorage.getItem('sb.radio') === '1');
  useEffect(() => { eng.current?.setRadio(radio); localStorage.setItem('sb.radio', radio ? '1' : '0'); }, [radio]);
  const assistRef = useRef(assist); assistRef.current = assist;

  const onEvent = useCallback((e: ShowEvent) => {
    const sb = (window as unknown as { __sb?: { log: unknown[] } }).__sb; if (sb) sb.log.push(e);
    const st = studio.current;
    if (st) {
      if (e.t === 'line') { st.setSpeaker(e.who); const n = ++spk.current; const ms = (e.at + e.dur - (eng.current?.now ?? 0)) * 1000; setTimeout(() => { if (spk.current === n) st.setSpeaker(null); }, Math.max(0, ms)); }
      else if (e.t === 'cue') { st.setCue(true); if (assistRef.current) st.hint(e.expect === 'motor_stop' ? 'motor' : e.expect); }
      else if (e.t === 'result') { st.setCue(false); st.hint(null); st.mood(e.r.grade === 'perfect' || e.r.grade === 'good' ? 'happy' : e.r.grade === 'early' || e.r.grade === 'late' ? 'calm' : 'despair'); }
      else if (e.t === 'sound') st.fire(e.action, { offHook: show.current?.offHook ?? false, motorOn: eng.current?.hasBed('motor') ?? false });
      else if (e.t === 'scene') st.setScene(e.id);
      else if (e.t === 'end') { st.setOnAir(false); st.setSpeaker(null); localStorage.setItem('sb.shows', String(Number(localStorage.getItem('sb.shows') || 0) + 1)); }
    }
    if (e.t === 'line') {
      setRows(rs => {
        const i = rs.findIndex(r => r.id === (e.row ?? e.id));
        if (i >= 0) { const c = rs.slice(); c[i] = { ...c[i], text: e.text, at: e.at, dur: e.dur, words: e.words }; return c; }
        // ad-lib / reaction: insert after the current position
        const pos = rs.findIndex(r => r.key === cur);
        const row: Row = { key: e.id + ':' + e.at.toFixed(2), kind: e.kind === 'reaction' ? 'reaction' : 'adlib', who: e.who, text: e.text, id: e.id, at: e.at, dur: e.dur, words: e.words };
        const c = rs.slice(); const lastLive = Math.max(0, ...c.map((r, k) => (r.at !== undefined || r.result) ? k : 0)); c.splice(Math.max(pos, lastLive) + 1, 0, row); return c;
      });
      setCur(e.row ?? e.id);
    } else if (e.t === 'cue') { setCur(e.id); setStandby(true); }
    else if (e.t === 'result') {
      setStandby(false);
      setRows(rs => rs.map(r => r.id === e.r.id && r.kind === 'cue' ? { ...r, result: e.r } : r));
      const sub = e.r.grade === 'wrong' ? 'the cast covers for you' : e.r.grade === 'miss' ? 'dead air: the cast covers for you' : (e.r.dms! > 0 ? '+' : '') + e.r.dms + ' ms';
      setStamp({ txt: GRADE_TXT[e.r.grade], sub, grade: e.r.grade, n: Date.now() });
    } else if (e.t === 'skip') setRows(rs => rs.map(r => r.id === e.id ? { ...r, cut: true } : r));
    else if (e.t === 'scene') setScene(e.title);
    else if (e.t === 'sound') { setFlash(e.action + ':' + Date.now()); }
    else if (e.t === 'end') { setEnd(e); setPhase('end'); }
  }, [cur]);
  const onRef = useRef(onEvent); onRef.current = onEvent;

  useEffect(() => {
    if (!canvas.current || !labels.current) return;
    const s = new Studio(canvas.current, labels.current, (a, ts) => pressRef.current(a, ts)); studio.current = s;
    (window as unknown as { __studio?: Studio }).__studio = s;
    const ro = new ResizeObserver(() => s.resize()); ro.observe(canvas.current);
    requestAnimationFrame(() => requestAnimationFrame(ready));
    prefetch(Show.audioKeys().map(k => k[1]));
    return () => { ro.disconnect(); s.dispose(); studio.current = null; };
  }, []);
  useEffect(() => { let raf = 0; const f = () => { tick.current++; force(tick.current); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, []);
  useEffect(() => { const el = scroller.current?.querySelector('.now'); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [cur]);

  const press = useCallback((act: Action, stamp: number) => { show.current?.press(act, stamp); }, []);
  const pressRef = useRef(press); pressRef.current = press;
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'r' && (phase === 'live' || phase === 'end')) { setRadio(r => !r); return; }
      const p = PROP_BY_KEY.get(e.key.toLowerCase());
      if (p && phase === 'live') { e.preventDefault(); press(p.id, e.timeStamp); }
    };
    window.addEventListener('keydown', kd); return () => window.removeEventListener('keydown', kd);
  }, [phase, press]);

  function engine() { if (!eng.current) { eng.current = new AudioEngine(); eng.current.offsetMs = savedOffset(); eng.current.setRadio(radio); bindAudio(eng.current); } return eng.current; }
  async function start() {
    const a = engine(); await a.resume();
    setPhase('loading');
    const keys = Show.audioKeys(); let n = 0;
    await Promise.all(keys.map(([k, u]) => a.load(k, u).then(() => setLoad(++n / keys.length))));
    a.play('sfx:onair', a.now + 0.05, { bus: a.room });
    setRows(scriptRows()); setEnd(null); setStamp(null);
    const s = new Show(a, e => onRef.current(e)); show.current = s;
    if (location.search.includes('test=1')) (window as unknown as { __sb: unknown }).__sb = { show: s, eng: a, log: [] as unknown[] };
    track('show_start', { step: 1 });
    setPhase('live'); studio.current?.setOnAir(true); studio.current?.setScene('S1');
    s.run();
  }
  function again() { show.current?.stop(); start(); }
  async function calibrate() { const a = engine(); await a.resume(); setPhase('calib'); }

  const now = eng.current?.now ?? 0;
  return (
    <div className={'app phase-' + phase}>
      <canvas className="gl" ref={canvas} />
      <div className={'labels' + (phase === 'live' || phase === 'end' ? '' : ' hide')} ref={labels} />
      {phase === 'title' && (
        <div className="title">
          <div className="onair off">ON AIR</div>
          <h1>Live from Studio B</h1>
          <p className="tag">Chicago, 1936. A real radio script. You are the sound man.</p>
          <button className="go" onClick={start}>Go on the air</button>
          <button className="link" onClick={calibrate}>Sound late on your speakers or headphones? Calibrate ({savedOffset() > 0 ? '+' : ''}{savedOffset()} ms)</button>
          <p className="small">Sound on. Keys or clicks fire the props.</p>
          <p className="small rotate">Best played sideways: turn your phone.</p>
        </div>
      )}
      {phase === 'calib' && eng.current && <Calib eng={eng.current} onDone={() => setPhase('title')} />}
      {phase === 'loading' && <div className="title"><p>Warming up the tubes… {Math.round(load * 100)}%</p></div>}
      {(phase === 'live' || phase === 'end') && (
        <div className="stage">
          <div className={'onair ' + (phase === 'live' ? 'on' : 'off')}>ON AIR</div>
          <div className={'standby ' + (standby ? 'lit' : '')}>STAND BY</div>
          <div className="scene">{scene}</div>
          <div className="toggles">
            <button className={'tg' + (radio ? ' on' : '')} onClick={() => setRadio(r => !r)} title="Hear the show as listeners at home did">{radio ? 'Hearing: the radio at home' : 'Hearing: the studio'}</button>
            <button className={'tg' + (assist ? ' on' : '')} onClick={() => { setAssist(a => { localStorage.setItem('sb.assist', a ? '0' : '1'); return !a; }); }}>Prop hints {assist ? 'on' : 'off'}</button>
          </div>
          <div className="script" ref={scroller}>
            <div className="sheet">
              <div className="head">{EPISODE.series.toUpperCase()} · {EPISODE.year}</div>
              {rows.map(r => {
                const live = r.at !== undefined && now >= r.at && now < r.at + (r.dur ?? 0);
                const isNow = r.id === cur;
                if (r.kind === 'scene') return <div key={r.key} className="r scene-h">{r.text}</div>;
                if (r.kind === 'music') return <div key={r.key} className="r music">MUSIC</div>;
                if (r.kind === 'cue') return <div key={r.key} className={'r cue ' + (isNow ? 'now ' : '') + (r.result ? 'g-' + r.result.grade : '')}>{r.text}{assist && !r.result && r.prop && <kbd className="hintk">{PROP_BY_ID.get(r.prop === 'motor_stop' ? 'motor' : r.prop)?.key.toUpperCase()}</kbd>}{r.result && <span className="mark">{GRADE_TXT[r.result.grade]}</span>}</div>;
                return (
                  <div key={r.key} className={'r line ' + r.kind + (r.cut ? ' cut' : '') + (isNow ? ' now' : '') + (r.at !== undefined && now > r.at + (r.dur ?? 0) ? ' past' : '')}>
                    <span className="who">{r.who}:</span>{r.dir && <span className="dir"> ({r.dir})</span>} {live && r.words ? words(r.text, r.words, now - r.at!) : r.text}
                  </div>
                );
              })}
            </div>
          </div>
          {stamp && <div key={stamp.n} className={'stamp g-' + stamp.grade}><b>{stamp.txt}</b><span>{stamp.sub}</span></div>}
          {phase === 'end' && end && <EndCard end={end} onAgain={again} />}
        </div>
      )}
    </div>
  );
}

function words(text: string, w: [number, number, number, number][], t: number) {
  let lit = 0; for (let i = 0; i < w.length; i++) if (t >= w[i][0]) lit = w[i][3];
  return <><span className="lit">{text.slice(0, lit)}</span><span>{text.slice(lit)}</span></>;
}

function savedOffset() { const v = Number(localStorage.getItem('sb.offset')); return Number.isFinite(v) ? Math.round(v) : 0; }

/** Tap along with clicks; the median distance from the clicks becomes the offset added to every press. */
function Calib({ eng, onDone }: { eng: AudioEngine; onDone: () => void }) {
  const [taps, setTaps] = useState<number[]>([]); const [n, setN] = useState(0);
  const clicks = useRef<number[]>([]); const prev = useRef(eng.offsetMs);
  const N = 10, GAP = 0.6;
  useEffect(() => {
    eng.offsetMs = 0;
    const t0 = eng.now + 1;
    const c: number[] = [];
    for (let i = 0; i < N; i++) {
      const t = t0 + i * GAP; c.push(t);
      const o = eng.ctx.createOscillator(); const g = eng.ctx.createGain();
      o.frequency.value = i < 2 ? 660 : 990; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(g); g.connect(eng.master); o.start(t); o.stop(t + 0.1);
    }
    clicks.current = c;
    const iv = setInterval(() => setN(c.filter(t => t <= eng.now).length), 50);
    const tap = (stamp: number) => {
      const pt = eng.pressTime(stamp);
      const near = c.slice(2).reduce((b, t) => Math.abs(t - pt) < Math.abs(b - pt) ? t : b, Infinity);
      if (Math.abs(near - pt) < 0.3) setTaps(ts => [...ts, (pt - near) * 1000]);
    };
    const kd = (e: KeyboardEvent) => { if (!e.repeat) tap(e.timeStamp); };
    const pd = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('button')) tap(e.timeStamp); };
    window.addEventListener('keydown', kd); window.addEventListener('pointerdown', pd);
    return () => { clearInterval(iv); window.removeEventListener('keydown', kd); window.removeEventListener('pointerdown', pd); };
  }, [eng]);
  const done = n >= N && eng.now > clicks.current[N - 1] + 0.4;
  const sorted = [...taps].sort((a, b) => a - b); const med = sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]) : 0;
  const ok = taps.length >= 5;
  function save(v: number) { localStorage.setItem('sb.offset', String(v)); eng.offsetMs = v; onDone(); }
  return (
    <div className="title calib">
      <h2>Calibrate</h2>
      <p>Tap any key, or the screen, on each high click. {N - 2} clicks.</p>
      <div className="dots">{Array.from({ length: N }, (_, i) => <span key={i} className={(i < 2 ? 'lead ' : '') + (i < n ? 'on' : '')} />)}</div>
      {done && (ok
        ? <><p>Your presses land <b>{med > 0 ? '+' : ''}{med} ms</b> from the clicks ({taps.length} taps).</p><button className="go" onClick={() => save(med)}>Use {med > 0 ? '+' : ''}{med} ms</button></>
        : <p>Only {taps.length} taps heard. <button className="link" onClick={() => location.reload()}>Try again</button></p>)}
      <button className="link" onClick={() => { eng.offsetMs = prev.current; onDone(); }}>Back</button>
      {done && <button className="link" onClick={() => save(0)}>Reset to 0 ms</button>}
    </div>
  );
}

const ADLIB_KEY = 'sb.adlibs';
function seenAdlibs(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(ADLIB_KEY) || '[]')); } catch { return new Set(); } }

export function showScore(R: CueResult[]) { return R.reduce((s, r) => s + (r.grade === 'perfect' ? 100 : r.grade === 'good' ? 60 : r.grade === 'early' || r.grade === 'late' ? 25 : 0), 0); }
function review(end: Extract<ShowEvent, { t: 'end' }>) {
  const R = end.results; const c = (g: string) => R.filter(r => r.grade === g).length;
  const perfect = c('perfect'), good = c('good'), miss = c('miss'), wrong = c('wrong'), off = c('early') + c('late');
  const cow = end.gags.some(g => g.includes('cowbell') || g === 'F01' || g === 'L065_cow');
  const horse = end.gags.some(g => g.includes('coconuts') || g === 'F03');
  const storm = end.gags.some(g => g.includes('thunder') || g === 'F02');
  let head: string, deck: string;
  if (perfect + good === R.length && perfect >= R.length - 3) { head = 'SOUND MAN FLAWLESS IN FOREST RANGERS BROADCAST'; deck = 'Every bell, door and siren on the mark; listeners could smell the smoke.'; }
  else if (cow && wrong >= 3) { head = 'MYSTERY COW STEALS RANGER SHOW'; deck = 'Cast gamely explains livestock in the kitchen, the fire truck and the climax.'; }
  else if (horse && wrong >= 2) { head = 'RANGERS TRADE FIRE TRUCK FOR HORSE, ON AIR'; deck = 'Hoofbeats where the motor should be; the cast rode it out.'; }
  else if (storm && wrong >= 2) { head = 'THUNDERSTORM ROLLS THROUGH STUDIO B'; deck = 'Weather nobody wrote in; the actors improvised umbrellas.'; }
  else if (miss >= R.length / 2) { head = 'DEAD AIR ON NBC: CAST CARRIES SILENT SHOW'; deck = 'Actors spoke the sound effects themselves. Sponsor not amused.'; }
  else if (perfect + good >= R.length * 0.75) { head = 'CRISP EFFECTS LIFT FOREST RANGERS'; deck = 'A steady hand at the sound table, with a slip or two.'; }
  else { head = 'LIVELY, IF LOOSE, NIGHT AT STUDIO B'; deck = 'Some cues landed, some wandered; the actors covered.'; }
  return { head, deck, perfect, good, miss, wrong, off };
}

function EndCard({ end, onAgain }: { end: Extract<ShowEvent, { t: 'end' }>; onAgain: () => void }) {
  const [all] = useState(() => { const s = seenAdlibs(); const before = s.size; for (const g of end.gags) s.add(g); localStorage.setItem(ADLIB_KEY, JSON.stringify([...s])); return { total: s.size, fresh: s.size - before }; });
  const v = review(end);
  const score = showScore(end.results);
  const [board, setBoard] = useState<{ name: string; score: number; me: boolean }[] | null>(null);
  useEffect(() => {
    const acc = end.results.length ? (v.perfect + v.good) / end.results.length : 0;
    track('show_end', { score, result: v.head.slice(0, 40), step: all.total });
    submitScore(score, all.total, { accuracy: Math.round(acc * 1000) / 1000 }).then(setBoard).catch(() => {});
  }, []); // eslint-disable-line
  const timed = end.results.filter(r => r.dms !== undefined && r.grade !== 'wrong');
  const mean = timed.length ? Math.round(timed.reduce((a, r) => a + Math.abs(r.dms!), 0) / timed.length) : 0;
  return (
    <div className="end paper">
      <div className="mast">RADIO DIGEST <span>Chicago · 1936</span></div>
      <h2>{v.head}</h2>
      <p className="deck">{v.deck}</p>
      <div className="cols">
        <p><b>{v.perfect}</b> on the mark · <b>{v.good}</b> close · <b>{v.off}</b> early or late</p>
        <p><b>{v.miss}</b> missed · <b>{v.wrong}</b> wrong prop{v.wrong === 1 ? '' : 's'} · <b>{end.noises}</b> stray noise{end.noises === 1 ? '' : 's'}</p>
        {timed.length > 0 && <p>Mean {mean} ms off the mark</p>}
        <p className="score">Show score <b>{score}</b> of {end.results.length * 100}</p>
        <p className="adl">Ad-libs heard tonight: <b>{end.gags.length}</b>{all.fresh > 0 && <> ({all.fresh} new)</>}<br />Ad-libs found, all shows: <b>{all.total}</b> of {ALL_GAGS.length}</p>
      </div>
      {board && board.length > 0 && <ol className="board">{board.map((b, i) => <li key={i} className={b.me ? 'me' : ''}>{b.name} <span>{b.score}</span></li>)}</ol>}
      <p className="hint">{all.total < ALL_GAGS.length ? 'Miss a cue, or reach for the wrong prop, and the cast covers in a new way. Some covers change the rest of the story.' : 'You have heard every ad-lib in the show.'}</p>
      <button className="go" onClick={onAgain}>Do it again</button>
    </div>
  );
}
