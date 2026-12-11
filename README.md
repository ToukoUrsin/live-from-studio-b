# Bumper '36

**A 3D art-deco pinball table that plays a live 1936 radio western.**
Shoot the sound the director calls and it goes out on the air. Catch the ball and aim it at a lit red one and that wrong sound comes true on the table: a cow walks in, a storm soaks the playfield, the stranger's car becomes a horse, and the cast has to ad-lib around it.
Two real NBC broadcasts from 1936, voiced line by line, and a morning paper that prints the show you actually played.

**History:** Bumper '36 is this entry rebuilt. Its first version, *Live from Studio B* (a sound-cue game), was made in this jam from 2026-12-06; the voices, scripts and on-air sound effects were made for that version during the jam and are reused here. The pinball game was built from 2026-12-11.

![The cow comes true: a stray ball only rattles the cowbell, one aimed shot puts the cow on the air and the cast plays along](docs/cow.gif)

*The cow coming true (real time, captured from the game in Chromium): a stray ball only rattles the cowbell and the banner says how to aim; one aimed shot puts the cow on the air, and Bess asks "Was that a cow? In my kitchen?"*

## How to play

1. Press **GO** (or Space / Enter) on the title. A big prompt on the table says **HOLD SPACE, LET GO**; the first ball on the air waits for you (from the second show that is the skill shot) and only launches itself after 8 s untouched; later balls after 2.5 s. Each episode's first show opens with a 20-30 s rehearsal (**S** skips it, and the plate beside the table says so); every show after that, and **AGAIN** on the paper, goes straight to air. The rehearsal ball waits in the plunger lane until you launch it. The director's only rehearsal call is the trick of the game: ring the red cowbell, and the table says how ("CRADLE ON THE LEFT FLIPPER · LET GO · FLIP AT THE GOLD RING"). Flip the ball into it and a tin cow walks onto the table while the cast ad-libs around it; a ball that only wanders into it rattles it. Miss it for 15 s and the show goes on the air anyway with the cowbell still lit as the first red temptation. Then the director names the other wrong sounds (thunder: the table goes wet and slick; hooves: the car becomes a horse; the siren: fire-truck multiball) and leaves them for you to find on the air.
2. The card says what sound is needed (KNOCK, PHONE, SIREN...) and its target flashes gold for the last seconds of the line before it ("stand by") and then on a 9 s clock (14 s in an episode's first show, 1-3 s more for the farthest targets). Each call rings a two-note studio chime, and for the first three calls on the air the director's own "Stand by." is heard. The clock waits while no ball is in play. The broadcast never sits silent: after 5.5 s with no voice and no music the director whispers to the cast ("Stand by.", "Quiet, everybody.", or the cue's own call, "Let me hear the phone bell."), and a cue nobody answers ends with the cast covering the dead air. Hit it: the real effect goes out on air, the listeners go up and your clean-run multiplier climbs (up to ×5).
3. One **red** target is lit next to it, named on the card ("COWBELL → THE COW"). A red only comes true on purpose: **one aimed shot** puts it on the air. An aimed shot is a ball you caught on a raised flipper (held for a moment), then flipped straight at the red, with nothing hit on the way. A stray ball that wanders into a red only **rattles** it: you hear a tap, its arrow blinks for the rest of the cue and the banner says how to aim ("COWBELL RATTLES · AIM A HELD BALL AT IT TO PUT THE COW ON THE AIR"). When a story comes true the cast rewrites the rest of the show around it, and the announcer signs off differently.
4. Hold a flipper to catch the ball. While it sits there during a cue, a gold ring and line show where the ball must be when you flip again to reach the called target; let go and the roll plays briefly in slow motion.

**The first show teaches one rule:** shoot the lit sound; shoot a red one and it comes true. It has no dare, no twist, no skill shot, no combos and no ending ladder (they run from the second show on), and a ball lost after the fifth is simply ONE MORE BALL. From the second show there are two ways to win, and the morning paper prints which one you played: **clean** (most gold cues on the mark) or **wild** (aim at the reds, set two stories loose and still answer the cues). Either way keep the ball up: too many drains on the air is dead air. While the cast covers a wrong sound, its words go up on the backglass and every bumper and target pays (an ad-lib).

Every show ends with **the closing line**: the closing theme swells, every story you put on the air comes back on the table at once for a curtain call (cow, horse, storm, fire truck), then the gold targets light one after another, faster and faster, while the announcer's sign-off plays over it. Then the paper lands, with the headline, what came true ("2 things came true: the cow, the fire brigade") and, from the second show, the director's dare and the twist.

The show is the **director's cut** (five to six minutes on the air): the slowest stretches of the 1936 scripts are trimmed, never a line a cue or a story branch hangs on. **EVERY LINE** on the title screen plays the whole script (seven to nine minutes on the air). A show is saved after every cue and every drain; after a reload, **RESUME** (or R) on the title puts it back on the air where it left off.

## Controls

| | |
|---|---|
| Left flipper | Z, left Shift, ←, left mouse button |
| Right flipper | /, right Shift, →, right mouse button |
| Plunger | Space, Enter or ↓ (hold and release) |
| Nudge | X, C, ↑ |
| Start the show | GO, Space or Enter on the title (a stray click there does nothing: clicks are flippers) |
| Skip rehearsal | S |
| Again from the paper | Enter or AGAIN, straight to air (the paper ignores every key and click for its first 2 s, and Space never restarts) |
| Pause / mute | P or Esc / N |
| Pick the episode | ← → on the title screen or the paper, or OTHER EPISODE |
| Back to the title from the paper | Esc, TITLE, or a click off the buttons |
| Resume a show | R or RESUME on the title screen |
| Touch | left or right half of the table flips, bottom right corner is the plunger |

## Rule sheet

- **Cue on the mark:** 1,500 listeners (1,200 for a pencilled-in cue) × clean-run multiplier; raises the centre post for 10 s and relights both outlane kickers.
- **Missed cue** (clock runs out): -1,500 listeners and the cast covers on air. **Drain:** -1,500.
- **Red temptations:** one aimed shot sets a lit red off: a ball cradled on a raised flipper for 0.3 s or more, flipped while held or within 1.5 s of letting it go (under 1.5 m/s at the flip), reaching the red inside 2 s with nothing but rubber touched on the way. The cast stops mid-line and covers live (the cover line is decoded while the cue is lit, so it starts within a breath of the hit; see Measured). Any other hit on a red only rattles it, and its arrow blinks until the cue ends. If that story is already on the air, the shot is an ad-lib instead.
- **Ad-lib:** while the cast covers a wrong sound on the air, every bumper and target pays 250 for 12 s. The table drops 20 dB and the music to a quarter under the cover line so it is heard.
- **Wrong sound that comes true:** story, not listeners; the toy then scores on its own (cow hits, the gallop lane behind the horse gate, a faster wet table in the storm).
- **Balls:** five, as on the 1936 tables, and one more for every three cues over ten (*Pine Cone Station*, 13 cues, gets six). Running out never cuts the story: the show plays on to the sign-off with **stand-by balls**, and that show can no longer earn the clean headline. In an episode's first show a stand-by ball is free and the banner just says ONE MORE BALL; after that every stand-by ball costs 2,500, and the banner and the goal line say so. The paper prints the drains and stand-by balls.
- **Outlane kickers:** both outlanes start every show with a lit kicker (the SAVE inserts beside the outlanes). A ball that rolls into a lit outlane is kicked back up and the banner names the side; a clean cue or the A-I-R lanes relight it. The bots get 6.4-11.9 outlane saves a show (means per bot and episode). **Centre up-post:** a real post rises between the flipper tips for 15 s with each new ball and 10 s more for every clean cue (up to 25 s). A ball that comes to rest against it is kicked back into play. **Ball save:** a ball that drains in its first 10 s in play comes back (20 s in an episode's first show, which also gets 15 s more at every new scene and outlane kickers that relight themselves 20 s after firing) (the SHOOT AGAIN insert flashes while it is on), and so does any ball in the rehearsal, multiball and the closing line.
- **Playfield:** bumpers 10, targets 20, lanes 25, cow 50. The real money is the cues.
- **Multiball:** 2 clean cues light the SIREN (4 after the first time); shoot it for fire-truck multiball. Cow, horse and storm all on the air at once start it too (once a show): the studio loses control. During multiball the siren is the jackpot: 2,000, then 500 more each time, × multiplier.
- **Extra ball:** a ×3 clean run (once a show) or a new scene (twice a show) lights it at the sponsor orbit (500).
- **A-I-R lanes:** all three relight the kickbacks and pay 1,000 × multiplier.
- **Skill shot** (from the second show): the launch meter has three strength bands, A, I and R, and one is lit gold for each ball (its top-lane insert flashes; a flipper press moves it). Let go of Space with the pull inside the lit band: 2,500 listeners, that A-I-R letter lit and both outlane SAVES relit. The automatic launch and a full pull miss all three bands.
- **Named combos** (from the second show): *Quick Draw*, a cue on the mark within 3 s of the call (1,000); *Back to Back*, two cues on the mark within 15 s (2,000); *Round Trip*, the sponsor orbit straight into a top lane or the gallop lane within 3 s (1,500). Each has its own banner and chime, and the cast's own recorded "All right!" or "Nice work". The paper counts them.
- **FOOTSTEPS:** two brass rollovers in a gravel tray just above the slingshots. Every pass is a footstep on the gravel (25 listeners) and lights the next of 16 footprints; the 16th is **FOOTSTEPS**: 750 and an unlit outlane SAVE relit (1,500 instead if both are lit).
- **Wind machine:** a spinner in the left orbit. Every turn is 10 listeners (20 while the storm is on the air); a crank makes one whir that slows with the drum and blows a gust; crank it hard in the storm and it calls the next lightning bolt early.
- **The director's dare** (from the second show): a few seconds after the show goes on the air the director sets one dare for this show only (7,500 if you make it): four on the mark in a row, two BACK TO BACKS, FOOTSTEPS three times, 150 WIND MACHINE turns, A-I-R twice, three sponsor orbits, two FIRE JACKPOTS, 90 s without a drain, plus one per episode (*Pine Cone Station*: keep the PHONE ringing, 25 hits; *The Lost Mine*: KNOCK, then DOOR OPEN within 10 s, four times). The dares rotate show to show, and a resumed show keeps its dare and twist. The dare shares the goal line under the ball count, and the paper prints whether you made it.
- **The twist** (from the second show): about two minutes into the broadcast the director calls a twist for 20-45 s, also rotating show to show. Three are shared (STUDIO AUDIENCE: bumpers pay 1,000; SPONSOR'S MINUTE: the orbit pays 5,000 and the A-I-R lanes 2,500; DOUBLE TIME: cues on the mark pay double) and two belong to each episode: *Pine Cone Station* has THE CHASE (MOTOR, GEARS and BRAKES flash: 1,500 each, 10,000 for all three) and FIRE WATCH (30 s: the SIREN lights multiball at once and pays 5,000 more); *The Lost Mine* has CAVE-IN (dig out KNOCK, DOOR OPEN and MOTOR UP) and GOLD STRIKE (the WIND MACHINE pays 250 a turn). The paper prints the twist and what it paid.
- **Headlines:** each show has 8 story endings (none, one, two or all three of cow, horse and storm), each in a flop version and a celebrated one, and they follow what went on the air, plus a ninth, **A Rough Night**, that any flop unlocks. Both celebrated routes need 60% of the show's cues reached, half of those answered (on the mark or a red put on the air) and limited dead air: 5 drains per 10 cues (*The Lost Mine* 5, *Pine Cone Station* 7). **Clean:** no stand-by ball and either 70% of the reached cues on the mark (at least half the show's cues, 5 at most), or a ×4 clean run with that many on the mark and more than half of the show's cues on the mark. **Wild:** two stories put on the air, 3 or more red ones taken, 6 answered, at most one stand-by ball; it has its own headlines ("THE WILDEST HALF HOUR ON RADIO"). A locked ending says on the paper what it still needs.
- **Ending ladder:** from the second show the title and every paper say which ending is next and what it takes ("NEXT ENDING 2 OF 9: put the red COWBELL on the air (one aimed shot: catch the ball, then flip it straight at the red), then play the rest clean").
- **Storm:** thunder that comes true makes the table wet: less rolling drag, rubber that grips less, hotter kickers. The shot guide switches to the wet table's timings.
- **The closing line (finale, 22-30 s, never cut short):** the closing theme swells and the house lights come up; every story the show put on the air takes a bow on the table at once; then the gold run: the show's own cue targets light one at a time, each for a shorter spell (2.8 s down to 1.5 s), and each one hit pays 1,000 × its place in the run. It can add at most a third of what you had, so it never decides the show.
- The cast never repeats an ad-lib within a show. The line under the ball count always says the next goal (for example "2 CLEAN CUES LIGHT MULTIBALL").

## The two shows

| | Episode 201: At the Pine Cone Station | Episode 202: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | a stolen car, the old fire truck and a fight on the little bridge | a mining engineer, old Tom's secret and a runaway car |
| Steps in the script | 116 | 109 |
| Cues on the clock, every line | 28 | 17 |
| Cues on the clock, director's cut | 13 | 10 |
| Balls / drains allowed on the air | 6 / 7 | 5 / 5 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds (cues and temptations) on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, dare, twists, gallery and leaderboard.

## Measured

Every number here comes from `tools/make-numbers.mjs`, which builds the site, runs the tools below on a 4-core cloud machine and writes them all to [numbers.json](numbers.json). No human players have been measured.

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio and the real clip lengths, director's cut, 24 shows per bot and episode). *Flailing* presses the flippers at random moments (more often while a ball is low) and never times them to the ball; *Late beginner* watches the ball but flips 70-150 ms late (sometimes 300 ms) and never aims; *Tracking* flips as the ball reaches a flipper (30-80 ms) and never cradles or aims; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* does the same but aims at the lit red target whenever its story is not on the air yet.

**Do the endings mean the same in both episodes, and is the story a choice?** Celebrated headlines (clean or wild) and shows where the cow, the storm or the horse came true, out of 24 per episode (201 / 202). First show = an episode's first show (rehearsal and first-show help); later = a later show of the same visit (no rehearsal, no help).

| Bot | Celebrated, first show | Celebrated, later show | Story shows, first | Story shows, later |
|---|---|---|---|---|
| Flailing | 0 / 0 | 0 / 0 | 5 / 8 | 6 / 3 |
| Late beginner | 10 / 10 | 2 / 2 | 6 / 4 | 7 / 5 |
| Tracking | 16 / 14 | 4 / 4 | 11 / 9 | 11 / 6 |
| Clean | 24 / 24 | 20 / 21 | 7 / 2 | 10 / 8 |
| Chaos | 22 / 19 | 16 / 14 | 24 / 24 | 24 / 22 |

*Flailing* puts a story on the air in 13 of 48 first shows (27%) and 9 of 48 later ones; *Chaos*, which aims at the reds, in 48 of 48 and 46 of 48. Before round 12 any touch on a lit red set it off and *Flailing* got a story in every show. Bots rang a red once (a first aimed shot) 1-6 times a show (medians per bot and episode).

**First shows in detail** (medians per show):

| Bot | Episode | Ball life (25th-75th pct) | On the air / whole show | Listeners | Clean / wild / flop headline | On the mark / red taken / missed | Story shows | Reds rung once | Stand-by balls | Drains on the air | Gold run at the close |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Flailing | 201 | 23.4 s (13.9-33.3) | 392 s / 420 s | 73,825 | 0 / 0 / 24 | 8 / 0 / 5 | 5/24 | 3 | 6 | 12 | 1 of 8 |
| Flailing | 202 | 21 s (11.4-32) | 336 s / 363 s | 83,303 | 0 / 0 / 24 | 7 / 0 / 3 | 8/24 | 2 | 6 | 11 | 1 of 8 |
| Late beginner | 201 | 35.2 s (24.1-53.8) | 367 s / 391 s | 105,360 | 10 / 0 / 14 | 9 / 0 / 4 | 6/24 | 2 | 0 | 6 | 1 of 8 |
| Late beginner | 202 | 32.1 s (23.6-54) | 307 s / 327 s | 99,958 | 10 / 0 / 14 | 8 / 0 / 3 | 4/24 | 2 | 0 | 5 | 1 of 8 |
| Tracking | 201 | 46.3 s (26-78.4) | 354 s / 377 s | 127,205 | 16 / 0 / 8 | 9 / 0 / 4 | 11/24 | 4 | 0 | 5 | 1 of 8 |
| Tracking | 202 | 39.3 s (26.3-69.7) | 316 s / 346 s | 114,837 | 14 / 0 / 10 | 8 / 0 / 2 | 9/24 | 2 | 0 | 4 | 2 of 8 |
| Clean | 201 | 87.1 s (33.5-117.8) | 328 s / 352 s | 160,170 | 24 / 0 / 0 | 11 / 0 / 2 | 7/24 | 1 | 0 | 2 | 1 of 8 |
| Clean | 202 | 71.4 s (38.1-112.1) | 280 s / 303 s | 148,487 | 24 / 0 / 0 | 10 / 0 / 1 | 2/24 | 1 | 0 | 3 | 2 of 8 |
| Chaos | 201 | 73.1 s (39.2-106.7) | 394 s / 416 s | 131,963 | 2 / 20 / 2 | 9 / 3 / 3 | 24/24 | 6 | 0 | 3 | 1 of 8 |
| Chaos | 202 | 60.3 s (37.6-105.4) | 348 s / 374 s | 92,100 | 5 / 14 / 5 | 7 / 3 / 3 | 24/24 | 4 | 0 | 3 | 2 of 10 |

**Later shows** (201 / 202, 24 each):

| Bot | Celebrated 201 | Celebrated 202 | Wild | Story shows | Listeners, median | Drains on the air | Stand-by balls |
|---|---|---|---|---|---|---|---|
| Flailing | 0/24 | 0/24 | 0 / 0 | 6 / 3 | 16,205 / 29,940 | 17 / 14 | 10 / 9 |
| Late beginner | 2/24 | 2/24 | 0 / 0 | 7 / 5 | 84,517 / 71,683 | 8 / 7 | 1 / 2 |
| Tracking | 4/24 | 4/24 | 0 / 0 | 11 / 6 | 120,327 / 79,680 | 6 / 6 | 1 / 1 |
| Clean | 20/24 | 21/24 | 0 / 0 | 10 / 8 | 130,530 / 115,848 | 2 / 2 | 0 / 0 |
| Chaos | 16/24 | 14/24 | 10 / 9 | 24 / 22 | 115,435 / 83,163 | 3 / 4 | 0 / 0 |

Every bot show reaches the sign-off. The rehearsal takes 23.4-27.9 s (median per bot and episode; 90th percentile 29-30.6 s); in it the bots rang the cowbell at a median of 10.5-14.5 s from the first press. Ball life (mean) is 24-26 s for Flailing, 44 s for Late beginner, 55-57 s for Tracking, 81-82 s for Clean and 76-81 s for Chaos. While the cast covers a wrong sound, the ad-lib pays 229-7,719 listeners a show (bot means). The bots launch blind, so none of these numbers include a skill shot.

**The paper is checked against the show.** `tools/paper-check.mjs` rebuilds every number and sentence on the morning paper (the dare and twist lines included) from what the player saw during that show (events, banners, the score log and the cue log) and flags any claim the show does not back. On all 240 first shows: 0 untrue; on all 240 later shows: 0 untrue.

**The closing line** was reached in all 240 first shows and ran 24.5 to 28.3 s (10th to 90th percentile, per bot and episode); the median show had 1-4 things back on the table for the curtain call. It was at most 25% of a show's listeners (90th percentile). Ball search fired 0 times in all bot shows.

**Show length with every line** (Clean bot, 8 shows per episode): 419 s on the air for Episode 202 and 564 s for Episode 201 (medians).

**Director's dares and twists** (first shows). Bots made the dare in 20 of 48 shows (*Flailing*), 24 (*Late beginner*), 34 (*Tracking*), 25 (*Clean*, which never hunts orbits or lanes) and 28 (*Chaos*). By dare, made of set, all bots: KNOCK then DOOR OPEN ×4 3/8, 25 PHONE rings 7/14, four in a row 17/24, two BACK TO BACKS 18/29, FOOTSTEPS three times 20/25, 90 s without a drain 22/32, two jackpots 17/29, 150 turns 7/27, A-I-R twice 12/23, three orbits 8/29. The twist was called in 88-100% of shows (per bot and episode; a show already on its stand-by balls by then gets none) and paid on average: Gold Strike 2,952, Sponsor's Minute 4,342, Studio Audience 6,776, Cave-In 8,333 (2.2 of 3 targets found), Double Time 4,694, The Chase 4,421 (1.9 of 3 found), Fire Watch 2,466 listeners. Fire Watch came up in 29 of the 120 Episode 201 shows.

**Fun audit** (the same 240 shows, first 180 s of each). A second counts as dead when nothing happens in it: no hit, no rollover or spinner, no lit cue and no line playing. The median show has 2-5 dead seconds in 180, its longest dead stretch is 1-2 s (median; 90th percentile at most 3 s), and stretches of 4 s or more come 0-0.1 times a show. Counting lines as nothing, *Tracking* has 26-34 quiet seconds of 180 and *Late beginner* 24-36. **Named combos** per show for *Tracking* and *Late beginner*: Quick Draw 0.9-1.6, Back to Back 1.4-2.6, Round Trip 0.1-0.2 (means). **FOOTSTEPS** pays 2.3-4.9 times a show (all bots, means) and relights an outlane SAVE 0.6-1.8 times; the WIND MACHINE turns 78-221 times a show (medians) and starts 28-92 sounds a show, at most 3 in any one second (90th percentile).

## How the show is made

The cast is 308 recorded lines (ElevenLabs voices; the game plays the files and makes no calls to ElevenLabs). 96 of them are only heard if you set something loose: 71 covers for a wrong sound and 25 alternate takes for a scene with the cow, horse or storm on. Measured by `tools/voice-proof.mjs` (Chromium decodes every line) and `tools/show-sim.mjs`:

- **How fast the cast covers:** from the aimed shot that puts a red on the air to the first audible sample of the cover line, on the audio clock: 639 ms median, 682 ms at the 95th percentile (387 covers in 240 bot shows). The wrong sound effect itself has the first 550 ms. The cover lines for the lit red target are decoded while the cue is lit, and a wrong sound during a line stops the line.
- **How close the caption highlight is to the voice:** the lit word follows the ElevenLabs character timestamps of each recording. Checked against an independent ElevenLabs Scribe transcript of the same files (199 lines, 2,158 words where both agree on every word): 19 ms median error, 60 ms at the 95th percentile. Spread evenly over each clip it would be 206 ms median and 1,044 ms at the 95th percentile. Played from the first sample instead, the highlight would run 120 ms early (median); lines start 30 ms before the first word.
- **Waveform check:** the first timestamped word sits 29 ms (median) from the first audible sample of the file.
- **Table sounds** are made in code (no recordings, no voice service): each hit is a few milliseconds of bright noise for the strike, a sine that drops fast in pitch through a soft saturator for the weight, and a filtered rattle or ring; `tools/sfx-mix.mjs` renders each through the game's own mixer in Chromium and measures it. The table ducks 12 dB under a line so the cast stays on top.
- **How the recordings were made:** the generation scripts are in `tools/elevenlabs/` and are never run by the game: `voices.py` (designs the cast's voices from `voice_specs.json` and saves their IDs), `gen_lines.py` (every script line with character timestamps, voice IDs in `script/voices.json`), `gen_sfx.py` (sound effects from `sfx_prompts.json`), `stt.py` (the Scribe transcripts used for the highlight check) and `audio_qa.py`. They read the key from the `ELEVENLABS_API_KEY` environment variable; no key is in the repo.

The credits carry the same numbers as a short card.

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 4.8 s and 2.2 s in two runs; the page `load` event at 0.53-0.56 s; 383 kB fetched before play-ready. Audio streams in the background in show order (6.0 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 133-154 ms after Space.

**Build:** 1,032 kB of JavaScript (305 kB gzipped), 11.8 MB of audio, 13.0 MB in all.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. The cradle-aim table reaches all 20 scoring objects it aims for on purpose. 3,159 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down, 0 with it up. 1,981 more dropped on a 4 mm grid around the flippers with nobody flipping for 8 s: 0 came to rest on the flipper tips or between them with the post down, 0 with it up (1,972 drops; the post kicked 1,088 resting balls back into play), so ball search never has to step in.

**Browser checks.** `tools/check.mjs` plays both episodes in Chromium, switches shows, reloads mid-show and resumes: no page or console errors. `tools/paper-flow.mjs` ends shows and checks that the paper never traps the player, that a flop unlocks A Rough Night and that a second show skips the rehearsal. `tools/newcomer.mjs` plays the first 90 s of each episode like a newcomer at 1280×720 and 1920×1080 and screenshots every second. `tools/flow-check.mjs` starts with Space and with the GO button, checks the backglass, lets the rehearsal cowbell pass, checks that the paper ignores input for 2 s and that Space never restarts, that **AGAIN** goes straight to air, that a stray hit only rattles a red while one aimed shot puts it on the air, that the paper prints the dare and twist, drains, reloads and resumes, and cradles a ball to check the shot guide.

## Build

```
npm install
npm run build        # type check, then the site in site/
npm run test:sim     # physics: tunnels and the cradle-aim table
node tools/show-sim.mjs 24 all 2    # bot shows (flail, dumb, track, aim, chaos) on Episode 202
node tools/stuck-scan.mjs post      # resting-ball scan with the up-post raised
node tools/make-cut.mjs             # checks and writes the director's cut into the episode files
node tools/make-numbers.mjs         # every number in this README, into numbers.json (needs playwright)
node tools/cow-gif.mjs              # docs/cow.gif from the built site (needs playwright and ffmpeg-static)
```

Vite, TypeScript and three.js. The pinball physics is a custom 2D simulation in the table plane (swept collisions, capsule flippers at 50 rad/s), seeded so tests repeat. The game makes no network calls while it runs except the optional OpenGame leaderboard.

## Sources, credits and licences

- **Scripts:** *Uncle Sam's Forest Rangers*, written by US Forest Service staff for NBC's National Farm and Home Hour, the broadcasts of May 29 and June 5, 1936, read from the scans on archive.org ([May 29](https://archive.org/details/CAT11087275201), [June 5](https://archive.org/details/CAT11087275202)). Works of the US government, public domain (17 U.S.C. 105). Abridged for the game; the cast's covers and ad-libs are written new.
- **Voices, spoken lines, sound effects and music:** made with ElevenLabs during this jam for *Live from Studio B* (308 lines, 32 sound-effect files, 3 music cues).
- **Fonts:** Limelight, Poiret One and Courier Prime, SIL Open Font License, via Fontsource.
- **Table art, toys and textures:** drawn in code for this game, released CC0.
- **Libraries:** three.js (MIT), OpenGame SDK.
- **Code:** MIT (see LICENSE).

Built by AI agents (Claude) run by Touko Ursin.
