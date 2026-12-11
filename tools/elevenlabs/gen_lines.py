"""Generate every spoken line with ElevenLabs TTS + character timestamps.
Usage: ELEVENLABS_API_KEY=... python3 -I tools/elevenlabs/gen_lines.py [--force id,id]"""
import json, os, sys, base64, urllib.request, urllib.error, concurrent.futures as cf
K = os.environ['ELEVENLABS_API_KEY']
V = json.load(open('script/voices.json'))
import glob
eps = [json.load(open(f)) for f in sorted(glob.glob('script/episode*.json'))]; gen = json.load(open('script/generic.json'))
force = set(sys.argv[sys.argv.index('--force')+1].split(',')) if '--force' in sys.argv else set()
jobs = []
for s in [s for ep in eps for s in ep['steps']]:
    if s['k'] in ('line', 'flagline'):
        jobs.append((s['id'], s['who'], s['text']))
        for f, t in (s.get('alt') or {}).items(): jobs.append((s['id'] + '_' + f, s['who'], t))
    if s['k'] == 'cue':
        jobs.append(('M_' + s['id'], s['miss']['who'], s['miss']['text']))
        for p, w in (s.get('wrong') or {}).items(): jobs.append(('W_%s_%s' % (s['id'], p), w['who'], w['text']))
        if (s.get('ride') or {}).get('drop'): jobs.append(('R_' + s['id'], s['ride']['drop']['who'], s['ride']['drop']['text']))
for p, d in gen.items():
    for who, t in d.items(): jobs.append(('G_%s_%s' % (p, who), who, t))
os.makedirs('public/audio/lines', exist_ok=True); os.makedirs('script/align', exist_ok=True)
SETTINGS = {'stability': 0.38, 'similarity_boost': 0.8, 'style': 0.35, 'use_speaker_boost': True}
def run(job):
    i, who, text = job
    mp3 = 'public/audio/lines/%s.mp3' % i; al = 'script/align/%s.json' % i
    if os.path.exists(mp3) and os.path.exists(al) and i not in force:
        a = json.load(open(al))
        if a.get('text') == text and a.get('voice') == V[who]: return i, 'cached'
    body = {'text': text, 'model_id': 'eleven_multilingual_v2', 'voice_settings': SETTINGS}
    r = urllib.request.Request('https://api.elevenlabs.io/v1/text-to-speech/%s/with-timestamps?output_format=mp3_44100_128' % V[who], data=json.dumps(body).encode(), headers={'xi-api-key': K, 'Content-Type': 'application/json'})
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(r, timeout=120)); break
        except urllib.error.HTTPError as e:
            err = e.read()[:300]
            if attempt == 2: return i, 'ERR %s %s' % (e.code, err)
    open(mp3, 'wb').write(base64.b64decode(d['audio_base64']))
    a = d.get('normalized_alignment') or d['alignment']
    json.dump({'id': i, 'who': who, 'voice': V[who], 'text': text, 'chars': a['characters'], 'start': a['character_start_times_seconds'], 'end': a['character_end_times_seconds']}, open(al, 'w'))
    return i, 'ok'
with cf.ThreadPoolExecutor(4) as ex:
    res = list(ex.map(run, jobs))
bad = [r for r in res if not (r[1] in ('ok', 'cached'))]
print(len(jobs), 'jobs;', sum(1 for r in res if r[1]=='ok'), 'generated;', sum(1 for r in res if r[1]=='cached'), 'cached;', len(bad), 'failed', bad[:5])