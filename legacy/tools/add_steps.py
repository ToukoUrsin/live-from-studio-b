"""One-off: add the director's rehearsal (before the show) and the branch cues (only when a story flag is set) to both episodes."""
import json
D = 'DIRECTOR'
PRE = {
 'script/episode1.json': ('R', [
  ('Thirty seconds to air. Let me hear the phone bell.', 'bell', 'PHONE BELL', 'The phone bell, kid. On the air you get one shot.'),
  ('Now the door slam.', 'door_slam', 'DOOR SLAM', "The slam board, kid. Wake up."),
  ('And the auto horn.', 'horn', 'AUTO HORN', "The horn, kid. Never mind, we're out of time.")]),
 'script/episode2.json': ('KR', [
  ('Thirty seconds to air. Give me a knock on the door.', 'knock', 'KNOCK ON DOOR', 'The knock, kid. On the air you get one shot.'),
  ('Now the horses.', 'coconuts', 'HORSES HOOFS', 'The coconuts, kid. Those are our horses.'),
  ('And a car door.', 'door_slam', 'CAR DOOR SHUTS', "The slam board, kid. Never mind, we're out of time.")]),
}
BR = {
 'F01': ('B01', 'cowbell', 'COW BELL, OFF MIKE (THE COW IS BACK)', 'SHERIFF', 'Quiet in here today, Jim. I half expected a cow. Never mind.'),
 'F02': ('B02', 'thunder', 'THUNDER (THE STORM IS BACK)', 'JERRY', "Storm's holdin' off, Jim. Can't hear a rumble."),
 'F03': ('B03', 'coconuts', 'HOOFBEATS (THE HORSE IS BACK)', 'BESS', "And where's that horse got to now? Never mind, it'll come home."),
 'KF01': ('KB01', 'thunder', 'THUNDER (THE STORM IS BACK)', 'JERRY', "Clouds are pilin' up, Jim, but no thunder yet. Dolly's glad."),
 'KF02': ('KB02', 'cowbell', 'COW BELL (THE COW IS BACK)', 'KYGER', 'At least that cow has stopped following me.'),
 'KF03': ('KB03', 'coconuts', 'HOOFBEATS (THE CAR IS A HORSE NOW)', 'JIM', "Quiet as a sleepin' horse, that car. Go easy, Jerry."),
}
for f, (p, items) in PRE.items():
    e = json.load(open(f)); st = [s for s in e['steps'] if not s.get('pre') and not (s['k'] == 'cue' and s.get('flag'))]
    pre = [{'k': 'scene', 'id': p + '0', 'title': 'Rehearsal · thirty seconds to air', 'pre': True}]
    for n, (line, prop, label, miss) in enumerate(items, 1):
        pre.append({'k': 'line', 'id': '%sL%d' % (p, n), 'who': D, 'text': line, 'pre': True})
        pre.append({'k': 'cue', 'id': '%s%02d' % (p, n), 'prop': prop, 'label': label + ' (REHEARSAL)', 'pre': True, 'miss': {'who': D, 'text': miss}})
    pre.append({'k': 'line', 'id': '%sL%d' % (p, len(items) + 1), 'who': D, 'text': "Quiet, everybody. Stand by. We're on the air.", 'pre': True})
    out = []
    for s in st:
        if s['k'] == 'flagline' and s['id'] in BR:
            cid, prop, label, who, text = BR[s['id']]
            out.append({'k': 'cue', 'id': cid, 'prop': prop, 'label': label, 'flag': s['flag'], 'miss': {'who': who, 'text': text, 'skip': 1}})
        out.append(s)
    e['steps'] = pre + out
    json.dump(e, open(f, 'w'), indent=1, ensure_ascii=False)
    print(f, len(e['steps']))
