# Bumper '36

Bumper '36 is a 3D art-deco pinball table that plays a live 1936 radio western: shoot the sound the director calls and it goes out on the air; shoot a lit wrong one and it comes true on the table, and the cast has to play along.

Two real NBC broadcasts of *Uncle Sam's Forest Rangers* (May 29 and June 5, 1936) are on the table, read by a voiced cast line by line while you play.

## How to play

1. The first ball launches itself (or hold **Space** and let go for the skill shot). The director runs a short rehearsal first: his first call is the trick of the game, "shoot the wrong one: the red cowbell". Hit it and a tin cow walks onto the table while the cast ad-libs around it; if you miss it for 20 s, the director drops it in on your next hit of anything. Then one right cue, and the show goes on the air with a clean table. **S** skips the rehearsal.
2. The card says what sound is needed (KNOCK, PHONE, SIREN...) and its target flashes gold for the last seconds of the line before it ("stand by") and then on a 12 s clock. The clock waits while no ball is in play. Hit it: the real effect goes out on air, the listeners go up and your clean-run multiplier climbs (up to ×5).
3. One **red** target is lit next to it, named on the card ("COWBELL → THE COW"). Any hit on it, ricochets included, and that wrong sound comes true: a cow walks onto the table, a storm soaks it, the stranger's car becomes a horse. The cast rewrites the rest of the show around it, and the announcer signs off differently. Nothing else on the table is a wrong sound.
4. Hold a flipper to catch the ball. While it sits there during a cue, a gold ring and line show where the ball must be when you flip again to reach the called target; let go and the roll plays briefly in slow motion.

There are two ways to win, and the morning paper prints which one you played: **clean** (every gold cue on the mark) or **wild** (shoot the red temptations straight off a flipper, set the stories loose and still answer every cue). Flailing gets the flop, even when the stories came loose by accident.

The show is the **director's cut** (five to six minutes on the air): the slowest stretches of the 1936 scripts are trimmed, never a line a cue or a story branch hangs on. **EVERY LINE** on the title screen plays the whole script (eight to ten minutes). A show is saved after every cue; after a reload, **RESUME** (or R) on the title puts it back on the air where it left off.

## Controls

| | |
|---|---|
| Left flipper | Z, left Shift, ←, left mouse button |
| Right flipper | /, right Shift, →, right mouse button |
| Plunger | Space, Enter or ↓ (hold and release) |
| Nudge | X, C, ↑ |
| Skip rehearsal | S |
| Pause / mute | P or Esc / N |
| Pick the episode | ← → on the title screen, or OTHER EPISODE |
| Resume a show | R or RESUME on the title screen |
| Touch | left or right half of the table flips, bottom right corner is the plunger |

## Rule sheet

- **Cue on the mark:** 1,500 listeners (1,200 for a pencilled-in cue) × clean-run multiplier; raises the centre post for 10 s and relights both outlane kickers.
- **Missed cue** (clock runs out): -1,500 listeners and the cast covers on air. **Drain:** -1,500.
- **Five balls**, as on the 1936 tables. Running out never cuts the story: a **stand-by ball** comes up at -2,500 listeners, the show plays on to the sign-off, and that show can no longer earn the clean headline. The paper prints the drains and stand-by balls.
- **Wrong sound that comes true:** story, not listeners; the toy then scores on its own (cow hits, the gallop lane behind the horse gate, a faster wet table in the storm).
- **Centre up-post:** a real post rises between the flipper tips for 15 s with each new ball and 10 s more for every clean cue (up to 25 s). A ball that comes to rest against it is kicked back into play. There is no invisible ball save outside the rehearsal, multiball and the closing line.
- **Playfield:** bumpers 10, targets 20, lanes 25, cow 50. The real money is the cues.
- **Multiball:** 2 clean cues light the SIREN (4 after the first time); shoot it for fire-truck multiball. During multiball the siren is the jackpot: 2,000, then 500 more each time, × multiplier.
- **Extra ball:** a ×3 clean run (once a show) or a new scene (twice a show) lights it at the sponsor orbit (500).
- **A-I-R lanes:** all three relight the kickbacks and pay 1,000 × multiplier. The skill shot (2,500) is the lit lane on the launch.
- **Storm:** thunder that comes true makes the table wet: less rolling drag, rubber that grips less, hotter kickers. The shot guide switches to the wet table's timings.
- **The closing line:** under the closing theme every sound on the table is live for 20 s (25 s with every line). It can add at most a third of what you had, so it never decides the show.
- **Headlines:** each show has 8 endings (none, one, two or all three of cow, horse and storm), each in a flop version and a celebrated one, and they follow what went on the air. Both celebrated routes need 60% of the show's cues reached and 65% of those answered on purpose (on the mark or a lit red one taken). **Clean:** no stand-by ball, a ×4 clean run, and 5 on the mark (or 3 on the mark and 7 answered). **Wild:** two stories set loose by straight flipper shots, 3 or more red ones taken, 6 answered, at most one stand-by ball; it has its own headlines ("THE WILDEST HALF HOUR ON RADIO"). A locked ending says on the paper what it still needs.
- The cast never repeats an ad-lib within a show. The line under the ball count always says the next goal (for example "2 CLEAN CUES LIGHT MULTIBALL").

## The two shows

| | Episode 201: At the Pine Cone Station | Episode 202: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | a stolen car, the old fire truck and a fight on the little bridge | a mining engineer, old Tom's secret and a runaway car |
| Steps in the script | 116 | 109 |
| Cues on the clock, every line | 28 | 17 |
| Cues on the clock, director's cut | 13 | 10 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds (cues and temptations) on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, gallery and leaderboard.

## Measured

Every number here comes from `tools/make-numbers.mjs`, which builds the site, runs the tools below on a 4-core cloud machine and writes them all to [numbers.json](numbers.json).

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio and the real clip lengths, director's cut, 24 shows per bot and episode). *Random* flips late (70-150 ms, sometimes 300 ms) and never aims; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* does the same but goes for the lit red target whenever its story is not on the air yet. Medians per show.

| Bot | Episode | Ball life, median (25th-75th pct) | On the air / whole show, median | Reached the sign-off | Listeners, median | Clean / wild / flop headline | On the mark / red taken / missed | Things that came true | Of them shot on purpose | Stand-by balls | Drains on the air |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Random | 201 | 23.9 s (10.6-46.3) | 347 s / 390 s | 24/24 | 48,957 | 2 / 0 / 22 | 7 / 5 / 4 | 4 | 1 | 4 | 9 |
| Random | 202 | 21.3 s (10.4-45.2) | 315 s / 361 s | 24/24 | 47,953 | 4 / 2 / 18 | 6 / 4 / 2 | 4 | 1 | 3 | 8 |
| Clean | 201 | 31.7 s (9.6-61.5) | 347 s / 386 s | 24/24 | 55,905 | 10 / 3 / 11 | 8 / 4 / 4 | 5 | 0 | 0 | 5 |
| Clean | 202 | 30.2 s (11.7-61.6) | 307 s / 355 s | 24/24 | 60,710 | 9 / 1 / 14 | 8 / 3 / 2 | 4 | 0 | 0 | 5 |
| Chaos | 201 | 25.7 s (10.8-57.2) | 360 s / 403 s | 24/24 | 45,553 | 4 / 5 / 15 | 7 / 4 / 5 | 5 | 2 | 2 | 6 |
| Chaos | 202 | 28.9 s (12.5-54.7) | 339 s / 387 s | 24/24 | 36,842 | 1 / 5 / 18 | 6 / 4 / 4 | 4 | 2 | 2 | 6 |

Every bot show reaches the sign-off, 6 to 6.7 minutes (median) from the first line, rehearsal included. The twist fires for everyone: in the rehearsal the cow came true at a median of 15-16 s (90th percentile 22.4 s) for every bot, and on the air the median show has four or five things come true. What decides the headline is play: Random gets the flop in 40 of 48 shows, Clean earns the clean headline in 19 of 48, Chaos earns the wild one in 10 of 48 and sets two stories loose on purpose in the median show. The closing line was at most 24.8% of a show's listeners (90th percentile). No ball search fired in any bot show. No human players have been measured.

**Show length with every line** (Clean bot, 8 shows per episode): 478 s on the air for Episode 202 and 599 s for Episode 201 (medians).

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 4.1 s and 2.2 s in two runs; the page `load` event at 0.51-0.54 s; 352 kB fetched before play-ready. Audio streams in the background in show order (6.0 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 113-114 ms after Space.

**Build:** 947 kB of JavaScript (276 kB gzipped), 11.8 MB of audio, 12.9 MB in all.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. The cradle-aim table reaches all 21 scoring objects on purpose. 3,159 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down or up. 1,981 more dropped on a 4 mm grid around the flippers with nobody flipping for 8 s: 0 came to rest on the flipper tips or between them with the post down, 0 with it up (the post kicked 1,088 resting balls back into play), so ball search never has to step in.

The browser check (`tools/check.mjs`) plays both episodes in Chromium, switches shows, reloads mid-show and resumes: no page or console errors.

## Build

```
npm install
npm run build        # type check, then the site in site/
npm run test:sim     # physics: tunnels and the cradle-aim table
node tools/show-sim.mjs 24 all 2    # bot shows (random, clean, chaos) on Episode 202
node tools/stuck-scan.mjs post      # resting-ball scan with the up-post raised
node tools/make-cut.mjs             # checks and writes the director's cut into the episode files
node tools/make-numbers.mjs         # every number in this README, into numbers.json (needs playwright)
```

Vite, TypeScript and three.js. The pinball physics is a custom 2D simulation in the table plane (swept collisions, capsule flippers), seeded so tests repeat. The game makes no network calls while it runs except the optional OpenGame leaderboard.

## Sources, credits and licences

- **Scripts:** *Uncle Sam's Forest Rangers*, written by US Forest Service staff for NBC's National Farm and Home Hour, the broadcasts of May 29 and June 5, 1936, read from the scans on archive.org ([May 29](https://archive.org/details/CAT11087275201), [June 5](https://archive.org/details/CAT11087275202)). Works of the US government, public domain (17 U.S.C. 105). Abridged for the game; the cast's covers and ad-libs are written new.
- **Voices, spoken lines, sound effects and music:** made with ElevenLabs (308 lines, 32 sound-effect files, 3 music cues).
- **Fonts:** Limelight, Poiret One and Courier Prime, SIL Open Font License, via Fontsource.
- **Table art, toys and textures:** drawn in code for this game, released CC0.
- **Libraries:** three.js (MIT), OpenGame SDK.
- **Code:** MIT (see LICENSE).

Built by AI agents (Claude) run by Touko Ursin.
