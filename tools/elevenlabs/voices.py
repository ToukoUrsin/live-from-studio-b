"""Design the cast voices with ElevenLabs voice design from a spec file and save their voice ids.
Usage: ELEVENLABS_API_KEY=... python3 -I tools/elevenlabs/voices.py tools/elevenlabs/voice_specs.json script/voices.json"""
import json, os, sys, urllib.request, urllib.error, base64
K = os.environ['ELEVENLABS_API_KEY']
spec = json.load(open(sys.argv[1])); outp = sys.argv[2]
out = json.load(open(outp)) if os.path.exists(outp) else {}
def post(path, body):
    r = urllib.request.Request('https://api.elevenlabs.io' + path, data=json.dumps(body).encode(), headers={'xi-api-key': K, 'Content-Type': 'application/json'})
    try:
        return json.load(urllib.request.urlopen(r, timeout=180))
    except urllib.error.HTTPError as e:
        print('HTTP', e.code, e.read()[:600], flush=True); raise
for name, desc in spec['voiceSpecs'].items():
    if name in out: continue
    d = post('/v1/text-to-voice/design', {'voice_description': desc, 'model_id': 'eleven_multilingual_ttv_v2', 'text': spec['sampleText'][name]})
    pv = d['previews'][0]
    os.makedirs('tools/elevenlabs/voice_previews', exist_ok=True)
    open('tools/elevenlabs/voice_previews/%s.mp3' % name, 'wb').write(base64.b64decode(pv['audio_base_64']))
    c = post('/v1/text-to-voice', {'voice_name': 'StudioB ' + name, 'voice_description': desc, 'generated_voice_id': pv['generated_voice_id']})
    out[name] = c['voice_id']; json.dump(out, open(outp, 'w'), indent=1)
    print(name, c['voice_id'], flush=True)