"""Every number the README, the game page and the film may state. Writes numbers.json. Run: python3 -I tools/make_numbers.py [baseline.json]
Needs ffmpeg. Reads script/, public/audio/, data/harness/*.json (play-harness summaries, copied from test-out/<run>/summary.json)."""
import json, os, sys, glob, re, subprocess, random, statistics as st
gen = json.load(open('script/generic.json'))
EPS = [json.load(open(f)) for f in sorted(glob.glob('script/episode*.json'))]
PROPS = re.findall(r"\{ id: '(\w+)'", open('src/props.ts').read())
def gag_ids(ep):
    steps = [s for s in ep['steps'] if not s.get('pre')]; cues = [s for s in steps if s['k'] == 'cue']
    gags = set()
    for s in cues:
        if s.get('miss'): gags.add('M_' + s['id'])
        for p in (s.get('wrong') or {}): gags.add('W_%s_%s' % (s['id'], p))
        if (s.get('ride') or {}).get('drop'): gags.add('R_' + s['id'])
    for p in gen: gags.add('G_' + p)
    for s in steps:
        if s['k'] == 'flagline': gags.add(s['id'])
        if s['k'] in ('line', 'flagline'):
            for f in (s.get('alt') or {}): gags.add(s['id'] + '_' + f)
    return gags
def ep_stats(ep):
    # the director's rehearsal is not part of the show; branch cues join it only when a story flag is on
    steps = [s for s in ep['steps'] if not s.get('pre')]; allcues = [s for s in steps if s['k'] == 'cue']; cues = [s for s in allcues if not s.get('flag') and not s.get('pencil')]; gags = gag_ids(ep)
    pencil = [s for s in allcues if s.get('pencil')]; rides = [s for s in allcues if s.get('ride')]
    bcues = [s for s in allcues if s.get('flag')]
    flags = sorted({w.get('flag') for s in cues for w in (s.get('wrong') or {}).values() if w.get('flag')})
    branches = len([s for s in steps if s['k'] == 'flagline']) + sum(len(s.get('alt') or {}) for s in steps if s['k'] in ('line', 'flagline'))
    return {'id': ep['id'], 'title': ep['title'], 'aired': ep.get('aired'), 'series': ep['series'], 'year': ep['year'], 'source': ep['source']['url'], 'broadcast': ep['source'].get('broadcast'),
            'cues': len(cues), 'script_lines': len([s for s in steps if s['k'] == 'line']), 'lines_cut_for_time': len([s for s in steps if s['k'] == 'line' and s.get('cut')]), 'lines_trimmed_for_time': len([s for s in steps if s['k'] == 'line' and s.get('keep') and not s.get('cut')]), 'script_words': sum(len(s['text'].split()) for s in steps if s['k'] == 'line'),
            'pencil_cues': len(pencil), 'pencil_cue_props': sorted({s['prop'] for s in pencil}), 'rides': len(rides), 'rides_main': len([s for s in rides if not s.get('flag')]), 'rides_branch': len([s for s in rides if s.get('flag')]), 'stacked_branch_lines': sum(1 for s in steps for f in (s.get('alt') or {}) if '-' in f),
            'branch_cues': len(bcues), 'branch_cue_props': sorted({s['prop'] for s in bcues}), 'branch_ride_props': sorted({(s['ride'].get('prop') or s['prop']) for s in rides if s.get('flag')}), 'rehearsal_cues': len([s for s in ep['steps'] if s.get('pre') and s['k'] == 'cue']),
            'adlibs_total': len(gags), 'adlibs_by_kind': {'miss_covers': len(cues), 'pencil_cue_covers': len([s for s in pencil if s.get('miss')]), 'ride_drop_covers': len([s for s in rides if (s['ride'] or {}).get('drop')]), 'branch_cue_covers': len(bcues), 'wrong_prop_covers': sum(len(s.get('wrong') or {}) for s in cues), 'stray_noise_reactions': len(gen), 'story_branches': branches},
            'branch_flags': flags, 'props_cued': sorted({('motor' if s['prop'] in ('motor_stop',) else s['prop']) for s in cues}), 'props_cued_with_pencil': sorted({('motor' if s['prop'] in ('motor_stop',) else s['prop']) for s in cues + pencil}),
            'cast': sorted({s['who'] for s in steps if s.get('who')} | {w['who'] for s in allcues for w in ([s['miss']] if s.get('miss') else []) + list((s.get('wrong') or {}).values())})}
E = [ep_stats(e) for e in EPS]
cued_any = set(p for e in E for p in e['props_cued'])
pencil_any = {p for e in E for p in e['pencil_cue_props']}
branch_any = {p for e in E for p in e['branch_cue_props'] + e['branch_ride_props']}
# --- timestamps: with vs without ElevenLabs character timing ---
def speech_bounds(mp3):
    """Speech start/end from the loudness envelope: 10 ms RMS frames, edges where the level crosses peak - 35 dB."""
    import array, math
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
    a = array.array('h'); a.frombytes(raw); F = 160
    db = []
    for i in range(0, len(a) - F, F):
        s = sum(x * x for x in a[i:i + F]) / F; db.append(10 * math.log10(s + 1e-9))
    pk = max(db); on = [i for i, v in enumerate(db) if v > pk - 35]
    ends = {th: ([i for i, v in enumerate(db) if v > pk - th][-1] + 1) * 0.01 for th in (20, 25, 30, 35, 40, 45, 50)}
    return on[0] * 0.01, (on[-1] + 1) * 0.01, len(a) / 16000, ends
STT = json.load(open('script/stt_scribe.json'))  # ElevenLabs Scribe word times, an independent ear
rows = []
for f in sorted(glob.glob('script/align/*.json')):
    a = json.load(open(f)); ch = a['chars']; idx = [i for i, c in enumerate(ch) if c.strip()]
    w = STT[a['id']]['words']
    rows.append({'id': a['id'], 'who': a['who'], 'n': len(a['text']), 'align_end': a['end'][idx[-1]], 'true_start': w[0][1], 'true_end': w[-1][2]})
def loo(r, f, same_voice=False):
    o = [x for x in rows if x['id'] != r['id'] and (not same_voice or x['who'] == r['who'])]
    return f(o)
for r in rows:
    # with: the timestamp end, plus a constant offset fitted on the other lines (leave-one-out)
    b = loo(r, lambda o: sum(x['true_end'] - x['align_end'] for x in o) / len(o))
    r['pred_with'] = r['align_end'] + b
    # without: the strongest fair guess from text alone, given the true start: this voice's own seconds per character, fitted on its other lines
    rate = loo(r, lambda o: sum(x['true_end'] - x['true_start'] for x in o) / sum(x['n'] for x in o), True)
    r['pred_without'] = r['true_start'] + rate * r['n']
    r['err_with'] = abs(r['pred_with'] - r['true_end']) * 1000; r['err_without'] = abs(r['pred_without'] - r['true_end']) * 1000
# the strongest no-timestamp baseline: read the end of speech off the waveform (trailing silence), plus one constant offset fitted leave-one-out
for r in rows:
    r['sil_ends'] = speech_bounds('public/audio/lines/%s.mp3' % r['id'])[3]
def sil_err(th):
    e = []
    for r in rows:
        b = loo(r, lambda o: sum(x['true_end'] - x['sil_ends'][th] for x in o) / len(o))
        e.append(abs(r['sil_ends'][th] + b - r['true_end']) * 1000)
    return e
SIL = {th: sil_err(th) for th in (20, 25, 30, 35, 40, 45, 50)}
best_th = min(SIL, key=lambda th: st.mean(SIL[th]))  # chosen on the same lines: this favours the baseline
for r, e in zip(rows, SIL[best_th]): r['err_silence'] = e
# word level: what only the timestamps give. The script lights word by word and an actor breaks off at a word boundary.
# without timestamps, the best one can do is spread the words over the speech read off the waveform, by character count.
WROWS = []
for f in sorted(glob.glob('script/align/*.json')):
    a = json.load(open(f)); ch = a['chars']; w = STT[a['id']]['words']
    runs, cur = [], []
    for i, c in enumerate(ch):
        if c.strip(): cur.append(i)
        elif cur: runs.append(cur); cur = []
    if cur: runs.append(cur)
    if len(runs) != len(w) or len(runs) < 2: continue
    r = next(x for x in rows if x['id'] == a['id'])
    s0, _, _, ends = speech_bounds('public/audio/lines/%s.mp3' % a['id'])
    e0 = ends[best_th]; first, last = runs[0][0], runs[-1][-1]
    for k, run in enumerate(runs):
        WROWS.append({'line': a['id'], 'ts': a['end'][run[-1]], 'wave': s0 + (e0 - s0) * (run[-1] + 1 - first) / (last + 1 - first), 'true': w[k][2]})
def wl_err(key):
    out = []
    for x in WROWS:
        o = [y for y in WROWS if y['line'] != x['line']]
        b = sum(y['true'] - y[key] for y in o) / len(o)
        out.append(abs(x[key] + b - x['true']) * 1000)
    return out
WE_ts, WE_wave = wl_err('ts'), wl_err('wave')
def boot_lines(pairs, seed=7):
    by = {}
    for l, v in pairs: by.setdefault(l, []).append(v)
    L = [(sum(v), len(v)) for v in by.values()]; random.seed(seed); B = []
    for _ in range(10000):
        s = [random.choice(L) for _ in L]; B.append(sum(a for a, _ in s) / sum(n for _, n in s))
    B.sort(); return [round(B[249], 1), round(B[9749], 1)]
def boot(d, seed=7):
    random.seed(seed); B = []
    for _ in range(10000):
        s = [random.choice(d) for _ in d]; B.append(sum(s) / len(s))
    B.sort(); return [round(B[249], 1), round(B[9749], 1)]
d_sil = [r['err_silence'] - r['err_with'] for r in rows]
random.seed(7); d = [r['err_without'] - r['err_with'] for r in rows]; B = []
for _ in range(10000):
    s = [random.choice(d) for _ in d]; B.append(sum(s) / len(s))
B.sort()
ts = {'what': 'where the game puts each cue mark: 120 ms after the speech of the line before it ends',
      'with': 'ElevenLabs character timestamps (text-to-speech with-timestamps): end of the last character, plus one constant offset fitted on the other lines',
      'without': "no timestamps: the true start of speech plus text length times that voice's own seconds per character, fitted on its other lines (leave-one-out)",
      'truth': 'end of the last word as heard by ElevenLabs Scribe speech-to-text, run on the same audio files',
      'n_lines': len(rows), 'mean_err_with_ms': round(st.mean(r['err_with'] for r in rows), 1), 'median_err_with_ms': round(st.median(r['err_with'] for r in rows), 1),
      'mean_err_without_ms': round(st.mean(r['err_without'] for r in rows), 1), 'median_err_without_ms': round(st.median(r['err_without'] for r in rows), 1),
      'mean_diff_ms': round(sum(d) / len(d), 1), 'ci95_ms': [round(B[249], 1), round(B[9749], 1)], 'resamples': 10000,
      'share_without_beyond_perfect_window': round(sum(1 for r in rows if r['err_without'] > 60) / len(rows), 3),
      'share_with_beyond_perfect_window': round(sum(1 for r in rows if r['err_with'] > 60) / len(rows), 3),
      'silence_baseline': {'what': 'end of speech read off the audio file: last 10 ms frame within a threshold of the line peak, plus one constant offset fitted on the other lines (leave-one-out); the threshold is the best of 20 to 50 dB, chosen on these same lines, which favours this baseline',
                           'threshold_db': best_th, 'mean_err_ms_by_threshold': {str(k): round(st.mean(v), 1) for k, v in SIL.items()},
                           'mean_err_ms': round(st.mean(r['err_silence'] for r in rows), 1), 'median_err_ms': round(st.median(r['err_silence'] for r in rows), 1),
                           'mean_diff_vs_timestamps_ms': round(sum(d_sil) / len(d_sil), 1), 'ci95_ms': boot(d_sil),
                           'share_beyond_perfect_window': round(sum(1 for r in rows if r['err_silence'] > 60) / len(rows), 3)},
      'word_level': {'what': 'end of every word, for the word-by-word script light and the word where an actor breaks off to react',
                     'with': 'ElevenLabs character timestamps: end of the word\'s last character, plus one constant offset fitted on the other lines',
                     'without': 'words spread over the speech span read off the waveform (start at peak - 35 dB, end at the best threshold above), by character position, plus one constant offset fitted on the other lines',
                     'truth': 'word ends from ElevenLabs Scribe on the same files', 'lines_used': len({x['line'] for x in WROWS}), 'lines_skipped_word_count_mismatch': len(rows) - len({x['line'] for x in WROWS}), 'n_words': len(WROWS),
                     'mean_err_with_ms': round(st.mean(WE_ts), 1), 'mean_err_without_ms': round(st.mean(WE_wave), 1),
                     'median_err_with_ms': round(st.median(WE_ts), 1), 'median_err_without_ms': round(st.median(WE_wave), 1),
                     'mean_diff_ms': round(st.mean([b - a for a, b in zip(WE_ts, WE_wave)]), 1), 'ci95_ms': boot_lines([(x['line'], b - a) for x, a, b in zip(WROWS, WE_ts, WE_wave)]), 'ci_note': 'bootstrap over lines (words of a line resampled together), 10000 resamples',
                     'share_with_beyond_100ms': round(sum(1 for e in WE_ts if e > 100) / len(WE_ts), 3), 'share_without_beyond_100ms': round(sum(1 for e in WE_wave if e > 100) / len(WE_wave), 3)}}
bl = json.load(open(sys.argv[1])) if len(sys.argv) > 1 and os.path.exists(sys.argv[1]) else None
runs = {}
for f in sorted(glob.glob('data/harness/*.json')):
    s = json.load(open(f)); name = os.path.basename(f)[:-5]
    if not re.match(r'^(hurry-)?(ep\d-)?(perfect|miss|wrong|human|stray)$', name): continue
    if s.get('results'):
        g = [x.split(':')[1].split('(')[0] for x in s['results']]
        runs[name if re.match(r'^(hurry-)?ep', name) else 'ep1-' + name] = {'episode': re.search(r'ep\d', name).group(0) if re.search(r'ep\d', name) else 'ep1', 'hurried': s.get('hurried'), 'cues': len(g), 'perfect': g.count('perfect'), 'good': g.count('good'), 'miss': g.count('miss'), 'wrong': g.count('wrong'), 'adlibs_heard': s.get('gags'), 'seconds': s.get('seconds'), 'errors': len(s.get('errors') or []), 'rides': len(s.get('rides') or []), 'rides_kept_up_mean': round(st.mean([float(x.split(':')[1]) for x in s['rides']]), 3) if s.get('rides') else None, 'stray_noises': s.get('noises')}
APP = open('src/App.tsx').read()
SCORING = {'points': {k: int(v) for k, v in re.findall(r"(perfect|good|early|late): (\d+)", re.search(r"const BASE[^\n]*", APP).group(0))},
           'mode_multipliers': {k: float(v) for k, v in re.findall(r"(rookie|pro|veteran): \{ name: '\w+', mult: ([\d.]+)", APP)},
           'streak_bonus_per_cue_pct': 10, 'streak_bonus_cap_pct': 50, 'dared_wrong_prop_points': 120, 'dare_keeps_streak': True, 'new_cover_points': int(re.search(r"const NEW_COVER = (\d+)", APP).group(1)), 'new_stray_reaction_points': int(re.search(r"const NEW_STRAY = (\d+)", APP).group(1)), 'new_cover_note': 'a wrong prop whose written cover (W_ ad-lib) the player has never heard in any show pays this, times the mode multiplier, and keeps the streak', 'ride_points_max': int(re.search(r"const RIDE_PTS = (\d+)", APP).group(1)), 'ride_points_note': 'times the share of the ride kept going, times the mode multiplier'}
assert re.search(r"Math.min\(streak - 1, 5\) \* 0.1", APP) and "dared.has(r.gag)) p = 120" in APP and "r.fresh) p = NEW_COVER" in APP, 'scoring in App.tsx changed: update SCORING'
sfx = len(glob.glob('public/audio/sfx/*.mp3')); music = len(glob.glob('public/audio/music/*.mp3')); vo = len(glob.glob('public/audio/lines/*.mp3'))
N = {'episodes': E, 'episode': E[0], 'n_episodes': len(E),
     'cues': sum(e['cues'] for e in E), 'pencil_cues': sum(e['pencil_cues'] for e in E), 'rides': sum(e['rides'] for e in E), 'stacked_branch_lines': sum(e['stacked_branch_lines'] for e in E), 'branch_cues': sum(e['branch_cues'] for e in E), 'rehearsal_cues': sum(e['rehearsal_cues'] for e in E), 'script_lines': sum(e['script_lines'] for e in E), 'script_words': sum(e['script_words'] for e in E), 'adlibs_total': len(set().union(*[gag_ids(e) for e in EPS])), 'adlibs_note': 'distinct ad-lib lines over both episodes; the stray-noise reactions are shared, so the per-episode counts add to more',
     'props': len(PROPS), 'props_not_in_1936_scripts': sorted(set(PROPS) - cued_any),
     'props_cued_only_by_pencil': sorted(pencil_any - cued_any), 'props_only_on_branches': sorted(branch_any - cued_any - pencil_any),
     'props_only_on_branches_note': 'a branch cue or a branch ride calls one of them only after the player has rung a wrong prop and the story has turned on it',
     'props_never_used': sorted(set(PROPS) - cued_any - pencil_any - branch_any),
     'scoring': SCORING,
     'timing_windows_ms': {'perfect': 60, 'good': 150, 'counts_late': 350, 'counts_early': 500},
     'audio_files': {'voice_lines': vo, 'sound_effects': sfx, 'music': music, 'voices_designed': len(json.load(open('script/voices.json')))},
     'elevenlabs': {'voices': 'Voice Design (text-to-voice), %d voices' % len(json.load(open('script/voices.json'))), 'lines': 'Text to Speech with timestamps, eleven_multilingual_v2', 'sfx': 'Sound Effects', 'music': 'Music'},
     'cue_timing_with_without_timestamps': ts,
     'dead_air': ({k: bl[k] for k in ('n', 'metric', 'method', 'baseline', 'mean_method', 'mean_baseline', 'median_baseline', 'mean_diff', 'ci95', 'resamples')} if bl else None),
     'harness_runs': runs,
     'perf_software_gpu': json.load(open('data/perf_swiftshader.json')) if os.path.exists('data/perf_swiftshader.json') else None,
     'perf_real_gpu': json.load(open('data/perf_gpu.json')) if os.path.exists('data/perf_gpu.json') else None,
     'quiet_stretches': json.load(open('data/gaps.json')) if os.path.exists('data/gaps.json') else None}
if len(sys.argv) > 2 and os.path.exists(sys.argv[2]): N['film'] = json.load(open(sys.argv[2]))
json.dump(N, open('numbers.json', 'w'), indent=1)
json.dump(N, open('public/numbers.json', 'w'), indent=1)  # served with the game at /numbers.json
json.dump(rows, open('test-out/timestamps_rows.json', 'w'), indent=1) if os.path.isdir('test-out') else None
print(json.dumps({'ts': ts, 'adlibs': N['adlibs_total'], 'runs': runs}, indent=1))
