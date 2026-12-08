# Live from Studio B

Chicago, 1936. A real radio play goes out live, and you are the sound man.

**Play:** https://hk-game-jam-1.fly.dev · **Video:** https://youtu.be/ONbMm_EWnEI

The scripts are two consecutive broadcasts of *Uncle Sam's Forest Rangers*, a US Forest Service radio serial on NBC's Farm and Home Hour, read from scans of the originals. As works of the US government they have no copyright (17 U.S.C. 105).

| | Episode 1: At the Pine Cone Station | Episode 2: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | A stolen car, the old fire truck and a fist fight on the bridge | A haughty mining engineer, old Tom's secret and a runaway car on the grade |
| Cues in the script | 24 | 12 |
| Pencilled-in cues | 4 | 5 |
| Lines cut for time (all back with "every line") | 15 | 18 |
| Lines trimmed for time | 6 | 6 |
| Script lines | 66 | 71 |
| Branch cues | 3 | 3 |
| Ad-libs to find | 86 | 71 |

The cast reads the script line by line. Each time it says SOUND, you fire the prop, on the mark.

- Hit the cue and the show runs as written.
- Miss it and the actor covers on air ("Was that the telephone? I could have sworn I heard it ring.").
- Grab the wrong prop and the cast explains it. Some covers change the rest of the story: let a cow bell ring for a slammed door and the cow keeps turning up, to the last line, and later the script calls for the cow bell itself. That cue is only in the show on that branch; each episode has 3 of them. Branches stack: start the cow and the storm in the same show and later lines account for both (16 lines have a version for two or three branches at once).
- Some sounds run under a scene: the siren wailing, wind, hoofbeats. After you fire the cue a **KEEP IT GOING** bar drains; tap the same key to keep the sound alive until the scene moves on (a tap every second or so is enough; a tap or two that runs on just after the sound ends is not counted as a stray noise). Let it die and an actor notices on air ("Keep that siren goin', Jerry! Crank 'er!").
- Some cues are not in the 1936 script: the director pencilled them in the margin (marked ✎). Episode 1 has 4 (birds outside the station, Bess's rolls crackling in the oven, the station door when the men come in, the birds again at the end), Episode 2 has 5 (birds twice, the rangers' horses stamping at the hitching rail, Tom's stove, wind on the mountain grade). All but the door run under the scene like the siren, and they fill the longest stretches of talk. The five newest have no cover written: leave one out and the scene simply plays without it, unscored.
- When the cast covers for you, the camera eases in toward the actor who speaks; the table stays in the picture.
- By default the show runs the director's cut for time: lines in the slowest stretches of talk are pencilled out (15 in Episode 1, 18 in Episode 2), struck through on the script and never spoken, and 6 long speeches in each are trimmed: the actor reads the kept words and the script marks each dropped stretch with " … ". Branch lines and the lines a cue hangs on are never cut. From the first line on air to the sign-off, Episode 1 runs 198 s instead of 302 with every line, Episode 2 221 s instead of 303. The longest stretch with nothing to do (no cue window open and no sound to keep going) is 19.8 s in Episode 1 and 16.6 s in Episode 2; each has 2 stretches over 10 s (7 and 4 with every line). Measured from harness runs by `tools/gaps.py`, in [data/gaps.json](data/gaps.json). The title screen switches to every line of the 1936 script.

In Rookie and Pro the director runs a short rehearsal before the ON AIR light goes on: three cues (in Episode 1 the phone bell, a door slam and the auto horn), not scored. Fire the wrong prop and the director names the right one. Veteran goes straight to air.

Episode 1 has 86 ad-libs: 24 covers for missed cues, 2 for missed pencilled cues, 5 for a sound let die, 3 for missed branch cues, 15 for wrong props, 21 reactions to stray noises and 16 lines that only play after a branch. Episode 2 has 71: 12, 2, 4, 3, 14, 21 and 15. The 21 stray-noise reactions are the same in both, so the two shows hold 136 different ad-libs. Each episode keeps its own count of ad-libs found. On OpenGame each episode has its own leaderboard; elsewhere the paper lists your own best shows. The end of the show prints the next day's review.

## Controls

Keys 1 to 0 and Q, W, E, A, S, D, F, G, H fire the 19 props on the foley table, or click them. On a touch screen, a pad of all 19 props sits under the studio. On a window larger than 1500x900 the script, the prop names and the buttons grow with it (up to 1.6x, at 2400x1440). 5 of them are in neither 1936 script: the bird whistle, the cellophane and (in Episode 2) the wind machine get the director's pencilled cues, and the cow bell and the thunder sheet are called only on a branch you started (the coconut shells too, in Episode 1; in Episode 2 they are the horses). Props that do the same job stand in for each other: the door or the slam board on a door cue, the motor record or the volume control on a motor cue, the siren crank on MOTOR AND SIREN SLOWING, unless the cast has a cover for that very swap. Timing is judged on the audio clock: within 60 ms of the mark is on the mark, within 150 ms is close, and a press up to 350 ms late or 750 ms early still counts as late or early, for fewer points. The SOUND line and the STAND BY sign light when the window opens, half a second before the mark. If your speakers or Bluetooth headphones play late, use **Calibrate** on the title screen. Enter on the title screen goes on the air. P, Esc or the Pause button pauses the show, and the pause card has a way back to the title; R switches between the studio and a 1936 radio at home (the picture dims to sepia and the cast is only heard).

## Modes and score

Pick a mode on the title screen:

- **Rookie (×1):** the right key shows on each SOUND line, and a fuse in the STAND BY sign fills up to the mark.
- **Pro (×1.5, the default):** the cue is written out, the sign lights and the fuse burns, and the props on the table carry their names (on a window 1000 px wide or more; on a smaller one, point at a prop to read it); you find the right one yourself. A sound kept going under a scene shows its name but not its key.
- **Veteran (×2):** every SOUND line reads `( · · · )` until it is played and no lamp lights (the pencilled ✎ cues stay readable: the pencil marks are on the page). Follow the story and fire what it needs, by ear.

Space (or the **Cut to the cue** button) is the director's signal to the cast: the actor drops the rest of the line at the next word and the show moves straight on.

On the mark scores 100, close 60, early or late 25. Each cue in a row on the mark or close adds 10% (up to +50%). A director's dare pays 120 and keeps the streak. A wrong prop whose cover you have never heard before (in any show) pays 80 and keeps the streak too, stamped NEW COVER; a stray noise between cues that draws a reaction you have never heard pays 40 (a clatter of three or more noises inside two seconds draws no reaction and pays nothing, and nobody reacts before the first line on air). Hunting for the jokes scores, it doesn't only cost you. A sound kept going under a scene pays up to 150, by the share of the time you kept it up. The mode multiplies the lot.

## How ElevenLabs makes it work

All the sound is from ElevenLabs:

- 10 voices made with Voice Design (text to voice) for the cast, the announcer and the director.
- 308 spoken lines from Text to Speech with timestamps (eleven_multilingual_v2).
- 32 sound effects from Sound Effects (the 5 that run under a scene made as seamless loops), and 3 music cues from Music.

Two features carry the game:

1. **Character timestamps place every cue.** The mark for a cue is a beat (120 ms) after the line before it ends, so the game has to know where each line's speech ends. The timestamps put that end 34.3 ms (mean) from where the speech actually ends. The strongest baseline without them reads the end off the audio file itself (the last 10 ms frame within 40 dB of the line's peak, the best of seven thresholds chosen on these same lines, plus a fitted constant): 64.6 ms off. Paired difference 30.3 ms, 95% bootstrap CI [19.9, 41.8], over 308 lines; 16% of marks land outside the 60 ms window with timestamps, against 27% from the waveform. Guessing from text length instead (each voice's own speaking rate, given the true start of speech) is 493 ms off. The end of speech was measured by ElevenLabs Scribe speech to text on the same files. The same timestamps light the script word by word as the cast speaks, open the speaking actor's jaw on each vowel, and pick the word where an actor stops to react to a stray noise or drops the rest of a line on your signal. Word by word the gap is wider: over 3085 words in 279 lines, the timestamps put each word's end 34.4 ms (mean) from where Scribe hears it, against 240.5 ms for spreading the words over the waveform's speech by character position (difference 206 ms, 95% CI [172.5, 241.7], bootstrap over lines); 5% of words are more than 100 ms off with timestamps, 56% without. (29 lines where Scribe split the words differently are left out. Scribe is ElevenLabs' speech-to-text model, a different model from the one that made the timestamps; nothing was hand-labelled.)
2. **Pre-rendered covers leave no dead air.** Every cover line is generated ahead, scheduled on the audio clock when the cue opens, and cancelled if you hit it. Over 30 real cues, dead air after a miss is 8.7 ms (mean), against 272.8 ms for generating the same line live with ElevenLabs' fastest streaming model (paired difference 264.2 ms, 95% bootstrap CI [205.1, 351.4]). The live figure is a lower bound: time to first byte plus leading silence, with no browser decode.

All numbers are in [numbers.json](numbers.json) (also served with the game at `/numbers.json`), written by `tools/make_numbers.py` (`python3 tools/make_numbers.py data/dead_air_baseline.json`; the dead-air measurement is in that file).

## Director's dares and the ad-lib book

Every show, the director pins three dares to the table, each a wrong prop on a given cue (for example, the cow bell on DOOR SLAMS OFF MIKE). Covers you have not heard yet come first, story-changing ones before the rest. In Rookie and Pro the dared key shows on its SOUND line in purple. Veteran hides the cues, so its dares name only a prop ("Cow bell on a cue, by ear"): pulled off on any cue where the cast has a cover for that prop. The paper counts the dares you pulled off, and its ad-lib book lists every cue that has covers, with the ones you have found and a question mark for each one still hidden. A stray noise in the middle of a long line makes the actor stop at the next word, react, and pick the line up again; the cast jumps, arms up, at every stray noise and wrong prop. A prop's own reaction is heard once a show; after that a repeat gets "There it goes again!" at most twice a show, and then the cast only jumps. The actor speaking jabs a hand on each word that ends in an exclamation mark and shrugs on each question, timed to the word.

## Tested

A headless browser plays each whole show in four ways (`tools/play.mjs`, `EP=2` for Episode 2): every cue on the mark, every cue missed, every cue with the wrong prop, and a jittery human. On the mark and as the human it taps each sound under a scene every 0.4 s; a missed or wrong cue never starts its sound under the scene (the cast covers instead). Last runs, on the default cut for time (summaries in [data/harness](data/harness)), Episode 1: on the mark 28/28 cues (24 script, 4 pencilled) with all 4 sounds under a scene kept up; missed 26/26 with 26 covers heard (the 2 pencilled cues with no cover pass unscored); wrong prop on all 28 (the cow bell it rang turned the story, and the cow bell's branch cue came up: 29 cues in all, 11 covers heard, 5 paid as new covers; director's dares are drawn at random each show); the jittery human 12 on the mark and 16 close. Episode 2: on the mark 17/17 (12 script, 5 pencilled) with all 6 sounds under a scene kept up; missed 14/14 with 14 covers heard (the 3 pencilled cues with no cover pass unscored); wrong prop on all 17 plus one branch cue (5 new covers paid); the human 10 on the mark and 7 close, and with a tap only every 1.5 s it still kept all 6 sounds up. The rehearsal is played in each run and is not counted. Probes: with the main thread blocked 150 ms in every 170 ms, every missed cue is still called and covered (no hang); presses 600 ms before the mark grade as early, never as stray noises; a stray noise every 9 s (21 counted in Episode 1, 24 in Episode 2; a second tap on a prop just after it hit its cue counts as part of the hit) makes the actor stop mid-line, react and pick the line up again. With Space pressed every 1.2 s between cues (cutting lines short), Episode 1 runs in 151 s instead of 242 (harness wall clock, loading and rehearsal included; 44 lines cut short, trimmed speeches included) with every cue still on the mark (28/28), and a jittery human on Episode 2 still lands 17/17 (13 on the mark, 4 close). With WebGL switched off, the show still runs, with a pad of 19 buttons in place of the 3D table. The renderer picks its own quality tier: full (4x MSAA, bloom, shadows, the light shaft, vignette), then no bloom, then no shadows or shaft, then the lightest (drawn straight to the screen at 0.75x with the key light's shadow, then at 0.55x without it). It starts on the full tier, or on the lightest on an integrated or mobile GPU, steps down one tier when most frames take over 24 ms, and remembers the tier for that GPU. Measured on one laptop with two GPUs (Chromium on Linux, the live build, 25 s of a running show, [data/perf_gpu.json](data/perf_gpu.json)): on its GeForce GTX 1650 Max-Q the show stays on the full tier at 60 fps at 1366x768 and 1920x1080 (99% of frames at or under 24.1 ms) and at 59.5 fps on a 2880x1620 canvas; on its integrated Intel UHD Graphics 630 it runs the show at 57.3 fps at 1366x768 (title screen 54.8 fps) and, after one step down to 0.55x, at 48.7 fps at 1920x1080 (title screen 43.8 fps; 99% of show frames at or under 30.4 ms). Add `?fps` to the game's address for a live readout of the frame rate, the slowest 1% of frames, the GPU and the quality tier; `?fx=2`, `1`, `0`, `-1` or `-2` pins a tier. On a software GPU (SwiftShader, `tools/fps_probe.mjs`) the light tier draws a 1366x768 frame in 82.4 ms (median) on a 4-core cloud machine; where the lightest tier stays under 15 fps (median frame time over 4 s), the show swaps the 3D table for the pad of 19 buttons and runs on (on SwiftShader on a home laptop at 5 fps it swapped within the first 10 s of the show); a tier pinned with `?fx` keeps the 3D table. No console errors in any run. No human players have been measured.

## Build

```
npm install
npm run build      # type check, then the site in site/
```

`tools/` holds the asset pipeline: `voices.py` (voice design), `gen_lines.py` (lines with timestamps), `gen_sfx.py`, `audio_qa.py`, `build_align.mjs` and `make_numbers.py` (needs ffmpeg). The generators need an ElevenLabs key in `ELEVENLABS_API_KEY`. The scripts are in `script/episode1.json` and `script/episode2.json`.

## Credits and licences

- Scripts: *Uncle Sam's Forest Rangers*, US Department of Agriculture Forest Service, broadcasts of May 29, 1936 and June 5, 1936. Public domain. Adapted for the game: trimmed, with the ad-libs written new.
- Voices, sound effects and music: generated with ElevenLabs.
- Code: MIT (see LICENSE). Built with three.js, React and the OpenGame SDK.
- Made for the OpenGame Global AI Game Jam #1. Built by AI agents (Claude) run by Touko Ursin.
