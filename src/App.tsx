import { useEffect, useRef, useState, useCallback } from 'react';
import { AudioEngine } from './audio';
import { Show, EPISODE, ALL_GAGS, type ShowEvent, type CueResult } from './show';
import { PROPS, PROP_BY_KEY, type Action } from './props';
import './app.css';

type Row = { cut?: boolean; key: string; kind: 'line' | 'cue' | 'scene' | 'music' | 'adlib' | 'reaction'; who?: string; text: string; dir?: string; id?: string; at?: number; dur?: number; words?: [number, number, number, number][]; result?: CueResult };

function scriptRows(): Row[] {
  const rows: Row[] = [];
  for (const s of EPISODE.steps) {
    if (s.k === 'scene') rows.push({ key: s.id, kind: 'scene', text: s.title });
    else if (s.k === 'music') rows.push({ key: s.id, kind: 'music', text: 'MUSIC' });
    else if (s.k === 'line') rows.push({ key: s.id, kind: 'line', who: s.who, text: s.text, dir: s.dir, id: s.id });
    else if (s.k === 'cue') rows.push({ key: s.id, kind: 'cue', text: 'SOUND: (' + s.label + ')', id: s.id });
  }
  return rows;
}
const GRADE_TXT: Record<string, string> = { perfect: 'ON THE MARK', good: 'CLOSE', early: 'EARLY', late: 'LATE', miss: 'MISSED', wrong: 'WRONG PROP' };

export default function App() {
  const eng = useRef<AudioEngine | null>(null);
  const show = useRef<Show | null>(null);
  const [phase, setPhase] = useState<'title' | 'loading' | 'live' | 'end'>('title');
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

  const onEvent = useCallback((e: ShowEvent) => {
    const sb = (window as unknown as { __sb?: { log: unknown[] } }).__sb; if (sb) sb.log.push(e);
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

  useEffect(() => { let raf = 0; const f = () => { tick.current++; force(tick.current); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, []);
  useEffect(() => { const el = scroller.current?.querySelector('.now'); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [cur]);

  const press = useCallback((act: Action, stamp: number) => { show.current?.press(act, stamp); }, []);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const p = PROP_BY_KEY.get(e.key.toLowerCase());
      if (p && phase === 'live') { e.preventDefault(); press(p.id, e.timeStamp); }
    };
    window.addEventListener('keydown', kd); return () => window.removeEventListener('keydown', kd);
  }, [phase, press]);

  async function start() {
    const a = new AudioEngine(); eng.current = a; await a.resume();
    setPhase('loading');
    const keys = Show.audioKeys(); let n = 0;
    await Promise.all(keys.map(([k, u]) => a.load(k, u).then(() => setLoad(++n / keys.length))));
    a.play('sfx:onair', a.now + 0.05, { bus: a.room });
    setRows(scriptRows()); setEnd(null); setStamp(null);
    const s = new Show(a, e => onRef.current(e)); show.current = s;
    if (location.search.includes('test=1')) (window as unknown as { __sb: unknown }).__sb = { show: s, eng: a, log: [] as unknown[] };
    setPhase('live');
    s.run();
  }
  function again() { show.current?.stop(); start(); }

  const now = eng.current?.now ?? 0;
  return (
    <div className={'app phase-' + phase}>
      {phase === 'title' && (
        <div className="title">
          <div className="onair off">ON AIR</div>
          <h1>Live from Studio B</h1>
          <p className="tag">Chicago, 1936. A real radio script. You are the sound man.</p>
          <button className="go" onClick={start}>Go on the air</button>
          <p className="small">Sound on. Keys or clicks fire the props.</p>
        </div>
      )}
      {phase === 'loading' && <div className="title"><p>Warming up the tubes… {Math.round(load * 100)}%</p></div>}
      {(phase === 'live' || phase === 'end') && (
        <div className="stage">
          <div className={'onair ' + (phase === 'live' ? 'on' : 'off')}>ON AIR</div>
          <div className={'standby ' + (standby ? 'lit' : '')}>STAND BY</div>
          <div className="scene">{scene}</div>
          <div className="script" ref={scroller}>
            <div className="sheet">
              <div className="head">{EPISODE.series.toUpperCase()} · {EPISODE.year}</div>
              {rows.map(r => {
                const live = r.at !== undefined && now >= r.at && now < r.at + (r.dur ?? 0);
                const isNow = r.id === cur;
                if (r.kind === 'scene') return <div key={r.key} className="r scene-h">{r.text}</div>;
                if (r.kind === 'music') return <div key={r.key} className="r music">MUSIC</div>;
                if (r.kind === 'cue') return <div key={r.key} className={'r cue ' + (isNow ? 'now ' : '') + (r.result ? 'g-' + r.result.grade : '')}>{r.text}{r.result && <span className="mark">{GRADE_TXT[r.result.grade]}</span>}</div>;
                return (
                  <div key={r.key} className={'r line ' + r.kind + (r.cut ? ' cut' : '') + (isNow ? ' now' : '') + (r.at !== undefined && now > r.at + (r.dur ?? 0) ? ' past' : '')}>
                    <span className="who">{r.who}:</span>{r.dir && <span className="dir"> ({r.dir})</span>} {live && r.words ? words(r.text, r.words, now - r.at!) : r.text}
                  </div>
                );
              })}
            </div>
          </div>
          {stamp && <div key={stamp.n} className={'stamp g-' + stamp.grade}><b>{stamp.txt}</b><span>{stamp.sub}</span></div>}
          <div className="table">
            {PROPS.map(p => (
              <button key={p.id} className={'prop' + (p.decoy ? ' decoy' : '') + (flash?.startsWith(p.id + ':') ? ' hit' : '')}
                onPointerDown={e => { e.preventDefault(); press(p.id, e.timeStamp); }}>
                <kbd>{p.key.toUpperCase()}</kbd><span>{p.tag}</span>
              </button>
            ))}
          </div>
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

function EndCard({ end, onAgain }: { end: Extract<ShowEvent, { t: 'end' }>; onAgain: () => void }) {
  const hits = end.results.filter(r => r.grade === 'perfect').length;
  const timed = end.results.filter(r => r.dms !== undefined && r.grade !== 'wrong');
  const mean = timed.length ? Math.round(timed.reduce((a, r) => a + Math.abs(r.dms!), 0) / timed.length) : 0;
  return (
    <div className="end">
      <h2>Off the air</h2>
      <p><b>{hits}</b> of {end.results.length} cues on the mark · mean {mean} ms off</p>
      <p><b>{end.results.filter(r => r.grade === 'miss').length}</b> missed · <b>{end.results.filter(r => r.grade === 'wrong').length}</b> wrong props · <b>{end.noises}</b> unscripted noises</p>
      <p>Ad-libs found: <b>{end.gags.length}</b> of {ALL_GAGS.length}</p>
      <button className="go" onClick={onAgain}>Do it again</button>
    </div>
  );
}
