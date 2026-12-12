# Bumper '36: the numbers

[Back to the README](../README.md)

## The two shows

| | Episode 201: At the Pine Cone Station | Episode 202: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | a stolen car, the old fire truck and a fight on the little bridge | a mining engineer, old Tom's secret and a runaway car |
| Steps in the script | 116 | 109 |
| Cues on the clock, every line | 28 | 17 |
| Cues on the clock, director's cut | 10 | 7 |
| Balls / drains allowed on the air in a first show (director's cut; later shows 6 drains) | 5 / 3 | 5 / 3 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds (cues and temptations) on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, dare, twists, gallery and leaderboard.

## Measured

Every number here comes from `tools/make-numbers.mjs`, which builds the site, runs the tools below on a 4-core cloud machine and writes them all to [numbers.json](../numbers.json). No human players have been measured.

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio and the real clip lengths, director's cut, 24 shows per bot and episode). *Flailing* presses the flippers at random moments (more often while a ball is low) and never times them to the ball; *Late beginner* watches the ball but flips 70-150 ms late (sometimes 300 ms) and never aims; *Tracking* flips as the ball reaches a flipper (30-80 ms) and never cradles or aims; *Curious* plays like Tracking, but on about a third of the cues with a lit red it catches the ball and aims at the red; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* does the same but aims at the lit red target whenever its story is not on the air yet.

**Do the endings mean the same in both episodes, and when does a story come true?** Celebrated headlines (clean or wild), shows where the cow, the storm or the horse came true, and shows with fire-truck multiball, out of 24 per episode (201 / 202). First show = an episode's first show (rehearsal and first-show help); later = a later show of the same visit (no rehearsal, shorter ball saves).

| Bot | Celebrated, first show | Celebrated, later show | Story shows, first | Story shows, later | Multiball shows, first |
|---|---|---|---|---|---|
| Flailing | 1 / 0 | 0 / 2 | 24 / 24 | 24 / 23 | 22 / 23 |
| Late beginner | 12 / 14 | 10 / 17 | 24 / 24 | 24 / 24 | 23 / 24 |
| Tracking | 11 / 18 | 15 / 12 | 24 / 24 | 24 / 24 | 24 / 24 |
| Curious | 17 / 14 | 17 / 15 | 24 / 24 | 24 / 24 | 24 / 24 |
| Clean | 18 / 21 | 19 / 22 | 22 / 14 | 22 / 12 | 24 / 22 |
| Chaos | 21 / 21 | 24 / 23 | 24 / 24 | 24 / 24 | 24 / 24 |

Every red on the air takes an aimed shot, but in an episode's first show the director dares one red when nothing has come true by 40 s, and any flipper shot that reaches the dared red counts, so every bot puts a story on the air there: *Flailing* in 48 of 48 first shows, *Late beginner* in 48, *Tracking* in 48, *Curious* in 48 and *Chaos* in 48. In a later show he dares one only at 60 s and with a lighter aim, and *Late beginner* and *Tracking*, which never cradle, put one on the air in 48 and 48 of 48 later shows (*Curious* 48). A red that came true left its gold lit 3 s more, and the bots still put that cue on the mark 0-0.9 times a show (means per bot and episode). Multiball came up in 48 of 48 *Curious* shows and in 45-48 of 48 for every bot. Stray balls rattled a lit red 1-29 times a show (medians per bot and episode); the sound plays every time, but the RATTLES banner shows once in a first show and never in a later one. Later shows (no rehearsal, a 20 s ball save instead of 45 s fading to 20 s, a 12 s cue clock instead of 14 s, 6 drains per 10 cues instead of 3) are different: *Late beginner* makes a celebrated headline in 27 of 48 there (26 of 48 in first shows), *Tracking* in 27 (29).

**First shows in detail** (medians per show):

| Bot | Episode | Ball life (25th-75th pct) | On the air / whole show | Listeners | Clean / wild / good / rough headline | On the mark / red taken / missed | Story shows | Multiball shows | Reds rattled | Stand-by balls | Drains on the air | Gold run at the close |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Flailing | 201 | 33.6 s (21-47.7) | 316 s / 342 s | 66,207 | 1 / 0 / 23 / 0 | 6 / 2 / 4 | 24/24 | 22/24 | 20 | 2 | 7 | 1 of 8 |
| Flailing | 202 | 32.7 s (21.2-45) | 296 s / 325 s | 73,047 | 0 / 0 / 24 / 0 | 7 / 1 / 2 | 24/24 | 23/24 | 9 | 2 | 7 | 1 of 8 |
| Late beginner | 201 | 69.8 s (43.1-93.8) | 307 s / 333 s | 75,487 | 12 / 0 / 12 / 0 | 6 / 1 / 4 | 24/24 | 23/24 | 29 | 0 | 3 | 1 of 8 |
| Late beginner | 202 | 56.3 s (38.7-81.1) | 290 s / 318 s | 97,038 | 14 / 0 / 10 / 0 | 7 / 1 / 2 | 24/24 | 24/24 | 14 | 0 | 3 | 2 of 8 |
| Tracking | 201 | 58 s (46.1-90.3) | 298 s / 325 s | 66,762 | 11 / 0 / 13 / 0 | 6 / 1 / 4 | 24/24 | 24/24 | 28 | 0 | 3 | 1 of 8 |
| Tracking | 202 | 66.6 s (50.6-97.7) | 287 s / 317 s | 104,483 | 18 / 0 / 6 / 0 | 7 / 1 / 2 | 24/24 | 24/24 | 15 | 0 | 2 | 1 of 8 |
| Curious | 201 | 66.7 s (40.6-98.1) | 303 s / 330 s | 109,243 | 3 / 14 / 7 / 0 | 8 / 3 / 3 | 24/24 | 24/24 | 15 | 0 | 3 | 2 of 8 |
| Curious | 202 | 55 s (35.8-83.2) | 307 s / 335 s | 114,578 | 7 / 7 / 10 / 0 | 7 / 3 / 2 | 24/24 | 24/24 | 10 | 0 | 3 | 2 of 10 |
| Clean | 201 | 78 s (57.3-124.2) | 275 s / 297 s | 89,200 | 16 / 2 / 6 / 0 | 7 / 2 / 3 | 22/24 | 24/24 | 5 | 0 | 1 | 2 of 8 |
| Clean | 202 | 87.6 s (54.1-104.3) | 278 s / 309 s | 88,507 | 21 / 0 / 3 / 0 | 7 / 1 / 2 | 14/24 | 22/24 | 4 | 0 | 2 | 2 of 8 |
| Chaos | 201 | 75.8 s (53.7-115.9) | 296 s / 320 s | 132,152 | 0 / 21 / 3 / 0 | 9 / 3 / 2 | 24/24 | 24/24 | 4 | 0 | 2 | 2 of 8 |
| Chaos | 202 | 65.7 s (37.8-97.7) | 294 s / 318 s | 158,278 | 0 / 21 / 3 / 0 | 8 / 3 / 1 | 24/24 | 24/24 | 1 | 0 | 3 | 2 of 10 |

**Later shows** (201 / 202, 24 each):

| Bot | Celebrated | Wild | Story shows | Listeners, median | Drains on the air | Stand-by balls |
|---|---|---|---|---|---|---|
| Flailing | 0 / 2 | 0 / 0 | 24 / 23 | 33,772 / 44,180 | 8 / 8 | 3 / 3 |
| Late beginner | 10 / 17 | 0 / 0 | 24 / 24 | 79,183 / 87,868 | 4 / 4 | 0 / 0 |
| Tracking | 15 / 12 | 0 / 0 | 24 / 24 | 97,802 / 83,565 | 3 / 3 | 0 / 0 |
| Curious | 17 / 15 | 9 / 3 | 24 / 24 | 85,260 / 98,347 | 3 / 3 | 0 / 0 |
| Clean | 19 / 22 | 0 / 0 | 22 / 12 | 99,845 / 93,330 | 2 / 2 | 0 / 0 |
| Chaos | 24 / 23 | 23 / 21 | 24 / 24 | 123,327 / 95,832 | 2 / 2 | 0 / 0 |

**Would a real hand find it unfair?** A *jittery human* bot (Tracking's timing give or take 0.1 s, a 250 ms look before it tries a catch, 0.75 s on the flipper before an aimed shot, a double flip about one time in seven, and a lit red tempts it on about a third of the cues) played 24 first shows of each episode and was celebrated in 15 / 19. Over its 48 shows a lit red went off within 3 s of an aimed shot at the gold cue 58 times (in 35 shows), the called target was hit within 1.5 s after its cue ran out 8 times (in 8 shows), five or more banners came within 10 s 8 times (in 7 shows), a ball was lost within 2.5 s after its ball save ran out 1 time (in 1 show) and within 6 s of its launch 0 times (in 0 shows). A story came true in 24 / 24 of its shows; when a red it set off came true on a shot at the gold cue, the gold stayed lit 3 s more and it still put that cue on the mark 14 times. It saw the finale's gold run in 48 of 48 shows, every step of it lit in 48, with a ball in play for at least 93% of the run, and the morning paper in 48. Two different stories came true in 23 / 21 of its first shows, the first one a median 49.3 / 50.3 s after going on the air (inside the first minute in 18 / 19); it lost a median 3 / 3 balls on the air and needed 0 / 0 stand-by balls (median). The director called a cue by voice as it lit 266 times in these shows (117 in *Pine Cone Station*, 149 in *The Lost Mine*). A *weaker stranger* bot (the same, but 50 ms later on every flip, its aimed shots off by up to 0.15 s, and one ball in seven that reaches a flipper gets no flip at all for 1.2 s) was celebrated in 14 / 13 of 24 first shows, lost a median 3 / 3 balls on the air, and put two different stories on the air in 1 / 1 (the first inside the first minute in 11 / 19).

**The judges' stranger.** A *judge* bot plays the way a headless judge does: it sees the table only on frame boundaries at 22 fps, acts on what it saw 150-250 ms earlier (no anticipation), lets one catch in eight go by, holds a flipper up too long one time in eight and taps at random while the ball is low. In 24 first shows of each episode it was celebrated in 2 / 3, lost a median 5 / 5 balls on the air (75th percentile 6 / 6), and had two different stories come true on the air inside the first minute in 0 / 0 (14 / 15 counting one set loose in the rehearsal); the director called 269 cues by voice for it.

**The judges' stranger, from the screen.** `tools/judge-eye.mjs` plays an episode's first show in Chromium on software GL from screenshots alone (0.7-0.9 a second; it finds the ball by frame differences and presses a flipper 150-250 ms after a frame shows it low). In 10 first shows (5 per episode, round 20; it also reads the banner, as a judge reads the screen, and flips the side a STAGE MAGNET banner names) the rehearsal cowbell rang on its flip in all 10, and a story came true on the air in all 10: the storm first in all 5 of *Pine Cone Station*, the horse first in all 5 of *The Lost Mine*, each on its own flip, 16-44 s after the director dared it (in the 8 runs logged in full, always a ball the stage magnet held). None of the 10 was celebrated: it lost 6-8 balls on the air and missed most cues, and each show ended as a plain good show.

**The broadcast never stalls, and something comes true about once a minute.** The longest stretch on the air with no voice and no music is 16.4-16.5 s in the median show and 16.5 s at the 90th percentile, for every bot and episode: after 5.5 s of quiet the director whispers to the cast, and an unanswered cue ends after 9 s (14 s in a first show, 12 s in a later one, plus 1-3 s for the farthest targets; a hit up to 1 s after the clock shows zero still counts). Counting only voices, the longest gap is 16.5 s (90th percentile). The director's cut is 4.6-5.3 minutes on the air (median per bot and episode). *Curious* gets 5 things coming true a show (reds and multiball, median), 29-37 s apart (median gap), *Chaos* 5-6 a show, 20.1-20.5 s apart. **Is one aimed shot enough?** Of the cradle-and-flip shots the bots took at a lit red on the air, 62-68% put it on the air (308 shots by *Curious* and *Chaos*), and 91-100% of those that reached the red.

Every bot show reaches the closing line and the paper; a drain after the third stand-by ball signs a show off early, in 0-7 of 24 first shows per bot and episode. The rehearsal takes 27.3-30.9 s (median per bot and episode; 90th percentile 31.1-45.2 s); in it the bots rang the cowbell at a median of 14.5-20.1 s from the first press. Ball life (mean) is 35-37 s for Flailing, 65-74 s for Late beginner, 72-76 s for Tracking, 68-77 s for Curious, 87-91 s for Clean and 76-86 s for Chaos. While the cast covers a wrong sound, the ad-lib pays 2,635-10,500 listeners a show (bot means, shows with a cover). The bots get 6.6-10.8 outlane saves a show (means per bot and episode). The bots launch blind, so none of these numbers include a skill shot.

**The paper is checked against the show.** `tools/paper-check.mjs` rebuilds every number and sentence on the morning paper (the dare and twist lines included) from what the player saw during that show (events, banners, the score log and the cue log) and flags any claim the show does not back. On all 288 first shows: 0 untrue; on all 288 later shows: 0 untrue.

**The closing line** was reached in all 288 first shows and ran 24.4 to 28.3 s (10th to 90th percentile, per bot and episode); the median show had 2-4 things back on the table for the curtain call. It was at most 25% of a show's listeners (90th percentile). Ball search fired 0 times in all bot shows.

**Show length with every line** (Clean bot, 8 shows per episode): 443 s on the air for Episode 202 and 554 s for Episode 201 (medians). A missed cue runs its whole clock and a hit ends it at once, so a show runs shorter the better it is played.

**The director's show dares and twists** (later shows; a first show has neither). Bots made the dare in 7 of 48 shows (*Flailing*), 23 (*Late beginner*), 19 (*Tracking*), 22 (*Curious*), 14 (*Clean*, which never hunts orbits or lanes) and 20 (*Chaos*). By dare, made of set, all bots: KNOCK then DOOR OPEN ×4 5/16, 25 PHONE rings 1/14, four in a row 10/16, two BACK TO BACKS 15/35, FOOTSTEPS three times 15/38, 90 s without a drain 20/32, two jackpots 11/27, 150 turns 1/42, A-I-R twice 15/32, three orbits 12/36. The twist was called in 96-100% of shows (per bot and episode; a show already on its stand-by balls by then gets none) and paid on average: Gold Strike 3,463, Sponsor's Minute 4,130, Studio Audience 7,375, Cave-In 5,855 (2 of 3 targets found), Double Time 3,925, The Chase 7,125 (2.3 of 3 found), Fire Watch 4,875 listeners. Fire Watch came up in 28 of the 144 Episode 201 shows.

**Fun audit** (the same 288 shows, first 180 s of each). A second counts as dead when nothing happens in it: no hit, no rollover or spinner, no lit cue and no line playing. The median show has 3-7 dead seconds in 180, its longest dead stretch is 1-3 s (median; 90th percentile at most 4 s), and stretches of 4 s or more come 0-0.2 times a show. Counting lines as nothing, *Tracking* has 28-29 quiet seconds of 180 and *Late beginner* 28-34. **Named combos** per later show for *Tracking* and *Late beginner*: Quick Draw 1.3-1.6, Back to Back 0.9-1.2, Round Trip 0-0.2 (means). **FOOTSTEPS** pays 2.5-4 times a show (all bots, means) and relights an outlane SAVE 0-0.4 times; the WIND MACHINE turns 74-189 times a show (medians) and starts 28-72 sounds a show, at most 3 in any one second (90th percentile).

## How the show is made

The cast is 308 recorded lines (ElevenLabs voices; the game plays the files and makes no calls to ElevenLabs). 96 of them are only heard if you set something loose: 71 covers for a wrong sound and 25 alternate takes for a scene with the cow, horse or storm on. Measured by `tools/voice-proof.mjs` (Chromium decodes every line) and `tools/show-sim.mjs`:

- **How fast the cast covers** (simulated shows: stubbed audio playing the game's own audio schedule, with each cover line's first audible sample decoded in Chromium): from the shot that puts a red on the air to the first audible sample of the cover line, on the audio clock: 639 ms median, 685 ms at the 95th percentile (784 covers in 288 simulated bot shows). The wrong sound effect itself has the first 550 ms. The cover lines for the lit red target are decoded while the cue is lit, and a wrong sound during a line stops the line.
- **How close the caption highlight is to the voice:** the lit word follows the ElevenLabs character timestamps of each recording. Checked against an independent ElevenLabs Scribe transcript of the same files (199 lines, 2,158 words where both agree on every word): 19 ms median error, 60 ms at the 95th percentile. Spread evenly over each clip it would be 206 ms median and 1,044 ms at the 95th percentile. Played from the first sample instead, the highlight would run 120 ms early (median); lines start 30 ms before the first word.
- **Waveform check:** the first timestamped word sits 29 ms (median) from the first audible sample of the file.
- **Table sounds** are made in code (no recordings, no voice service): each hit is a few milliseconds of bright noise for the strike, a sine that drops fast in pitch through a soft saturator for the weight, and a filtered rattle or ring; `tools/sfx-mix.mjs` renders each through the game's own mixer in Chromium and measures it. The table ducks 12 dB under a line so the cast stays on top.
- **How the recordings were made:** the generation scripts are in `tools/elevenlabs/` and are never run by the game: `voices.py` (designs the cast's voices from `voice_specs.json` and saves their IDs), `gen_lines.py` (every script line with character timestamps, voice IDs in `script/voices.json`), `gen_sfx.py` (sound effects from `sfx_prompts.json`), `stt.py` (the Scribe transcripts used for the highlight check) and `audio_qa.py`. They read the key from the `ELEVENLABS_API_KEY` environment variable; no key is in the repo.

The credits carry the same numbers as a short card.

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 5.7 s and 4.6 s in two runs; the page `load` event at 0.57-0.6 s; 422 kB fetched before play-ready. Audio streams in the background in show order (6.1 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 144-154 ms after Space.

**Build:** 1,137 kB of JavaScript (340 kB gzipped), 11.8 MB of audio, 13.1 MB in all.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. The cradle-aim table reaches all 20 scoring objects it aims for on purpose. 3,159 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down, 0 with it up. 1,981 more dropped on a 4 mm grid around the flippers with nobody flipping for 8 s: 0 came to rest on the flipper tips or between them with the post down, 0 with it up (1,972 drops; the post kicked 1,088 resting balls back into play), so ball search never has to step in.

**Browser checks** (on `npm run build:test`; the public build has no test hooks). `tools/check.mjs` plays both episodes in Chromium, switches shows, reloads mid-show and resumes: no page or console errors. `tools/paper-flow.mjs` ends shows and checks that the paper never traps the player, that a flop unlocks A Rough Night and that a second show skips the rehearsal. `tools/newcomer.mjs` plays the first 90 s of each episode like a newcomer at 1280×720 and 1920×1080 and screenshots every second. `tools/flow-check.mjs` starts with Space and with the GO button, checks the backglass, lets the rehearsal cowbell pass, checks that the paper ignores input for 2 s and that Space never restarts, that **AGAIN** goes straight to air, that a stray hit only rattles a red (and blinks its arrow) while an aimed shot puts it on the air, that the paper prints the dare and twist, drains, reloads and resumes, and cradles a ball to check the shot guide.

## Build

```
npm install
npm run build        # type check, then the site in site/ (no test hooks)
npm run build:test   # the same site with the test hooks (window.__b36 and friends) that the browser tools drive
npm run test:sim     # physics: tunnels and the cradle-aim table
node tools/show-sim.mjs 24 all 2    # bot shows (flail, dumb, track, aim, chaos) on Episode 202
node tools/stuck-scan.mjs post      # resting-ball scan with the up-post raised
node tools/make-cut.mjs             # checks and writes the director's cut into the episode files
node tools/make-numbers.mjs         # every number on this page, into numbers.json (needs playwright)
node tools/cow-gif.mjs              # docs/cow.gif from the test build (needs playwright and ffmpeg-static)
node tools/make-docs.mjs            # this page and the two numbers in the README, from numbers.json
```

Vite, TypeScript and three.js. The pinball physics is a custom 2D simulation in the table plane (swept collisions, capsule flippers at 50 rad/s), seeded so tests repeat. The game makes no network calls while it runs except the optional OpenGame leaderboard.

