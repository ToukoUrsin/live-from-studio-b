"""ElevenLabs Scribe word times for every line file that has none yet (script/stt_scribe.json): the independent ear tools/voice-proof.mjs measures the caption highlight against.
Usage: ELEVENLABS_API_KEY=... python3 -I tools/elevenlabs/stt.py"""
import json, os, glob, subprocess, concurrent.futures as cf
K = os.environ['ELEVENLABS_API_KEY']; P = 'script/stt_scribe.json'
S = json.load(open(P)) if os.path.exists(P) else {}
todo = [f for f in sorted(glob.glob('public/audio/lines/*.mp3')) if os.path.basename(f)[:-4] not in S]
def run(f):
    out = subprocess.run(['curl', '-s', 'https://api.elevenlabs.io/v1/speech-to-text', '-H', 'xi-api-key: ' + K, '--form-string', 'model_id=scribe_v1', '--form-string', 'timestamps_granularity=word', '--form-string', 'language_code=en', '-F', 'file=@' + f], capture_output=True, text=True).stdout
    d = json.loads(out)
    if 'words' not in d: return f, None, out[:200]
    return f, {'text': d['text'], 'words': [[w['text'], w['start'], w['end']] for w in d['words'] if w.get('type') == 'word']}, ''
with cf.ThreadPoolExecutor(4) as ex:
    for f, r, err in ex.map(run, todo):
        if r: S[os.path.basename(f)[:-4]] = r
        else: print('ERR', f, err)
json.dump(S, open(P, 'w'), indent=None)
print(len(todo), 'new;', len(S), 'lines with word times')