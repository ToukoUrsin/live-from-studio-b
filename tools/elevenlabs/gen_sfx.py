"""Generate the sound effects and music cues with ElevenLabs (sound generation and music) from tools/elevenlabs/sfx_prompts.json.
Usage: ELEVENLABS_API_KEY=... python3 -I tools/elevenlabs/gen_sfx.py [--force id,id]"""
import json, os, sys, urllib.request, urllib.error, concurrent.futures as cf
K = os.environ['ELEVENLABS_API_KEY']
P = json.load(open('tools/elevenlabs/sfx_prompts.json'))
force = set(sys.argv[sys.argv.index('--force')+1].split(',')) if '--force' in sys.argv else set()
os.makedirs('public/audio/sfx', exist_ok=True); os.makedirs('public/audio/music', exist_ok=True)
def post(path, body, out):
    r = urllib.request.Request('https://api.elevenlabs.io' + path, data=json.dumps(body).encode(), headers={'xi-api-key': K, 'Content-Type': 'application/json'})
    try:
        open(out, 'wb').write(urllib.request.urlopen(r, timeout=300).read()); return 'ok'
    except urllib.error.HTTPError as e: return 'ERR %s %s' % (e.code, e.read()[:200])
jobs = []
for k, (t, d) in P['sfx'].items():
    out = 'public/audio/sfx/%s.mp3' % k
    if os.path.exists(out) and k not in force: continue
    jobs.append((k, '/v1/sound-generation?output_format=mp3_44100_128', dict({'text': t, 'duration_seconds': d, 'prompt_influence': 0.6}, **({'loop': True, 'model_id': 'eleven_text_to_sound_v2'} if k.endswith('_loop') else {})), out))
for k, (t, ms) in P['music'].items():
    out = 'public/audio/music/%s.mp3' % k
    if os.path.exists(out) and k not in force: continue
    jobs.append((k, '/v1/music?output_format=mp3_44100_128', {'prompt': t, 'music_length_ms': ms}, out))
with cf.ThreadPoolExecutor(4) as ex:
    for k, r in zip([j[0] for j in jobs], ex.map(lambda j: post(j[1], j[2], j[3]), jobs)): print(k, r, flush=True)