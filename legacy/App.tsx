import { useEffect, useRef, useState, useCallback } from 'react';
import { AudioEngine, prefetch } from './audio';
import { Show, EPISODES, gagsOf, trimLine, type Episode, type ShowEvent, type CueResult } from './show';
import { PROPS, PROP_BY_KEY, PROP_BY_ID, type Action, type PropId } from './props';
import { Studio, hasWebGL } from './studio3d';
import { bindAudio, ready, track, submitScore } from './platform';
import './app.css';

type Row = { pencil?: boolean; cut?: boolean; prop?: Action; key: string; kind: 'line' | 'cue' | 'scene' | 'music' | 'adlib' | 'reaction' | 'ride'; who?: string; text: string; dir?: string; id?: string; at?: number; dur?: number; words?: [number, number, number, number][]; result?: CueResult };

function scriptRows(ep: Episode, rehearse = true, full = false): Row[] {
  const rows: Row[] = [];
  for (const s of ep.steps) {
    // the rehearsal shows only when it is played; a branch cue joins the script only when its story branch comes on
    if ((s as { pre?: boolean }).pre && !rehearse) continue;
    if (s.k === 'cue' && s.flag) continue;
    if (s.k === 'scene') rows.push({ key: s.id, kind: 'scene', text: s.title });
    else if (s.k === 'music') rows.push({ key: s.id, kind: 'music', text: 'MUSIC' });
    else if (s.k === 'line') rows.push({ key: s.id, kind: 'line', who: s.who, text: (!full && trimLine(s.id, s.text, s.keep)?.text) || s.text, dir: s.dir, id: s.id, cut: !full && !!s.cut });
    else if (s.k === 'cue') rows.push({ key: s.id, kind: 'cue', text: (s.pencil ? '✎ ' : '') + 'SOUND: (' + s.label + ')', id: s.id, prop: s.prop, pencil: s.pencil });
  }
  return rows;
}
type Mode = 'rookie' | 'pro' | 'veteran';
const MODES: Record<Mode, { name: string; mult: number; say: string }> = {
  rookie: { name: 'Rookie', mult: 1, say: 'The right key on each cue, a fuse to the mark' },
  pro: { name: 'Pro', mult: 1.5, say: 'Read the cue, find the prop on the table' },
  veteran: { name: 'Veteran', mult: 2, say: 'Cues hidden, no lamp: follow the story by ear' },
};
const BASE: Record<string, number> = { perfect: 100, good: 60, early: 25, late: 25 };
/** Points per cue: a streak of on-the-mark or close hits adds 10% a cue (up to +50%); a dared wrong prop pays 120 and keeps the streak; a wrong prop whose cover you have never heard pays 80 and keeps it too; a stray noise that gets a reaction you have never heard pays 40; a ride pays up to 150 by the share of it kept going; the mode multiplies it all. */
export function tally(R: CueResult[], mode: Mode, dared: Set<string>, rides: CueResult[] = [], strays = 0) {
  let total = 0, streak = 0, best = 0; const pts: number[] = [];
  for (const r of R) {
    let p: number;
    if (r.grade === 'perfect' || r.grade === 'good') { streak++; best = Math.max(best, streak); p = BASE[r.grade] * (1 + Math.min(streak - 1, 5) * 0.1); }
    else if (r.grade === 'wrong' && r.gag && dared.has(r.gag)) p = 120; // a dare pulled off keeps the streak alive
    else if (r.grade === 'wrong' && r.fresh) p = NEW_COVER; // a cover never heard before: finding the jokes pays, and keeps the streak alive
    else { streak = 0; p = BASE[r.grade] ?? 0; }
    p = Math.round(p * MODES[mode].mult); pts.push(p); total += p;
  }
  for (const r of rides) total += Math.round(RIDE_PTS * (r.ride ?? 0) * MODES[mode].mult);
  total += strays * Math.round(NEW_STRAY * MODES[mode].mult);
  return { total, streak, best, pts };
}
const RIDE_PTS = 150;
const NEW_COVER = 80;
const NEW_STRAY = 40;
function savedMode(): Mode { const m = localStorage.getItem('sb.mode'); if (m === 'rookie' || m === 'pro' || m === 'veteran') return m; return 'pro'; }
const GRADE_TXT: Record<string, string> = { perfect: 'ON THE MARK', good: 'CLOSE', early: 'EARLY', late: 'LATE', miss: 'MISSED', wrong: 'WRONG PROP' };

export default function App() {
  const eng = useRef<AudioEngine | null>(null);
  const show = useRef<Show | null>(null);
  const [phase, setPhase] = useState<'title' | 'calib' | 'loading' | 'live' | 'end'>('title');
  const [load, setLoad] = useState(0);
  const [epi, setEpi] = useState(() => { const q = Number(new URLSearchParams(location.search).get('ep')); if (q >= 1 && q <= EPISODES.length) return q - 1; const v = Number(localStorage.getItem('sb.ep')); return v >= 0 && v < EPISODES.length ? v : 0; });
  const ep = EPISODES[epi];
  const [rows, setRows] = useState<Row[]>(() => scriptRows(ep, savedMode() !== 'veteran'));
  const [air, setAir] = useState(false); const airAt = useRef(0);
  const [cur, setCur] = useState<string | null>(null);
  const [stamp, setStamp] = useState<{ txt: string; sub: string; grade: string; n: number } | null>(null);
  const [standby, setStandby] = useState(false);
  const [end, setEnd] = useState<Extract<ShowEvent, { t: 'end' }> | null>(null);
  const [scene, setScene] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const tick = useRef(0); const [, force] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null); const labels = useRef<HTMLDivElement>(null);
  const studio = useRef<Studio | null>(null); const [no3d, setNo3d] = useState(false);
  const spk = useRef(0);
  const [mode, setMode] = useState<Mode>(savedMode);
  const [showMode, setShowMode] = useState<Mode>(mode); // fixed for the show once it is on the air
  const assist = showMode === 'rookie'; const fuse = showMode !== 'veteran';
  const modeRef = useRef(showMode); modeRef.current = showMode;
  const resultsRef = useRef<CueResult[]>([]); const ridesRef = useRef<CueResult[]>([]); const lastRes = useRef(-9); const coverRef = useRef([0, 0]); const [againN, setAgainN] = useState(0);
  const [radio, setRadio] = useState(() => localStorage.getItem('sb.radio') === '1');
  useEffect(() => { eng.current?.setRadio(radio); localStorage.setItem('sb.radio', radio ? '1' : '0'); }, [radio]);
  // the director's cut for time (default) or every line of the 1936 script
  const [full, setFull] = useState(() => new URLSearchParams(location.search).has('full') || localStorage.getItem('sb.full') === '1');
  // the cue lights when its window opens (half a second before the mark), not when the show starts listening for it
  const cueAt = useRef({ open: 0, mark: 0 });
  const [dares, setDares] = useState<Dare[]>([]); const daresRef = useRef<Dare[]>([]); daresRef.current = dares;
  const seenRef = useRef<Set<string>>(new Set()); // every cover heard before this moment, all shows
  const strayRef = useRef(0); // stray noises this show that drew a reaction never heard before
  const [loadErr, setLoadErr] = useState('');

  const onEvent = useCallback((e: ShowEvent) => {
    const sb = (window as unknown as { __sb?: { log: unknown[] } }).__sb; if (sb) sb.log.push(e);
    const st = studio.current;
    if (st) {
      if (e.t === 'line') { if (e.kind === 'reaction') st.startle(); st.setSpeaker(e.who); st.now = () => eng.current?.now ?? 0; st.talk(e.who, e.id, e.at, e.m, e.text, e.words); if (e.kind !== 'script' && !e.id.startsWith('M_R')) { st.cover(e.at + e.dur); coverRef.current = [e.at, e.at + e.dur]; } const n = ++spk.current; const ms = (e.at + e.dur - (eng.current?.now ?? 0)) * 1000; setTimeout(() => { if (spk.current === n) st.setSpeaker(null); }, Math.max(0, ms)); }
      else if (e.t === 'cue') { const ms = (e.open - (eng.current?.now ?? 0)) * 1000; setTimeout(() => { if (cueAt.current.mark === e.mark && show.current?.pending) { if (modeRef.current !== 'veteran') st.setCue(true); if (modeRef.current === 'rookie') st.hint(e.expect === 'motor_stop' ? 'motor' : e.expect); } }, Math.max(0, ms)); }
      else if (e.t === 'result') { st.setCue(false); st.hint(null); if (e.r.grade === 'wrong') st.startle(); st.mood(e.r.grade === 'perfect' || e.r.grade === 'good' ? 'happy' : e.r.grade === 'early' || e.r.grade === 'late' ? 'calm' : 'despair'); }
      else if (e.t === 'sound') st.fire(e.action, { offHook: show.current?.offHook ?? false, motorOn: eng.current?.hasBed('motor') ?? false });
      else if (e.t === 'scene') st.setScene(e.id);
      else if (e.t === 'onair') st.setOnAir(true);
      else if (e.t === 'end') { st.setOnAir(false); st.setSpeaker(null); localStorage.setItem('sb.shows', String(Number(localStorage.getItem('sb.shows') || 0) + 1)); }
    }
    if (e.t === 'line' && e.kind === 'reaction' && e.id.startsWith('G_')) {
      // a stray noise drew a reaction nobody has heard before: that pays too
      const g = e.id.slice(0, e.id.lastIndexOf('_'));
      if (g !== 'G_again' && !seenRef.current.has(g)) { seenRef.current.add(g); strayRef.current++; setStamp({ txt: 'NEW COVER', sub: 'a stray noise they had not covered · +' + Math.round(NEW_STRAY * MODES[modeRef.current].mult), grade: 'dare', n: Date.now() }); }
    }
    if (e.t === 'line') {
      setRows(rs => {
        const i = e.kind === 'script' ? rs.findIndex(r => r.id === (e.row ?? e.id)) : -1;
        if (i >= 0) { const c = rs.slice(); c[i] = { ...c[i], text: e.text, at: e.at, dur: e.dur, words: e.words }; return c; }
        // ad-lib / reaction: insert after the current position
        const pos = rs.findIndex(r => r.key === cur);
        const row: Row = { key: e.id + ':' + e.at.toFixed(2), kind: e.kind === 'reaction' ? 'reaction' : 'adlib', who: e.who, text: e.text, id: e.id, at: e.at, dur: e.dur, words: e.words };
        const c = rs.slice(); const lastLive = Math.max(0, ...c.map((r, k) => (r.at !== undefined || r.result) ? k : 0)); const firstSpoken = c.findIndex(r => r.kind !== 'scene' && r.kind !== 'music'); c.splice(Math.max(pos, lastLive, firstSpoken - 1) + 1, 0, row); return c;
      });
      setCur(e.row ?? e.id);
    } else if (e.t === 'cue') {
      cueAt.current = { open: e.open, mark: e.mark }; setStandby(true);
      // a cue straight after another: the STAND BY sign flashes so the new cue is not taken for the last one
      if (e.open - lastRes.current < 1.6 && !e.pre) setTimeout(() => setAgainN(n => n + 1), Math.max(0, (e.open - (eng.current?.now ?? 0)) * 1000));
      // a branch cue is written into the script where the show has got to
      if (e.branch) setRows(rs => { if (rs.some(r => r.id === e.id && r.kind === 'cue')) return rs; const c = rs.slice(); const lastLive = Math.max(0, ...c.map((r, k) => (r.at !== undefined || r.result) ? k : 0)); c.splice(lastLive + 1, 0, { key: e.id, kind: 'cue', text: 'SOUND: (' + e.label + ')', id: e.id, prop: e.expect }); return c; });
      setCur(e.id);
    }
    else if (e.t === 'onair') { setAir(true); const a = eng.current; airAt.current = a?.now ?? 0; a?.play('sfx:onair', a.now + 0.02, { bus: a.room }); }
    else if (e.t === 'ride') {
      // the ride is written into the script under its cue, and its prop's key shows on the row
      setRows(rs => { const i = rs.findIndex(r => r.id === e.id && r.kind === 'cue'); const c = rs.slice(); c.splice(i >= 0 ? i + 1 : c.length, 0, { key: e.id + '~', kind: 'ride', text: 'SOUND: (' + e.label + ')', id: e.id + '~', prop: e.prop }); return c; });
    }
    else if (e.t === 'rideEnd') {
      ridesRef.current = [...ridesRef.current, e.r];
      setRows(rs => rs.map(r => r.id === e.r.id && r.kind === 'ride' ? { ...r, result: e.r } : r));
      const pts = Math.round(RIDE_PTS * (e.r.ride ?? 0) * MODES[modeRef.current].mult);
      setStamp({ txt: Math.round((e.r.ride ?? 0) * 100) + '% KEPT UP', sub: e.r.label.toLowerCase() + (pts ? ' · +' + pts : ''), grade: e.r.grade, n: Date.now() });
    }
    else if (e.t === 'result') {
      setStandby(false); lastRes.current = eng.current?.now ?? 0;
      setRows(rs => e.r.quiet ? rs : rs.map(r => r.id === e.r.id && r.kind === 'cue' ? { ...r, result: e.r } : r));
      if (e.r.pre) { setStamp({ txt: GRADE_TXT[e.r.grade], sub: 'rehearsal · not scored', grade: e.r.grade, n: Date.now() }); return; }
      if (e.r.quiet) return; // a pencilled sound left out: optional, not scored
      // a Veteran dare is met by its prop on any cue with a cover for it: it takes that cover's gag
      const dm = e.r.grade === 'wrong' && e.r.gag ? daresRef.current.find(d => !d.done && (d.gag === e.r.gag || (d.any && e.r.gag!.startsWith('W_') && e.r.gag!.slice(e.r.gag!.indexOf('_', 2) + 1) === d.prop))) : undefined;
      if (dm?.any) daresRef.current = daresRef.current.map(d => d === dm ? { ...d, gag: e.r.gag! } : d);
      const dared = !!dm;
      if (e.r.grade === 'wrong' && !dared && e.r.gag && (e.r.gag.startsWith('W_') || (e.r.gag.startsWith('G_') && e.r.gag !== 'G_again')) && !seenRef.current.has(e.r.gag)) e.r.fresh = true;
      if (e.r.gag) seenRef.current.add(e.r.gag);
      resultsRef.current = [...resultsRef.current, e.r];
      const t = tally(resultsRef.current, modeRef.current, new Set(daresRef.current.map(d => d.gag)), ridesRef.current);
      const pts = t.pts[t.pts.length - 1];
      const sub = (e.r.grade === 'wrong' ? (dared ? "dare pulled off · the cast covers" : e.r.fresh ? 'a cover you had not heard' : 'the cast covers for you') : e.r.grade === 'miss' ? 'dead air: the cast covers for you' : (e.r.dms! > 0 ? '+' : '') + e.r.dms + ' ms') + (pts ? ' · +' + pts : '') + (t.streak > 1 ? ' · streak ' + t.streak : '');
      setStamp({ txt: dared ? "DIRECTOR'S DARE" : e.r.fresh ? 'NEW COVER' : GRADE_TXT[e.r.grade], sub, grade: dared || e.r.fresh ? 'dare' : e.r.grade, n: Date.now() });
      if (e.r.gag) setDares(ds => ds.map(d => d.gag === e.r.gag || (dm && d.cue === dm.cue) ? { ...d, gag: e.r.gag!, done: true } : d));
    } else if (e.t === 'cut') setRows(rs => rs.map(r => r.id === e.id && r.kind === 'line' && r.at !== undefined ? { ...r, dur: Math.max(0, e.at - r.at), text: r.text.slice(0, (r.words ?? []).filter(w => w[0] < e.at - r.at!).at(-1)?.[3] ?? r.text.length) + ' —' } : r));
    else if (e.t === 'skip') setRows(rs => rs.map(r => r.id === e.id ? { ...r, cut: true } : r));
    else if (e.t === 'scene') setScene(e.title);
    else if (e.t === 'sound') { setFlash(e.action + ':' + Date.now()); }
    else if (e.t === 'end') { setEnd({ ...e, strays: strayRef.current }); setPhase('end'); }
  }, [cur]);
  const onRef = useRef(onEvent); onRef.current = onEvent;

  useEffect(() => {
    if (!canvas.current || !labels.current) return;
    prefetch(Show.audioKeys(EPISODES[epi]).map(k => k[1]));
    let s: Studio;
    // no WebGL: the show still runs, with the prop pad in place of the 3D table
    try { if (!hasWebGL()) throw new Error('WebGL is not available'); s = new Studio(canvas.current, labels.current, (a, ts) => pressRef.current(a, ts)); }
    catch (err) { console.warn('no 3D studio', err); setNo3d(true); requestAnimationFrame(() => requestAnimationFrame(ready)); return; }
    studio.current = s;
    (window as unknown as { __studio?: Studio }).__studio = s;
    const ro = new ResizeObserver(() => s.resize()); ro.observe(canvas.current);
    requestAnimationFrame(() => requestAnimationFrame(ready));
    return () => { ro.disconnect(); s.dispose(); studio.current = null; };
  }, []);
  useEffect(() => { let raf = 0, last = performance.now(); const f = (t: number) => { tick.current++; if (FPS) { fpsRing.current.push(t - last); if (fpsRing.current.length > 120) fpsRing.current.shift(); } last = t;
    // even the lightest 3D tier is under 10 fps (an old CPU drawing in software): fall back to the prop pad, the show keeps its clock
    const s3 = studio.current; if (s3?.tooSlow) { console.warn('3D too slow on this machine: prop pad instead'); s3.dispose(); studio.current = null; setNo3d(true); }
    force(tick.current); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, []);
  const fpsRing = useRef<number[]>([]);
  useEffect(() => { const sc = scroller.current, el = sc?.querySelector('.now') as HTMLElement | null; if (!sc || !el) return; const top = sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - sc.clientHeight / 2 + el.offsetHeight / 2; sc.scrollTo({ top: Math.max(0, top), behavior: Math.abs(top - sc.scrollTop) > sc.clientHeight * 0.6 ? 'auto' : 'smooth' }); }, [cur]);

  const [coarseDev] = useState(() => matchMedia('(pointer: coarse)').matches || /[?&]pad=1/.test(location.search));
  const coarse = coarseDev || no3d;
  const [paused, setPaused] = useState(false); const pausedRef = useRef(false); pausedRef.current = paused;
  function togglePause() { const a = eng.current; if (!a) return; const p = !pausedRef.current; pausedRef.current = p; setPaused(p); if (p) void a.ctx.suspend(); else void a.ctx.resume(); }
  // the browser's Back button during a show pauses it instead of leaving
  useEffect(() => { if (phase !== 'live') return; history.pushState({ sb: 1 }, ''); const f = () => { if (!pausedRef.current) togglePause(); history.pushState({ sb: 1 }, ''); }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, [phase]); // eslint-disable-line
  const press = useCallback((act: Action, stamp: number) => { if (pausedRef.current) return; show.current?.press(act, stamp); }, []);
  const pressRef = useRef(press); pressRef.current = press;
  // the HUD, the prop names and the script grow with a big window (1 up to 1366x900, then with the height, at most 1.6x)
  useEffect(() => { const f = () => document.documentElement.style.setProperty('--k', String(Math.max(1, Math.min(1.6, innerHeight / 900, innerWidth / 1500)).toFixed(3))); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'r' && (phase === 'live' || phase === 'end')) { setRadio(r => !r); return; }
      if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && phase === 'live') { e.preventDefault(); togglePause(); return; }
      if (pausedRef.current) return;
      if (e.key === ' ' && phase === 'live') { e.preventDefault(); show.current?.hurry(); return; }
      if (e.key === 'Enter' && phase === 'title' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); start(); return; }
      const p = PROP_BY_KEY.get(e.key.toLowerCase());
      if (p && phase === 'live') { e.preventDefault(); press(p.id, e.timeStamp); }
    };
    window.addEventListener('keydown', kd); return () => window.removeEventListener('keydown', kd);
  }, [phase, press]); // eslint-disable-line

  function engine() { if (!eng.current) { eng.current = new AudioEngine(); eng.current.offsetMs = savedOffset(); eng.current.setRadio(radio); bindAudio(eng.current); } return eng.current; }
  const starting = useRef(false);
  async function start(i = epi) {
    // two presses of Go in the same moment start one show
    if (starting.current) return; starting.current = true; setTimeout(() => { starting.current = false; }, 600);
    // leave the old show's paper first, so it is never re-read as the new episode's
    show.current?.stop(); setEnd(null); setPhase('loading'); setLoadErr('');
    const e = EPISODES[i]; setEpi(i); localStorage.setItem('sb.ep', String(i));
    const a = engine(); await a.resume();
    const keys = Show.audioKeys(e); let n = 0;
    const get = async (k: string, u: string) => { for (let tries = 0; ; tries++) { try { await a.load(k, u); return; } catch (err) { if (tries >= 2) throw err; await new Promise(r => setTimeout(r, 800 * (tries + 1))); } } };
    try { await Promise.all(keys.map(([k, u]) => get(k, u).then(() => setLoad(++n / keys.length)))); }
    catch { setLoadErr('Some of the show\'s sound did not arrive. Check the connection and try again.'); return; }
    const dd = pickDares(e, seenAdlibs(e), mode); setDares(dd); daresRef.current = dd; seenRef.current = seenAdlibs(e); strayRef.current = 0; resultsRef.current = []; ridesRef.current = []; lastRes.current = -9; setShowMode(mode); modeRef.current = mode;
    if (mode === 'veteran') a.play('sfx:onair', a.now + 0.05, { bus: a.room });
    const rehearse = mode !== 'veteran';
    setRows(scriptRows(e, rehearse, full)); setAir(!rehearse); setEnd(null); setStamp(null); setScene(''); setPaused(false); pausedRef.current = false;
    const s = new Show(a, ev => onRef.current(ev), e, { rehearse, full }); show.current = s;
    if (location.search.includes('test=1')) (window as unknown as { __sb: unknown }).__sb = { show: s, eng: a, studio: studio.current, log: [] as unknown[] };
    track('show_start', { step: 1, mode: e.id, difficulty: mode });
    setPhase('live'); studio.current?.setOnAir(!rehearse); studio.current?.setScene(e.steps[0].id);
    s.run();
  }
  function again(i = epi) { start(i); }
  function leave() { show.current?.stop(); show.current = null; pausedRef.current = false; setPaused(false); void eng.current?.ctx.resume(); studio.current?.setOnAir(false); studio.current?.setSpeaker(null); setEnd(null); setStamp(null); setPhase('title'); }
  async function calibrate() { const a = engine(); await a.resume(); setPhase('calib'); }

  const now = eng.current?.now ?? 0;
  return (
    <div className={'app phase-' + phase + (coarse ? ' coarse' : '') + (studio.current && !no3d ? ' has3d' : '') + ' m-' + showMode + (radio && (phase === 'live' || phase === 'end') ? ' radio' : '') + (phase === 'live' && now > coverRef.current[0] - 0.3 && now < coverRef.current[1] ? ' covering' : '')}>
      <canvas className="gl" ref={canvas} style={no3d ? { filter: 'brightness(.4) saturate(.5)' } : undefined} />
      {studio.current && !no3d && studio.current.fxLevel < 0 && <div className="vig" />}
      {FPS && <div className="fpsbox">{fpsText(fpsRing.current, studio.current, no3d)}</div>}
      <div className={'labels' + (phase === 'live' || phase === 'end' ? '' : ' hide')} ref={labels} />
      {coarse && phase === 'live' && <div className="pad">{PROPS.map(p => <button key={p.id} data-prop={p.id} className={'pk' + (p.decoy && !ep.steps.some(s => s.k === 'cue' && !s.pre && !s.flag && s.prop === p.id) ? ' decoy' : '')} onPointerDown={e => { e.preventDefault(); press(p.id, e.timeStamp); }}><kbd>{p.key.toUpperCase()}</kbd>{p.tag}</button>)}</div>}
      {phase === 'title' && (
        <div className="title">
          <div className="onair off">ON AIR</div>
          <h1>Live from Studio B</h1>
          <p className="tag">Chicago, 1936. Real NBC radio scripts. You are the sound man.</p>
          <div className="eps">{EPISODES.map((e, i) => <button key={e.id} className={'ep' + (i === epi ? ' on' : '')} onClick={() => { setEpi(i); localStorage.setItem('sb.ep', String(i)); }}><b>Episode {i + 1}: {e.title}</b><span>NBC, {e.aired}</span></button>)}</div>
          <div className="modes">{(Object.keys(MODES) as Mode[]).map(m => <button key={m} className={'md' + (m === mode ? ' on' : '')} onClick={() => { setMode(m); localStorage.setItem('sb.mode', m); }}><b>{MODES[m].name} <i>×{MODES[m].mult}</i></b><span>{MODES[m].say}</span></button>)}</div>
          <button className="link cutpick" onClick={() => { const v = !full; setFull(v); localStorage.setItem('sb.full', v ? '1' : '0'); }}>{full ? 'Every line of the 1936 script · switch to the cut for time' : 'Slow stretches cut for time (' + ep.steps.filter(s => s.k === 'line' && s.cut).length + ' lines pencilled out) · switch to every line'}</button>
          <button className="go" onClick={() => start()}>Go on the air<small>Episode {epi + 1} · {MODES[mode].name}</small></button>
          <button className="link" onClick={calibrate}>Sound late on your speakers or headphones? Calibrate ({savedOffset() > 0 ? '+' : ''}{savedOffset()} ms)</button>
          <p className="small">Sound on. Keys or clicks fire the props. Hit the marks, or find the covers: a wrong prop or a stray noise the cast has never covered for pays too.</p>
          <p className="small rotate">Best played sideways: turn your phone.</p>
        </div>
      )}
      {phase === 'calib' && eng.current && <Calib eng={eng.current} onDone={() => setPhase('title')} />}
      {phase === 'loading' && <div className="title">{loadErr ? <><p>{loadErr}</p><button className="go" onClick={() => start()}>Try again</button><button className="link" onClick={() => setPhase('title')}>Back</button></> : <p>Warming up the tubes… {Math.round(load * 100)}%</p>}</div>}
      {(phase === 'live' || phase === 'end') && (
        <div className="stage">
          <div className={'onair ' + (phase === 'live' && air ? 'on' : 'off')}>ON AIR</div>
          {radio && <div className="radiodial"><i />Listening at home · Chicago, 1936</div>}
          <div key={'sb' + againN} className={'standby ' + (standby && showMode !== 'veteran' && now >= cueAt.current.open ? 'lit' : '') + (againN && showMode !== 'veteran' ? ' again' : '')}>STAND BY{fuse && standby && now >= cueAt.current.open && <i className="fuse" style={{ width: Math.min(100, (now - cueAt.current.open) / (cueAt.current.mark - cueAt.current.open) * 100) + '%' }} />}</div>
          {phase === 'live' && dares.length > 0 && <div className={'dares' + (air && now - airAt.current > 15 ? ' mini' : '')} title="Director's dares"><b>Director's dares <em>{dares.filter(d => d.done).length}/{dares.length}</em></b><span>optional: the cast will cover</span>{dares.map(d => <p key={d.gag} className={d.done ? 'done' : ''}>{d.done ? '✓' : '☐'} {d.text}</p>)}</div>}
          <div className="scene">{scene}</div>
          {phase === 'live' && (show.current?.rides.length ?? 0) > 0 && <div className="rides">{show.current!.rides.map(r => <div key={r.id} className={'ride' + (r.e < 0.3 && now > r.grace ? ' low' : '')}><span>{showMode === 'veteran' ? 'KEEP IT GOING' : r.label}</span>{showMode !== 'pro' && <kbd>{PROP_BY_ID.get(r.prop as PropId)?.key.toUpperCase()}</kbd>}<em><i style={{ width: Math.round(Math.min(1, r.e) * 100) + '%' }} /></em><small>tap to keep it going</small></div>)}</div>}
          <div className="toggles">
            <div className="tgrow"><button className="tg" onClick={togglePause}>Pause (P)</button>
            {phase === 'live' && <button className="tg" onClick={() => show.current?.hurry()} title="The director signals the actor to drop the rest of the line">Cut to the cue (Space)</button>}</div>
            <button className={'tg' + (radio ? ' on' : '')} onClick={() => setRadio(r => !r)} title="Hear the show as listeners at home did">{radio ? 'Hearing: the radio at home' : 'Hearing: the studio'}</button>
            {phase === 'live' && !NOTALLY && (() => { const t = tally(resultsRef.current, showMode, new Set(dares.map(d => d.gag)), ridesRef.current, strayRef.current); return <div className="tally"><span className="md-tag">{MODES[showMode].name} ×{MODES[showMode].mult}</span><b key={t.total} className="pts">{t.total.toLocaleString('en-US')}</b>{t.streak > 1 && <span className="streak">streak {t.streak} · +{Math.min(t.streak - 1, 5) * 10}%</span>}</div>; })()}
          </div>
          <div className="script" ref={scroller}>
            <div className="sheet">
              <div className="head">{ep.series.toUpperCase()} · {(ep.aired ?? String(ep.year)).toUpperCase()}</div>
              {rows.map(r => {
                const live = r.at !== undefined && now >= r.at && now < r.at + (r.dur ?? 0);
                const isNow = r.id === cur && (r.kind !== 'cue' || !!r.result || (showMode !== 'veteran' && now >= cueAt.current.open));
                if (r.kind === 'scene') return <div key={r.key} className="r scene-h">{r.text}</div>;
                if (r.kind === 'music') return <div key={r.key} className="r music">MUSIC</div>;
                if (r.kind === 'ride') return <div key={r.key} className={'r cue ride ' + (r.result ? 'g-' + r.result.grade : 'now')}>{r.text}{!r.result && r.prop && <kbd className="hintk">{showMode === 'pro' ? 'tap' : PROP_BY_ID.get(r.prop as PropId)?.key.toUpperCase() + ' · tap'}</kbd>}{r.result && <span className="mark">{Math.round((r.result.ride ?? 0) * 100)}% KEPT UP</span>}</div>;
                if (r.kind === 'cue') return <div key={r.key} className={'r cue ' + (r.pencil ? 'pencil ' : '') + (isNow ? 'now ' : '') + (r.result ? 'g-' + r.result.grade : '') + (showMode === 'veteran' && !r.result && !r.pencil ? ' hid' : '')}>{showMode === 'veteran' && !r.result && !r.pencil ? 'SOUND: ( · · · )' : r.text}{assist && !r.result && r.prop && <kbd className="hintk">{PROP_BY_ID.get(r.prop === 'motor_stop' ? 'motor' : r.prop)?.key.toUpperCase()}</kbd>}{!r.result && showMode !== 'veteran' && dares.filter(d => d.cue === r.id && !d.done).map(d => <kbd key={d.gag} className="hintk dare" title={"Director's dare: " + d.text}>{PROP_BY_ID.get(d.prop)?.key.toUpperCase()}?</kbd>)}{r.result && <span className="mark">{GRADE_TXT[r.result.grade]}</span>}</div>;
                return (
                  <div key={r.key} className={'r line ' + r.kind + (r.cut ? ' cut' : '') + (isNow ? ' now' : '') + (r.at !== undefined && now > r.at + (r.dur ?? 0) ? ' past' : '')}>
                    <span className="who">{r.who}:</span>{r.dir && <span className="dir"> ({r.dir})</span>} {live && r.words ? words(r.text, r.words, now - r.at!) : r.text}
                  </div>
                );
              })}
            </div>
          </div>
          {paused && <div className="paused" onClick={togglePause}><b>PAUSED</b><span>Press P or Esc, or tap, to go back on the air</span><button className="link" onClick={ev => { ev.stopPropagation(); leave(); }}>Leave the show (back to the title)</button></div>}
          {stamp && <div key={stamp.n} className={'stamp g-' + stamp.grade}><b>{stamp.txt}</b><span>{stamp.sub}</span></div>}
          {phase === 'end' && end && <EndCard key={end.ep + end.results.length + end.gags.join()} end={end} ep={EPISODES.find(x => x.id === end.ep) ?? ep} dares={dares} mode={showMode} next={epi + 1 < EPISODES.length ? epi + 1 : null} onAgain={again} />}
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
    const kd = (e: KeyboardEvent) => { if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); tap(e.timeStamp); };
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
      <p>Two low count-in clicks, then tap any key, or the screen, on each of the {N - 2} high clicks.</p>
      <div className="dots">{Array.from({ length: N }, (_, i) => <span key={i} className={(i < 2 ? 'lead ' : '') + (i < n ? 'on' : '')} />)}</div>
      {done && (ok
        ? <><p>Your presses land <b>{med > 0 ? '+' : ''}{med} ms</b> from the clicks ({taps.length} taps).</p><button className="go" onClick={() => save(med)}>Use {med > 0 ? '+' : ''}{med} ms</button></>
        : <p>Only {taps.length} taps heard. <button className="link" onClick={() => location.reload()}>Try again</button></p>)}
      <button className="link" onClick={() => { eng.offsetMs = prev.current; onDone(); }}>Back</button>
      {done && <button className="link" onClick={() => save(0)}>Reset to 0 ms</button>}
    </div>
  );
}

/** film takes cut between runs: ?notally hides the running score so it never jumps between shots (the paper still prints it) */
const NOTALLY = new URLSearchParams(location.search).has('notally');
/** ?fps: a frame-time readout for judges and testers (frame rate, slowest 1% of frames, GPU, quality tier, drawing size) */
const FPS = new URLSearchParams(location.search).has('fps');
function fpsText(ring: number[], s: Studio | null, no3d: boolean) {
  if (ring.length < 10) return 'measuring…';
  const a = [...ring].sort((x, y) => x - y), mean = ring.reduce((x, y) => x + y, 0) / ring.length;
  const tier = no3d ? '2D pad (no 3D)' : s ? (s.software ? 'software GPU, ' : '') + 'tier ' + ({ '-2': 'lightest at 0.55x', '-1': 'lightest', '0': 'no shadows', '1': 'no bloom', '2': 'full' } as Record<string, string>)[String(s.fxLevel)] : '';
  return (1000 / mean).toFixed(0) + ' fps · 99% of frames ≤ ' + a[Math.floor(0.99 * (a.length - 1))].toFixed(1) + ' ms · ' + (s ? s.gpu.replace(/^ANGLE \((.*)\)$/, '$1').replace(/\s*\(0x[0-9a-f]+\)/gi, '').slice(0, 70) + ' · ' : '') + tier + (s ? ' · ' + s.r.domElement.width + '×' + s.r.domElement.height : '');
}
const adlibKey = (ep: Episode) => ep.id === 'ep1' ? 'sb.adlibs' : 'sb.adlibs.' + ep.id;
function seenAdlibs(ep: Episode): Set<string> { const ok = new Set(gagsOf(ep)); try { return new Set((JSON.parse(localStorage.getItem(adlibKey(ep)) || '[]') as string[]).filter(g => ok.has(g))); } catch { return new Set(); } }

/** Director's dares: three wrong props to try tonight, story-changing covers not yet heard first. */
/** any: a Veteran dare, met by this prop on whichever cue has a cover for it (Veteran hides the cues, so a dare never says where) */
type Dare = { gag: string; cue: string; prop: PropId; text: string; done?: boolean; any?: boolean };
function pickDares(ep: Episode, seen: Set<string>, mode: Mode = 'pro'): Dare[] {
  const all: (Dare & { w: number })[] = [];
  const vet = mode === 'veteran';
  for (const s of ep.steps) { if (s.k === 'cue' && !s.pre && !s.flag) for (const [p, said] of Object.entries(s.wrong ?? {})) {
    const gag = 'W_' + s.id + '_' + p;
    // Veteran hides the cues, so its dares name only a prop: any cue where the cast has a cover for it
    const tag = PROP_BY_ID.get(p as PropId)?.tag ?? p;
    if (vet) all.push({ gag: 'any:' + p, cue: 'any:' + p, prop: p as PropId, any: true, text: tag + ' on a cue, by ear: find one the cast covers', w: Math.random() });
    else all.push({ gag, cue: s.id, prop: p as PropId, text: tag + ' on ' + s.label, w: (seen.has(gag) ? 0 : 2) + (said.flag ? 1 : 0) + Math.random() });
  } }
  all.sort((a, b) => b.w - a.w);
  const out: Dare[] = []; const cues = new Set<string>(), props = new Set<string>();
  // three different cues and three different props
  for (const d of all) { if (cues.has(d.cue) || props.has(d.prop)) continue; cues.add(d.cue); props.add(d.prop); out.push({ gag: d.gag, cue: d.cue, prop: d.prop, text: d.text, any: d.any }); if (out.length === 3) break; }
  return out;
}
function bestShows(ep: Episode, score?: number): { score: number; me: boolean }[] {
  const k = 'sb.best.' + ep.id; let b: number[] = []; try { b = JSON.parse(localStorage.getItem(k) || '[]'); } catch { /* none */ }
  if (score !== undefined) { b = [...b, score].sort((x, y) => y - x).slice(0, 5); localStorage.setItem(k, JSON.stringify(b)); }
  let marked = false; return b.map(s => { const me = !marked && s === score; if (me) marked = true; return { score: s, me }; });
}

const HEADS: Record<string, Record<'flawless' | 'cow' | 'horse' | 'storm', [string, string]>> = {
  ep1: {
    flawless: ['SOUND MAN FLAWLESS IN FOREST RANGERS BROADCAST', 'Every bell, door and siren on the mark; listeners could smell the smoke.'],
    cow: ['MYSTERY COW STEALS RANGER SHOW', 'Cast gamely explains livestock in the kitchen, the fire truck and the climax.'],
    horse: ['RANGERS TRADE FIRE TRUCK FOR HORSE, ON AIR', 'Hoofbeats where the motor should be; the cast rode it out.'],
    storm: ['THUNDERSTORM ROLLS THROUGH STUDIO B', 'Weather nobody wrote in; the actors improvised umbrellas.'],
  },
  ep2: {
    flawless: ['SOUND MAN FLAWLESS AS RANGERS TRAIL LOST MINE', 'Every knock, door, brake and hoofbeat on the mark.'],
    cow: ['COW FOLLOWS MINING ENGINEER TO BONANZA BASIN', 'From the station door to the runaway car, the cast kept explaining the cow.'],
    horse: ['MINING ENGINEER\'S CAR TURNS INTO HORSE, ON AIR', 'Hoofbeats where the motor should be; the cast rode it out.'],
    storm: ['STORM HITS THE ROAD TO BONANZA BASIN', 'Thunder nobody wrote in; Dolly got her ears wet.'],
  },
};
function review(end: Extract<ShowEvent, { t: 'end' }>, ep: Episode) {
  const H = HEADS[ep.id] ?? HEADS.ep1;
  const R = end.results; const c = (g: string) => R.filter(r => r.grade === g).length;
  const perfect = c('perfect'), good = c('good'), miss = c('miss'), wrong = c('wrong'), off = c('early') + c('late');
  const flagged = (f: string, lines: string[]) => end.gags.some(g => g.includes(f) || lines.includes(g) || g.endsWith('_' + f));
  const cow = flagged('cowbell', ['F01', 'KF02', 'cow']);
  const horse = ep.id === 'ep1' ? flagged('coconuts', ['F03']) : end.gags.some(g => g.startsWith('W_') && g.includes('coconuts') || g === 'KF03');
  const storm = flagged('thunder', ['F02', 'KF01']);
  let head: string, deck: string;
  const big = R.length >= 20; // a short show needs fewer slips to make the papers
  const nb = [cow, horse, storm].filter(Boolean).length;
  if (perfect + good === R.length && perfect >= R.length - 3) [head, deck] = H.flawless;
  else if (nb === 3 && wrong >= 3) { head = ep.id === 'ep2' ? 'COW, HORSE AND THUNDERSTORM ON THE LOST MINE TRAIL' : 'COW, HORSE AND THUNDERSTORM: RANGER SHOW GOES WILD'; deck = 'Listeners report livestock, weather and a confused announcer; the cast never broke.'; }
  else if (nb === 2 && wrong >= 2) { const w = [cow && 'COW', horse && 'HORSE', storm && 'STORM'].filter(Boolean) as string[]; head = w[0] + ' AND ' + w[1] + (ep.id === 'ep2' ? ' HIT THE ROAD TO BONANZA BASIN' : ' TAKE OVER RANGER SHOW'); deck = 'Two stories nobody wrote ran into each other on the air, and the actors kept both going.'; }
  else if (cow && wrong >= (big ? 3 : 1)) [head, deck] = H.cow;
  else if (horse && wrong >= (big ? 2 : 1)) [head, deck] = H.horse;
  else if (storm && wrong >= (big ? 2 : 1)) [head, deck] = H.storm;
  else if (miss >= R.length / 2) { head = 'DEAD AIR ON NBC: CAST CARRIES SILENT SHOW'; deck = 'Actors spoke the sound effects themselves. Sponsor not amused.'; }
  else if (perfect + good >= R.length * 0.75) { head = ep.id === 'ep2' ? 'CRISP EFFECTS ON THE TRAIL OF THE LOST MINE' : 'CRISP EFFECTS LIFT FOREST RANGERS'; deck = miss + wrong === 0 ? 'Not a cue missed, not a prop wrong; a few landed a hair off the mark.' : 'A steady hand at the sound table, with a slip or two.'; }
  else if (perfect + good === 0) { head = 'SOUND MAN PLAYS HIS OWN SHOW ON NBC'; deck = 'Not one cue as written; the cast covered for every sound.'; }
  else { head = 'LIVELY, IF LOOSE, NIGHT AT STUDIO B'; deck = 'Some cues landed, some wandered; the actors covered.'; }
  return { head, deck, perfect, good, miss, wrong, off };
}

function EndCard({ end, ep, dares, mode, next, onAgain }: { end: Extract<ShowEvent, { t: 'end' }>; ep: Episode; dares: Dare[]; mode: Mode; next: number | null; onAgain: (i?: number) => void }) {
  const ALL_GAGS = gagsOf(ep);
  const [all] = useState(() => { const s = seenAdlibs(ep); const before = s.size; for (const g of end.gags) s.add(g); localStorage.setItem(adlibKey(ep), JSON.stringify([...s])); return { total: s.size, fresh: s.size - before }; });
  const v = review(end, ep);
  const T = tally(end.results, mode, new Set(dares.map(d => d.gag)), end.rides ?? [], end.strays ?? 0); const score = T.total;
  const [mine] = useState(() => bestShows(ep, score));
  const [book, setBook] = useState(false);
  const daresDone = dares.filter(d => end.gags.includes(d.gag)).length;
  const [board, setBoard] = useState<{ name: string; score: number; me: boolean }[] | null>(null);
  useEffect(() => {
    const acc = end.results.length ? (v.perfect + v.good) / end.results.length : 0;
    track('show_end', { score, result: v.head.slice(0, 40), step: all.total, mode: ep.id, difficulty: mode });
    submitScore(ep.id, score, all.total, { accuracy: Math.round(acc * 1000) / 1000 }).then(setBoard).catch(() => {});
  }, []); // eslint-disable-line
  const timed = end.results.filter(r => r.dms !== undefined && r.grade !== 'wrong');
  const mean = timed.length ? Math.round(timed.reduce((a, r) => a + Math.abs(r.dms!), 0) / timed.length) : 0;
  return (
    <div className={'end paper' + (book ? ' booking' : '')}>
      <div className="mast">RADIO DIGEST <span>Chicago · {ep.aired ?? ep.year}</span></div>
      <h2>{v.head}</h2>
      <p className="deck">{v.deck}</p>
      <div className="cols">
        <p><b>{v.perfect}</b> on the mark · <b>{v.good}</b> close · <b>{v.off}</b> early or late</p>
        <p><b>{v.miss}</b> missed · <b>{v.wrong}</b> wrong prop{v.wrong === 1 ? '' : 's'} · <b>{end.noises}</b> stray noise{end.noises === 1 ? '' : 's'}</p>
        {timed.length > 0 && <p>Mean {mean} ms off the mark</p>}
        {(end.rides ?? []).length > 0 && <p>Kept going: {end.rides.map(r => r.label.toLowerCase().replace(/ under.*| until.*/, '').replace(/^keep the /, '') + ' ' + Math.round((r.ride ?? 0) * 100) + '%').join(' · ')}</p>}
        <p className="score">Show score <b>{score.toLocaleString('en-US')}</b> · {MODES[mode].name} ×{MODES[mode].mult} · best streak {T.best}</p>
        {dares.length > 0 && <p>Director's dares: <b>{daresDone}</b> of {dares.length}</p>}
        {(end.results.some(r => r.fresh) || (end.strays ?? 0) > 0) && <p>New covers found: <b>{end.results.filter(r => r.fresh).length + (end.strays ?? 0)}</b></p>}
        <p className="adl">Ad-libs heard tonight: <b>{end.gags.length}</b>{all.fresh > 0 && <> ({all.fresh} new)</>}<br />Ad-libs found in “{ep.title}”, all shows: <b>{all.total}</b> of {ALL_GAGS.length}</p>
      </div>
      {board && board.length > 0 ? <ol className="board">{board.map((b, i) => <li key={i} className={b.me ? 'me' : ''}>{b.name} <span>{b.score}</span></li>)}</ol>
        : mine.length > 1 && <><p className="bhd">Your best shows of “{ep.title}”</p><ol className="board">{mine.map((b, i) => <li key={i} className={b.me ? 'me' : ''}>{b.me ? 'Tonight' : 'An earlier show'} <span>{b.score}</span></li>)}</ol></>}
      {book && <AdlibBook ep={ep} />}
      <p className="hint">{all.total < ALL_GAGS.length ? 'Miss a cue, or reach for the wrong prop, and the cast covers in a new way. Some covers change the rest of the story.' : 'You have heard every ad-lib in the show.'}</p>
      <div className="endbtns"><button className="link" onClick={() => setBook(b => !b)}>{book ? 'Close the ad-lib book' : 'Ad-lib book'}</button><button className={next !== null ? 'link' : 'go'} onClick={() => onAgain()}>Do it again</button>{next !== null && <button className="go" onClick={() => onAgain(next)}>Next week's show: Episode {next + 1}</button>}</div>
    </div>
  );
}

/** Every cue and the covers found for it so far; unfound ones are a question mark. */
function AdlibBook({ ep }: { ep: Episode }) {
  const seen = seenAdlibs(ep);
  const cues = (ep.steps.filter(s => s.k === 'cue' && !s.pre) as Extract<Episode['steps'][number], { k: 'cue' }>[]).filter(s => s.miss || s.wrong);
  const story = gagsOf(ep).filter(g => !g.startsWith('M_') && !g.startsWith('W_') && !g.startsWith('G_') && !g.startsWith('R_'));
  const died = gagsOf(ep).filter(g => g.startsWith('R_'));
  const stray = gagsOf(ep).filter(g => g.startsWith('G_'));
  return (
    <div className="book">
      <p><b>Story lines that only play after a wrong prop</b> {story.filter(g => seen.has(g)).length} of {story.length}</p>
      <p><b>Covers for a sound let die under a scene</b> {died.filter(g => seen.has(g)).length} of {died.length}</p>
      <p><b>Reactions to stray noises and props with no cover of their own</b> {stray.filter(g => seen.has(g)).length} of {stray.length}</p>
      <p className="bhint">Every cue with a cover to find, {cues.length} in all (scroll; pencilled cues with no cover are left out):</p>
      {cues.map(s => (
        <p key={s.id}><b>{s.label}</b> {[...(s.miss ? [['M_' + s.id, 'missed']] : []), ...Object.keys(s.wrong ?? {}).map(p => ['W_' + s.id + '_' + p, PROP_BY_ID.get(p as PropId)?.tag ?? p])].map(([g, name]) => <span key={g} className={seen.has(g) ? 'got' : 'q'}>{seen.has(g) ? name : '?'}</span>)}</p>
      ))}
    </div>
  );
}
