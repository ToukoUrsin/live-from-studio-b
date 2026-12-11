# Bumper '36

Bumper '36 is a 3D art-deco pinball table that plays a live 1936 radio western: shoot the sound the director calls and it goes out on the air; shoot a lit wrong one and it comes true on the table, and the cast has to play along.

Two real NBC broadcasts of *Uncle Sam's Forest Rangers* (May 29 and June 5, 1936) are on the table, read by a voiced cast line by line while you play.

## How to play

1. **Space** (hold, then let go) launches the ball. The director runs three practice cues first; **S** skips straight to air.
2. The card says what sound is needed (KNOCK, PHONE, SIREN...) and its target flashes gold for the last seconds of the line before it ("stand by") and then on a 12 s clock. Hit it: the real effect goes out on air, the listeners go up and your clean-run multiplier climbs (up to ×5).
3. Up to two **red** targets are lit next to it, named on the card ("COWBELL → THE COW"). Shoot one straight off a flipper and that wrong sound comes true: a cow walks onto the table, a storm soaks it, the stranger's car becomes a horse. The cast rewrites the rest of the show around it, and the announcer signs off differently. A ricochet off a bumper does not count, and nothing else on the table is a wrong sound.
4. Hold a flipper to catch the ball. While it sits there during a cue, a gold ring and line show where the ball must be when you flip again to reach the called target; let go and the roll plays briefly in slow motion.

There are two ways to win, and the morning paper prints which one you played: **clean** (every gold cue on the mark) or **wild** (take the red temptations with straight shots, set the stories loose and still answer every cue). Flailing gets the flop.

The show is the **director's cut** (about five minutes on the air): the slowest stretches of the 1936 scripts are trimmed, never a line a cue or a story branch hangs on. **EVERY LINE** on the title screen plays the whole script (about eight to nine minutes). A show is saved after every cue; after a reload, **RESUME** (or R) on the title puts it back on the air where it left off.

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

- **Cue on the mark:** 500 (400 for a pencilled-in cue) × clean-run multiplier; raises the centre post for 10 s.
- **Five balls**, as on the 1936 tables. **Missed cue** (clock runs out): -800 listeners and the cast covers on air. **Drain:** -1,500 listeners.
- **Wrong sound that comes true:** story, not listeners; the toy then scores on its own (cow hits, the gallop lane behind the horse gate, a faster wet table in the storm).
- **Centre up-post:** a real post rises between the flipper tips for 15 s with each new ball and 10 s more for every clean cue (up to 25 s). There is no invisible ball save outside the rehearsal, multiball and the closing line.
- **Multiball:** 2 clean cues light the SIREN (4 after the first time); shoot it for fire-truck multiball. During multiball the siren is the jackpot: 4,000, then 1,000 more each time, × multiplier.
- **Extra ball:** a ×3 clean run (once a show) or a new scene (twice a show) lights it at the sponsor orbit.
- **A-I-R lanes:** all three relight the kickbacks and pay an on-air bonus. The skill shot is the lit lane on the launch.
- **Storm:** thunder that comes true makes the table wet: less rolling drag, rubber that grips less, hotter kickers. The shot guide switches to the wet table's timings.
- **The closing line:** under the closing theme every sound on the table is live for 20 s (25 s with every line; 15 s if the station cut away early, after the last ball).
- **Headlines:** each show has 8 endings (none, one, two or all three of cow, horse and storm), each in a flop version and a celebrated one. Both celebrated routes need the show mostly played (60% of its cues reached) and 65% of those answered on purpose (on the mark or a lit red one taken). **Clean:** 5 on the mark, or 3 on the mark and 7 answered. **Wild:** two or three stories on the air, 3 or more red ones taken, 6 answered; it has its own headlines ("THE WILDEST HALF HOUR ON RADIO").
- The line under the ball count always says the next goal (for example "2 CLEAN CUES LIGHT MULTIBALL").

## The two shows

| | Episode 201: At the Pine Cone Station | Episode 202: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | a stolen car, the old fire truck and a fight on the little bridge | a mining engineer, old Tom's secret and a runaway car |
| Steps in the script | 116 | 109 |
| Cues, every line | 34 | 23 |
| Cues, director's cut | 22 | 16 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, gallery and leaderboard.

## Measured

Every number here comes from `tools/make-numbers.mjs`, which builds the site, runs the tools below on a 4-core cloud machine and writes them all to [numbers.json](numbers.json).

**Show length** (`tools/show-sim.mjs`, Clean bot, unlimited balls, 8 shows per episode, time from the first line on the air to the sign-off): the director's cut runs 300 s (median; 281-320 s, 10th-90th percentile) for Episode 202 and 339 s (298-370 s) for Episode 201. Every line runs 468 s and 553 s.

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio and the real clip lengths, director's cut, five balls, 24 shows per bot and episode). *Random* flips late (70-150 ms, sometimes 300 ms) and never aims; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* does the same but goes for a lit red target whenever its story is not on the air yet.

| Bot | Episode | Ball life, median (25th-75th pct) | On the air, median | Reached the sign-off | Listeners, median | Clean headline | Wild headline | Flop | On the mark / red taken / missed, median per show |
|---|---|---|---|---|---|---|---|---|---|
| Random | 201 | 15.8 s (8.1-24.4) | 127 s | 0/24 | 28,390 | 0/24 | 0/24 | 24/24 | 2 / 2 / 2 |
| Random | 202 | 17.7 s (7.3-27.6) | 138 s | 0/24 | 31,410 | 1/24 | 2/24 | 21/24 | 1 / 1 / 2 |
| Clean | 201 | 27.5 s (13.7-55.8) | 285 s | 8/24 | 88,850 | 9/24 | 7/24 | 8/24 | 10 / 2 / 3 |
| Clean | 202 | 27.5 s (11.2-55.8) | 277 s | 11/24 | 86,120 | 11/24 | 1/24 | 12/24 | 6 / 1 / 3 |
| Chaos | 201 | 19.2 s (11.7-43.8) | 217 s | 3/24 | 40,290 | 0/24 | 13/24 | 11/24 | 4 / 3 / 3 |
| Chaos | 202 | 26 s (11.2-49) | 200 s | 7/24 | 31,080 | 1/24 | 7/24 | 16/24 | 2 / 2 / 2 |

Random flipping loses its balls early and gets the flop in 45 of 48 shows. The Clean bot earns a celebrated headline in 28 of 48, mostly the clean ones; the Chaos bot earns 21 of 48, mostly wild ones, "THE WILDEST HALF HOUR ON RADIO" 20 times. No human players have been measured.

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 3.7 s and 1.8 s in two runs; the page `load` event at 0.49-0.52 s; 348 kB fetched before play-ready. Audio streams in the background in show order (6.1 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 114-134 ms after Space.

**Build:** 936 kB of JavaScript (273 kB gzipped), 11.8 MB of audio, 12.9 MB in all.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. The cradle-aim table reaches all 22 scoring objects on purpose. 3,165 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down or up; with the post up, the 1,995 that came to rest by the flippers all left on a flip.

The browser check (`tools/check.mjs`) plays both episodes in Chromium, switches shows, reloads mid-show and resumes: no page or console errors.

## Build

```
npm install
npm run build        # type check, then the site in site/
npm run test:sim     # physics: tunnels and the cradle-aim table
node tools/show-sim.mjs 24 all 2    # bot shows (random, clean, chaos) on Episode 202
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
