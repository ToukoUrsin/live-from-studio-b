"""Longest stretches with nothing to do, measured from a harness run's event log: python3 tools/gaps.py EP test-out/<run>/log.json
Something to do: a cue's window, or a ride (from its cue until the script reaches the step it runs until).
The sign-off (from the closing theme on) is left out: the show is over."""
import json, sys
def stretches(ep, path):
    steps = [s for s in json.load(open(ep))['steps'] if not s.get('pre')]
    L = json.load(open(path)); ids = {s['id'] for s in steps}
    t = {}
    for e in L:
        if e['t'] == 'line' and e.get('row') in ids: t.setdefault(e['row'], e['at'])
        if e['t'] == 'cue' and not e.get('pre'): t.setdefault(e['id'], e['open'])
    on = min(t.values())
    close = next((e for e in reversed(L) if e['t'] == 'music'), None)
    last_line = max(e['at'] + e['dur'] for e in L if e['t'] == 'line')
    # the closing theme starts when the step before the last music has been played; its time is the last line before it
    idx = {s['id']: i for i, s in enumerate(steps)}
    def when(sid):  # time the script reaches a step: its own time, or the next step that was logged
        for s in steps[idx[sid]:]:
            if s['id'] in t: return t[s['id']]
        return last_line
    fin = [i for i, s in enumerate(steps) if s['k'] == 'music'][-1]
    # the sign-off starts when the closing theme does: the end of the last line logged before it
    k = max(i for i, e in enumerate(L) if e['t'] == 'music')
    end = max((e['at'] + e['dur'] for e in L[:k] if e['t'] == 'line'), default=last_line)
    busy = []; where = []
    for e in L:
        if e['t'] == 'cue' and not e.get('pre'): busy.append((e['open'], e['close']))
    for s in steps:
        if s['k'] == 'cue' and s.get('ride') and s['id'] in t: busy.append((t[s['id']], when(s['ride']['until'])))
    busy.sort(); gaps = []; cur = on
    for a, b in busy:
        if a > cur: gaps.append(round(a - cur, 1)); where.append((round(a - cur, 1), round(cur - on), round(a - on)))
        cur = max(cur, b)
    if end > cur: gaps.append(round(end - cur, 1))
    nocue = []; cur = on
    for a, b in sorted(x for x in busy if x[1] - x[0] < 2):
        if a > cur: nocue.append(round(a - cur, 1))
        cur = max(cur, b)
    if end > cur: nocue.append(round(end - cur, 1))
    if 'where' in sys.argv: print(sorted(where, reverse=True)[:6])
    return end - on, sorted(gaps, reverse=True), sorted(nocue, reverse=True)
args = [a for a in sys.argv[1:] if a not in ('where', 'json')]
out = {}
for ep, p in zip(args[::2], args[1::2]):
    d, g, n = stretches(ep, p)
    out[p] = {'on_air_to_signoff_s': round(d), 'longest_nothing_to_do_s': g[:3], 'stretches_over_10s': sum(1 for x in g if x > 10), 'longest_without_a_cue_rides_not_counted_s': n[:3]}
    if 'json' in sys.argv: continue
    print(p, 'on air to sign-off %.0f s' % d, '| longest with nothing to do:', g[:5], 'over 10 s:', sum(1 for x in g if x > 10), '| longest without a cue (rides not counted):', n[:5])
if 'json' in sys.argv: print(json.dumps(out))
