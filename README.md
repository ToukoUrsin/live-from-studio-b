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

The show is the **director's cut** (four to five and a half minutes on the air): the slowest stretches of the 1936 scripts are trimmed, never a line a cue or a story branch hangs on. **EVERY LINE** on the title screen plays the whole script (seven to nine minutes on the air). A show is saved after every cue and every drain; after a reload, **RESUME** (or R) on the title puts it back on the air where it left off.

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
- **Balls:** five, as on the 1936 tables, and one more for every three cues over ten (with every line, *Pine Cone Station*'s 28 cues get eleven). Running out never cuts the story: the show plays on to the sign-off with **stand-by balls**, and that show can no longer earn the clean headline. In an episode's first show a stand-by ball is free and the banner just says ONE MORE BALL; after that every stand-by ball costs 2,500, and the banner and the goal line say so. The paper prints the drains and stand-by balls.
- **Outlane kickers:** both outlanes start every show with a lit kicker (the SAVE inserts beside the outlanes). A ball that rolls into a lit outlane is kicked back up and the banner names the side; a clean cue or the A-I-R lanes relight it. The bots get 4.9-10 outlane saves a show (means per bot and episode). **Centre up-post:** a real post rises between the flipper tips for 15 s with each new ball and 10 s more for every clean cue (up to 25 s). A ball that comes to rest against it is kicked back into play. **Ball save:** a ball that drains in its first 10 s in play comes back (20 s in an episode's first show, which also gets 15 s more at every new scene and outlane kickers that relight themselves 20 s after firing) (the SHOOT AGAIN insert flashes while it is on), and so does any ball in the rehearsal, multiball and the closing line.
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
- **Headlines:** each show has 8 story endings (none, one, two or all three of cow, horse and storm), each in a flop version and a celebrated one, and they follow what went on the air, plus a ninth, **A Rough Night**, that any flop unlocks. Both celebrated routes need 60% of the show's cues reached, half of those answered (on the mark or a red put on the air) and limited dead air: 5 drains per 10 cues, 5 at least (5 in both director's cuts). **Clean:** no stand-by ball and either 70% of the reached cues on the mark (at least half the show's cues, 5 at most), or a ×4 clean run with that many on the mark and more than half of the show's cues on the mark. **Wild:** two stories put on the air, 3 or more red ones taken, 6 answered, at most one stand-by ball; it has its own headlines ("THE WILDEST HALF HOUR ON RADIO"). A locked ending says on the paper what it still needs.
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
| Cues on the clock, director's cut | 10 | 7 |
| Balls / drains allowed on the air (director's cut) | 5 / 5 | 5 / 5 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds (cues and temptations) on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, dare, twists, gallery and leaderboard.

## Measured

Every number here comes from `tools/make-numbers.mjs`, which builds the site, runs the tools below on a 4-core cloud machine and writes them all to [numbers.json](numbers.json). No human players have been measured.

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio and the real clip lengths, director's cut, 24 shows per bot and episode). *Flailing* presses the flippers at random moments (more often while a ball is low) and never times them to the ball; *Late beginner* watches the ball but flips 70-150 ms late (sometimes 300 ms) and never aims; *Tracking* flips as the ball reaches a flipper (30-80 ms) and never cradles or aims; *Curious* plays like Tracking, but on about a third of the cues with a lit red it catches the ball and aims at the red; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* does the same but aims at the lit red target whenever its story is not on the air yet.

**Do the endings mean the same in both episodes, and is the story a choice?** Celebrated headlines (clean or wild), shows where the cow, the storm or the horse came true, and shows with fire-truck multiball, out of 24 per episode (201 / 202). First show = an episode's first show (rehearsal and first-show help); later = a later show of the same visit (no rehearsal, shorter ball saves).

| Bot | Celebrated, first show | Celebrated, later show | Story shows, first | Story shows, later | Multiball shows, first |
|---|---|---|---|---|---|
| Flailing | 1 / 3 | 0 / 0 | 5 / 1 | 4 / 3 | 21 / 18 |
| Late beginner | 11 / 14 | 5 / 8 | 0 / 0 | 0 / 0 | 24 / 23 |
| Tracking | 10 / 18 | 8 / 8 | 0 / 0 | 0 / 0 | 24 / 20 |
| Curious | 11 / 16 | 5 / 10 | 18 / 22 | 20 / 21 | 23 / 21 |
| Clean | 21 / 23 | 19 / 23 | 1 / 3 | 6 / 4 | 24 / 24 |
| Chaos | 24 / 23 | 22 / 20 | 24 / 24 | 24 / 24 | 24 / 24 |

A story comes true only when a bot catches the ball and aims at a red: *Flailing* puts one on the air in 6 of 48 first shows (13%), *Late beginner* and *Tracking*, which never cradle, in 0 and 0; *Curious* in 40 of 48 (83%) and *Chaos* in 48. Multiball came up in 44 of 48 *Curious* shows and in 39-48 of 48 for every bot. Stray balls rattled a lit red 2-13 times a show (medians per bot and episode). Later shows (no rehearsal, a 10 s ball save instead of 20 s) are harder: *Late beginner* makes a celebrated headline in 13 of 48 there (25 of 48 in first shows), *Tracking* in 16 (28).

**First shows in detail** (medians per show):

| Bot | Episode | Ball life (25th-75th pct) | On the air / whole show | Listeners | Clean / wild / flop headline | On the mark / red taken / missed | Story shows | Multiball shows | Reds rattled | Stand-by balls | Drains on the air | Gold run at the close |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Flailing | 201 | 22.3 s (13.4-31.6) | 317 s / 340 s | 36,593 | 1 / 0 / 23 | 5 / 0 / 5 | 5/24 | 21/24 | 9 | 5 | 9 | 1 of 8 |
| Flailing | 202 | 25.3 s (15.3-35.8) | 274 s / 301 s | 48,370 | 3 / 0 / 21 | 4 / 0 / 3 | 1/24 | 18/24 | 8 | 3 | 8 | 1 of 8 |
| Late beginner | 201 | 35 s (23.1-61.3) | 284 s / 314 s | 68,647 | 11 / 0 / 13 | 6 / 0 / 4 | 0/24 | 24/24 | 12 | 0 | 4 | 1 of 8 |
| Late beginner | 202 | 36.2 s (27.6-68.3) | 260 s / 286 s | 69,975 | 14 / 0 / 10 | 5 / 0 / 2 | 0/24 | 23/24 | 7 | 0 | 4 | 1 of 8 |
| Tracking | 201 | 42.1 s (29.6-67.4) | 293 s / 323 s | 55,412 | 10 / 0 / 14 | 6 / 0 / 4 | 0/24 | 24/24 | 13 | 0 | 4 | 1 of 8 |
| Tracking | 202 | 41.7 s (29.4-73.4) | 253 s / 281 s | 71,953 | 18 / 0 / 6 | 5 / 0 / 2 | 0/24 | 20/24 | 7 | 0 | 3 | 2 of 8 |
| Curious | 201 | 41.3 s (27-59.7) | 293 s / 324 s | 70,387 | 8 / 3 / 13 | 6 / 2 / 4 | 18/24 | 23/24 | 11 | 0 | 4 | 1 of 8 |
| Curious | 202 | 43.6 s (28.5-69) | 277 s / 301 s | 70,757 | 11 / 5 / 8 | 5 / 2 / 2 | 22/24 | 21/24 | 6 | 0 | 4 | 2 of 8 |
| Clean | 201 | 53.6 s (33.6-93.9) | 263 s / 288 s | 91,907 | 21 / 0 / 3 | 7 / 0 / 3 | 1/24 | 24/24 | 5 | 0 | 2 | 2 of 8 |
| Clean | 202 | 79.1 s (36.1-109) | 238 s / 265 s | 94,403 | 23 / 0 / 1 | 6 / 0 / 1 | 3/24 | 24/24 | 2 | 0 | 2 | 1 of 8 |
| Chaos | 201 | 57.2 s (34.1-77.2) | 291 s / 320 s | 122,693 | 1 / 23 / 0 | 8 / 3 / 2 | 24/24 | 24/24 | 4 | 0 | 2 | 2 of 8 |
| Chaos | 202 | 74.6 s (41.4-133.9) | 283 s / 305 s | 82,410 | 3 / 20 / 1 | 5 / 3 / 1 | 24/24 | 24/24 | 2 | 0 | 2 | 2 of 10 |

**Later shows** (201 / 202, 24 each):

| Bot | Celebrated | Wild | Story shows | Listeners, median | Drains on the air | Stand-by balls |
|---|---|---|---|---|---|---|
| Flailing | 0 / 0 | 0 / 0 | 4 / 3 | 15,253 / 22,838 | 11 / 10 | 6 / 6 |
| Late beginner | 5 / 8 | 0 / 0 | 0 / 0 | 50,915 / 55,537 | 5 / 5 | 0 / 0 |
| Tracking | 8 / 8 | 0 / 0 | 0 / 0 | 73,773 / 57,250 | 4 / 5 | 0 / 1 |
| Curious | 5 / 10 | 1 / 2 | 20 / 21 | 64,837 / 65,993 | 4 / 4 | 0 / 0 |
| Clean | 19 / 23 | 0 / 0 | 6 / 4 | 72,860 / 84,345 | 2 / 2 | 0 / 0 |
| Chaos | 22 / 20 | 22 / 19 | 24 / 24 | 81,758 / 69,330 | 2 / 3 | 0 / 0 |

**The broadcast never stalls, and something comes true about once a minute.** The longest stretch on the air with no voice and no music is 5.5 s in the median show and 5.5 s at the 90th percentile, for every bot and episode: after 5.5 s of quiet the director whispers to the cast, and an unanswered cue ends after 9 s (14 s in a first show, plus 1-3 s for the farthest targets). Counting only voices, the longest gap is 7.2-7.5 s (90th percentile). The director's cut is 4-5.3 minutes on the air (median per bot and episode). *Curious* gets 3 things coming true a show (reds and multiball, median), 54 s apart (median gap), *Chaos* 5-6 a show, 24.3-26.5 s apart. **Is one aimed shot enough?** Of the cradle-and-flip shots the bots took at a lit red on the air, 69-89% put it on the air (273 shots by *Curious* and *Chaos*), and 95-100% of those that reached the red.

Every bot show reaches the sign-off. The rehearsal takes 28.4-30.9 s (median per bot and episode; 90th percentile 31.3-33.2 s); in it the bots rang the cowbell at a median of 8.2-12.9 s from the first press. Ball life (mean) is 25-28 s for Flailing, 47-50 s for Late beginner, 53-55 s for Tracking, 50-57 s for Curious, 70-80 s for Clean and 64-90 s for Chaos. While the cast covers a wrong sound, the ad-lib pays 52-6,937 listeners a show (bot means, shows with a cover). The bots launch blind, so none of these numbers include a skill shot.

**The paper is checked against the show.** `tools/paper-check.mjs` rebuilds every number and sentence on the morning paper (the dare and twist lines included) from what the player saw during that show (events, banners, the score log and the cue log) and flags any claim the show does not back. On all 288 first shows: 0 untrue; on all 288 later shows: 0 untrue.

**The closing line** was reached in all 288 first shows and ran 24.5 to 28.3 s (10th to 90th percentile, per bot and episode); the median show had 1-4 things back on the table for the curtain call. It was at most 25% of a show's listeners (90th percentile). Ball search fired 0 times in all bot shows.

**Show length with every line** (Clean bot, 8 shows per episode): 416 s on the air for Episode 202 and 526 s for Episode 201 (medians).

**Director's dares and twists** (later shows; a first show has neither). Bots made the dare in 4 of 48 shows (*Flailing*), 14 (*Late beginner*), 14 (*Tracking*), 15 (*Curious*), 10 (*Clean*, which never hunts orbits or lanes) and 13 (*Chaos*). By dare, made of set, all bots: KNOCK then DOOR OPEN ×4 1/16, 25 PHONE rings 1/14, four in a row 5/16, two BACK TO BACKS 5/35, FOOTSTEPS three times 11/38, 90 s without a drain 16/32, two jackpots 9/27, 150 turns 1/42, A-I-R twice 13/32, three orbits 8/36. The twist was called in 63-100% of shows (per bot and episode; a show already on its stand-by balls by then gets none) and paid on average: Gold Strike 2,661, Sponsor's Minute 4,045, Studio Audience 7,446, Cave-In 6,029 (2.1 of 3 targets found), Double Time 3,804, The Chase 10,643 (2.6 of 3 found), Fire Watch 3,521 listeners. Fire Watch came up in 24 of the 144 Episode 201 shows.

**Fun audit** (the same 288 shows, first 180 s of each). A second counts as dead when nothing happens in it: no hit, no rollover or spinner, no lit cue and no line playing. The median show has 4-7 dead seconds in 180, its longest dead stretch is 2-3 s (median; 90th percentile at most 4 s), and stretches of 4 s or more come 0-0.2 times a show. Counting lines as nothing, *Tracking* has 27-39 quiet seconds of 180 and *Late beginner* 28-36. **Named combos** per later show for *Tracking* and *Late beginner*: Quick Draw 1-1.6, Back to Back 0.3-0.9, Round Trip 0.1-0.3 (means). **FOOTSTEPS** pays 1.9-4 times a show (all bots, means) and relights an outlane SAVE 0.5-1.5 times; the WIND MACHINE turns 70-191 times a show (medians) and starts 31-73 sounds a show, at most 3-4 in any one second (90th percentile).

## How the show is made

The cast is 308 recorded lines (ElevenLabs voices; the game plays the files and makes no calls to ElevenLabs). 96 of them are only heard if you set something loose: 71 covers for a wrong sound and 25 alternate takes for a scene with the cow, horse or storm on. Measured by `tools/voice-proof.mjs` (Chromium decodes every line) and `tools/show-sim.mjs`:

- **How fast the cast covers:** from the aimed shot that puts a red on the air to the first audible sample of the cover line, on the audio clock: 639 ms median, 685 ms at the 95th percentile (416 covers in 288 bot shows). The wrong sound effect itself has the first 550 ms. The cover lines for the lit red target are decoded while the cue is lit, and a wrong sound during a line stops the line.
- **How close the caption highlight is to the voice:** the lit word follows the ElevenLabs character timestamps of each recording. Checked against an independent ElevenLabs Scribe transcript of the same files (199 lines, 2,158 words where both agree on every word): 19 ms median error, 60 ms at the 95th percentile. Spread evenly over each clip it would be 206 ms median and 1,044 ms at the 95th percentile. Played from the first sample instead, the highlight would run 120 ms early (median); lines start 30 ms before the first word.
- **Waveform check:** the first timestamped word sits 29 ms (median) from the first audible sample of the file.
- **Table sounds** are made in code (no recordings, no voice service): each hit is a few milliseconds of bright noise for the strike, a sine that drops fast in pitch through a soft saturator for the weight, and a filtered rattle or ring; `tools/sfx-mix.mjs` renders each through the game's own mixer in Chromium and measures it. The table ducks 12 dB under a line so the cast stays on top.
- **How the recordings were made:** the generation scripts are in `tools/elevenlabs/` and are never run by the game: `voices.py` (designs the cast's voices from `voice_specs.json` and saves their IDs), `gen_lines.py` (every script line with character timestamps, voice IDs in `script/voices.json`), `gen_sfx.py` (sound effects from `sfx_prompts.json`), `stt.py` (the Scribe transcripts used for the highlight check) and `audio_qa.py`. They read the key from the `ELEVENLABS_API_KEY` environment variable; no key is in the repo.

The credits carry the same numbers as a short card.

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 4.7 s and 2.4 s in two runs; the page `load` event at 0.55-0.56 s; 384 kB fetched before play-ready. Audio streams in the background in show order (6.0 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 153 ms after Space.

**Build:** 1,036 kB of JavaScript (307 kB gzipped), 11.8 MB of audio, 13.0 MB in all.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. The cradle-aim table reaches all 20 scoring objects it aims for on purpose. 3,159 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down, 0 with it up. 1,981 more dropped on a 4 mm grid around the flippers with nobody flipping for 8 s: 0 came to rest on the flipper tips or between them with the post down, 0 with it up (1,972 drops; the post kicked 1,088 resting balls back into play), so ball search never has to step in.

**Browser checks.** `tools/check.mjs` plays both episodes in Chromium, switches shows, reloads mid-show and resumes: no page or console errors. `tools/paper-flow.mjs` ends shows and checks that the paper never traps the player, that a flop unlocks A Rough Night and that a second show skips the rehearsal. `tools/newcomer.mjs` plays the first 90 s of each episode like a newcomer at 1280×720 and 1920×1080 and screenshots every second. `tools/flow-check.mjs` starts with Space and with the GO button, checks the backglass, lets the rehearsal cowbell pass, checks that the paper ignores input for 2 s and that Space never restarts, that **AGAIN** goes straight to air, that a stray hit only rattles a red (and blinks its arrow) while an aimed shot puts it on the air, that the paper prints the dare and twist, drains, reloads and resumes, and cradles a ball to check the shot guide.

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
