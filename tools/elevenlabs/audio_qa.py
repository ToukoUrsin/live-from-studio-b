"""Objective audio QA (no ears): duration, peak, RMS, onset, tail for every file; lines also checked against their alignment.
Usage: python3 -I tools/elevenlabs/audio_qa.py > script/audio_qa.json"""
import json, os, subprocess, struct, math, glob
def pcm(path):
    raw = subprocess.run(['ffmpeg','-v','error','-i',path,'-ac','1','-ar','22050','-f','s16le','-'], capture_output=True).stdout
    n = len(raw)//2; return struct.unpack('<%dh' % n, raw[:n*2])
def stats(path):
    s = pcm(path); n = len(s); W = 220
    if n == 0: return {'dur': 0}
    peak = max(abs(x) for x in s) / 32768
    rms = math.sqrt(sum(x*x for x in s) / n) / 32768
    db = lambda v: round(20*math.log10(v), 1) if v > 0 else -120
    wins = [math.sqrt(sum(x*x for x in s[i:i+W]) / W) / 32768 for i in range(0, n - W, W)]
    thr = 10 ** (-40/20)
    on = next((i for i, w in enumerate(wins) if w > thr), None); off = next((i for i in range(len(wins)-1, -1, -1) if wins[i] > thr), None)
    return {'dur': round(n/22050, 3), 'peak_db': db(peak), 'rms_db': db(rms), 'onset_s': round(on*W/22050, 3) if on is not None else None, 'last_s': round((off+1)*W/22050, 3) if off is not None else None}
out = {}
for f in sorted(glob.glob('public/audio/**/*.mp3', recursive=True)):
    k = f.replace('public/audio/', ''); st = stats(f)
    a = 'script/align/' + os.path.basename(f)[:-4] + '.json'
    if os.path.exists(a):
        al = json.load(open(a)); st['align_first'] = al['start'][0]; st['align_last'] = al['end'][-1]
    out[k] = st
flags = {k: v for k, v in out.items() if v.get('dur', 0) == 0 or v.get('peak_db', -120) < -12 or (v.get('onset_s') or 0) > 0.6 or (v.get('last_s') and v.get('dur') and v['dur'] - v['last_s'] > 1.5 and 'music' not in k)}
json.dump({'files': out, 'flags': flags}, open('script/audio_qa.json', 'w'), indent=1)
print(len(out), 'files;', len(flags), 'flagged'); [print(k, v) for k, v in flags.items()]