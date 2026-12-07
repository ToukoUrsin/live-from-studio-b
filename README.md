# Live from Studio B

Chicago, 1936. A real radio play goes out live, and you are the sound man.

**Play:** https://hk-game-jam-1.fly.dev

The scripts are two consecutive broadcasts of *Uncle Sam's Forest Rangers*, a US Forest Service radio serial on NBC's Farm and Home Hour, read from scans of the originals. As works of the US government they have no copyright (17 U.S.C. 105).

| | Episode 1: At the Pine Cone Station | Episode 2: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | A stolen car, the old fire truck and a fist fight on the bridge | A haughty mining engineer, old Tom's secret and a runaway car on the grade |
| Cues | 24 | 12 |
| Script lines | 66 | 71 |
| Branch cues | 3 | 3 |
| Ad-libs to find | 66 | 54 |

The cast reads the script line by line. Each time it says SOUND, you fire the prop, on the mark.

- Hit the cue and the show runs as written.
- Miss it and the actor covers on air ("Was that the telephone? I could have sworn I heard it ring.").
- Grab the wrong prop and the cast explains it. Some covers change the rest of the story: let a cow bell ring for a slammed door and the cow keeps turning up, to the last line, and later the script calls for the cow bell itself. That cue is only in the show on that branch; each episode has 3 of them.

In Rookie and Pro the director runs a short rehearsal before the ON AIR light goes on: three cues (in Episode 1 the phone bell, a door slam and the auto horn), not scored. Fire the wrong prop and the director names the right one. Veteran goes straight to air.

Episode 1 has 66 ad-libs: 24 covers for missed cues, 3 for missed branch cues, 15 for wrong props, 20 reactions to stray noises and 4 lines that only play after a branch. Episode 2 has 54: 12, 3, 14, 20 and 5. Each episode keeps its own count of ad-libs found. On OpenGame each episode has its own leaderboard; elsewhere the paper lists your own best shows. The end of the show prints the next day's review.

## Controls

Keys 1 to 0 and Q, W, E, A, S, D, F, G, H fire the 19 props on the foley table, or click them. On a touch screen, a pad of all 19 props sits under the studio. 5 of them are never in either script (in Episode 1, the coconut shells are a decoy too; in Episode 2 they are the horses); the cow bell and the thunder sheet get a cue of their own only on a branch you started. Props that do the same job stand in for each other: the door or the slam board on a door cue, the motor record or the volume control on a motor cue, unless the cast has a cover for that very swap. Timing is judged on the audio clock: within 60 ms of the mark is on the mark, within 150 ms is close, and a press up to 350 ms late or 500 ms early still counts. The SOUND line and the STAND BY sign light when the window opens, half a second before the mark. If your speakers or Bluetooth headphones play late, use **Calibrate** on the title screen. P, Esc or the Pause button pauses the show, and the pause card has a way back to the title; R switches between the studio and a 1936 radio at home (the picture dims to sepia and the cast is only heard).

## Modes and score

Pick a mode on the title screen:

- **Rookie (×1):** the right key shows on each SOUND line, and a fuse in the STAND BY sign fills up to the mark.
- **Pro (×1.5, the default):** the cue is written out, the sign lights and the fuse burns, and the props on the table carry their names; you find the right one yourself.
- **Veteran (×2):** every SOUND line reads `( · · · )` until it is played and no lamp lights. Follow the story and fire what it needs, by ear.

Space (or the **Cut to the cue** button) is the director's signal to the cast: the actor drops the rest of the line at the next word and the show moves straight on.

On the mark scores 100, close 60, early or late 25. Each cue in a row on the mark or close adds 10% (up to +50%). A director's dare pays 120 but breaks the streak. The mode multiplies the lot.

## How ElevenLabs makes it work

All the sound is from ElevenLabs:

- 10 voices made with Voice Design (text to voice) for the cast, the announcer and the director.
- 271 spoken lines from Text to Speech with timestamps (eleven_multilingual_v2).
- 27 sound effects from Sound Effects, and 3 music cues from Music.

Two features carry the game:

1. **Character timestamps place every cue.** The mark for a cue is a beat (120 ms) after the line before it ends, so the game has to know where each line's speech ends. The timestamps put that end 33.7 ms (mean) from where the speech actually ends. The strongest baseline without them reads the end off the audio file itself (the last 10 ms frame within 40 dB of the line's peak, the best of seven thresholds chosen on these same lines, plus a fitted constant): 63.6 ms off. Paired difference 29.9 ms, 95% bootstrap CI [19.2, 41.6], over 271 lines; 16% of marks land outside the 60 ms window with timestamps, against 28% from the waveform. Guessing from text length instead (each voice's own speaking rate, given the true start of speech) is 498 ms off. The end of speech was measured by ElevenLabs Scribe speech to text on the same files. The same timestamps light the script word by word as the cast speaks, open the speaking actor's jaw on each vowel, and pick the word where an actor stops to react to a stray noise or drops the rest of a line on your signal. Word by word the gap is wider: over 2407 words in 243 lines, the timestamps put each word's end 35 ms (mean) from where Scribe hears it, against 194.4 ms for spreading the words over the waveform's speech by character position (difference 159.4 ms, 95% CI [130.2, 192.8], bootstrap over lines); 5% of words are more than 100 ms off with timestamps, 51% without. (28 lines where Scribe split the words differently are left out. Scribe is ElevenLabs' speech-to-text model, a different model from the one that made the timestamps; nothing was hand-labelled.)
2. **Pre-rendered covers leave no dead air.** Every cover line is generated ahead, scheduled on the audio clock when the cue opens, and cancelled if you hit it. Over 30 real cues, dead air after a miss is 8.7 ms (mean), against 272.8 ms for generating the same line live with ElevenLabs' fastest streaming model (paired difference 264.2 ms, 95% bootstrap CI [205.1, 351.4]). The live figure is a lower bound: time to first byte plus leading silence, with no browser decode.

All numbers are in [numbers.json](numbers.json) (also served with the game at `/numbers.json`), written by `tools/make_numbers.py` (`python3 tools/make_numbers.py data/dead_air_baseline.json`; the dead-air measurement is in that file).

## Director's dares and the ad-lib book

Every show, the director pins three dares to the table, each a wrong prop on a given cue (for example, the cow bell on DOOR SLAMS OFF MIKE). Covers you have not heard yet come first, story-changing ones before the rest. In Rookie and Pro the dared key shows on its SOUND line in purple. The paper counts the dares you pulled off, and its ad-lib book lists every cue with the covers you have found and a question mark for each one still hidden. A stray noise in the middle of a long line makes the actor stop at the next word, react, and pick the line up again; the cast jumps, arms up, at every stray noise and wrong prop.

## Tested

A headless browser plays each whole show in four ways (`tools/play.mjs`, `EP=2` for Episode 2): every cue on the mark, every cue missed, every cue with the wrong prop, and a jittery human. Last runs, Episode 1: on the mark 24/24, missed 24/24 with 24 ad-libs heard, wrong prop 24/24 (the cow bell it rang turned the story, and the cow bell's branch cue came up: 25 cues in all). Episode 2: on the mark 12/12, missed 12/12 with 12 ad-libs heard, wrong prop 12/12 (plus one branch cue). The rehearsal is played in each run and is not counted. Probes: with the main thread blocked 150 ms in every 170 ms, every missed cue is still called and covered (no hang); presses 600 ms before the mark grade as early, never as stray noises; a stray noise every 9 s makes the actor stop mid-line and pick it up again. With Space pressed every 1.2 s between cues (cutting lines short), Episode 1 runs in 163 s instead of 343 (harness wall clock, loading and rehearsal included) with every cue still on the mark (24/24), and a jittery human on Episode 2 still lands 12/12. With WebGL switched off, the show still runs, with a pad of 19 buttons in place of the 3D table. On a software GPU (SwiftShader, `tools/fps_probe.mjs`) the light tier draws a 1366x768 frame in 81 ms (median) on a 4-core cloud machine. No console errors in any run. No human players have been measured.

## Build

```
bun install
npm run build      # type check, then the site in site/
```

`tools/` holds the asset pipeline: `voices.py` (voice design), `gen_lines.py` (lines with timestamps), `gen_sfx.py`, `audio_qa.py`, `build_align.mjs` and `make_numbers.py`. Running them needs an ElevenLabs key in `ELEVENLABS_API_KEY`. The scripts are in `script/episode1.json` and `script/episode2.json`.

## Credits and licences

- Scripts: *Uncle Sam's Forest Rangers*, US Department of Agriculture Forest Service, broadcasts of May 29, 1936 and June 5, 1936. Public domain. Adapted for the game: trimmed, with the ad-libs written new.
- Voices, sound effects and music: generated with ElevenLabs.
- Code: MIT (see LICENSE). Built with three.js, React and the OpenGame SDK.
- Made by Touko Ursin for the OpenGame Global AI Game Jam #1, with Claude.
