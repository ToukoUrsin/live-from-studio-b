# Live from Studio B

Chicago, 1936. A real radio play goes out live, and you are the sound man.

**Play:** https://hk-game-jam-1.fly.dev

The script is *Uncle Sam's Forest Rangers* (1936), a US Forest Service radio serial about rangers fighting forest fires, read from a scan of the original ([archive.org](https://archive.org/details/CAT11087275201)). As a work of the US government it has no copyright (17 U.S.C. 105). The cast reads it line by line. Each time the script says SOUND, you fire the prop, on the mark.

- Hit the cue and the show runs as written.
- Miss it and the actor covers on air ("Was that the telephone? I could have sworn I heard it ring.").
- Grab the wrong prop and the cast explains it. Some covers change the rest of the story: let a cow bell ring for a slammed door and the cow keeps turning up, to the last line.

There are 24 cues, 66 script lines and 63 ad-libs to find: 24 covers for missed cues, 15 for wrong props, 20 reactions to stray noises and 4 lines that only play after a branch. The end of the show prints the next day's review.

## Controls

Keys 1-0 and Q-H fire the 19 props on the foley table, or click and tap them. 6 of them are never in the script. Timing is judged on the audio clock: within 60 ms of the mark is on the mark, within 150 ms is close, and a press up to 350 ms away still counts. If your speakers or Bluetooth headphones play late, use **Calibrate** on the title screen.

## How ElevenLabs makes it work

All the sound is from ElevenLabs:

- 8 voices made with Voice Design (text to voice) for the cast, the announcer and the director.
- 149 spoken lines from Text to Speech with timestamps (eleven_multilingual_v2).
- 27 sound effects from Sound Effects, and 3 music cues from Music.

Two features carry the game:

1. **Character timestamps place every cue.** The mark for a cue is the end of the line before it. The timestamps put that mark 33.2 ms (mean) from where the speech actually ends. Without timestamps, the best guess from the text alone (each voice's own speaking rate, fitted on its other lines, and given the true start of speech) is 486.1 ms off. Paired difference 452.9 ms, 95% bootstrap CI [336.2, 603.3], over 149 lines. Without timestamps, 87% of marks would land outside the 60 ms window, against 16% with them. The end of speech was measured by ElevenLabs Scribe speech to text on the same files.
2. **Pre-rendered covers leave no dead air.** Every cover line is generated ahead, scheduled on the audio clock when the cue opens, and cancelled if you hit it. Over 30 real cues, dead air after a miss is 8.7 ms (mean), against 272.8 ms for generating the same line live with ElevenLabs' fastest streaming model (paired difference 264.2 ms, 95% bootstrap CI [205.1, 351.4]). The live figure is a lower bound: time to first byte plus leading silence, with no browser decode.

All numbers are in [numbers.json](numbers.json), written by `tools/numbers.py`.

## Tested

A headless browser plays the whole show in four ways (`tools/play.mjs`): every cue on the mark, every cue missed, every cue with the wrong prop, and a jittery human. Last runs: on the mark 24/24, missed 24/24 with 24 ad-libs heard, wrong prop 24/24, no console errors. No human players have been measured.

## Build

```
bun install
npm run build      # type check, then the site in site/
```

`tools/` holds the asset pipeline: `voices.py` (voice design), `gen_lines.py` (lines with timestamps), `gen_sfx.py`, `audio_qa.py`, `build_align.mjs` and `numbers.py`. Running them needs an ElevenLabs key in `ELEVENLABS_API_KEY`.

## Credits and licences

- Script: *Uncle Sam's Forest Rangers*, US Department of Agriculture Forest Service, 1936. Public domain. Adapted for the game: trimmed, with the ad-libs written new.
- Voices, sound effects and music: generated with ElevenLabs.
- Code: MIT (see LICENSE). Built with three.js, React and the OpenGame SDK.
- Made by Touko Ursin for the OpenGame Global AI Game Jam #1, with Claude.
