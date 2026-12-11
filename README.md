# Bumper '36

Bumper '36 is a 3D art-deco pinball table that plays a live 1936 radio western: shoot the sound the director calls and it goes out on the air; shoot a lit wrong one and it comes true on the table, and the cast has to play along.

Two real NBC broadcasts of *Uncle Sam's Forest Rangers* (May 29 and June 5, 1936) are on the table, read by a voiced cast line by line while you play.

## How to play

1. **Space** (hold, then let go) launches the ball. The director runs three practice cues first; **S** skips straight to air.
2. The card says what sound is needed (KNOCK, PHONE, SIREN...) and its target flashes gold with a 15 s clock. Hit it: the real effect goes out on air, the listeners go up and your clean-run multiplier climbs (up to ×5).
3. Up to two **red** targets are lit next to it, named on the card ("COWBELL → THE COW"). Shoot one straight off a flipper and that wrong sound comes true: a cow walks onto the table, a storm soaks it, the stranger's car becomes a horse. The cast rewrites the rest of the show around it, and the announcer signs off differently. A ricochet off a bumper does not count, and nothing else on the table is a wrong sound.
4. Hold a flipper to catch the ball. While it sits there during a cue, a gold ring and line show where the ball must be when you flip again to reach the called target; let go and the roll plays briefly in slow motion.

Clean cues win listeners; red ones write the story. The morning paper prints the result.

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
| Touch | left or right half of the table flips, bottom right corner is the plunger |

## Rule sheet

- **Cue on the mark:** 500 (400 for a pencilled-in cue) × clean-run multiplier; raises the centre post for 10 s.
- **Missed cue** (clock runs out): -800 listeners and the cast covers on air. **Drain:** -1,500 listeners.
- **Wrong sound that comes true:** story, not listeners; the toy then scores on its own (cow hits, the gallop lane behind the horse gate, a faster wet table in the storm).
- **Centre up-post:** a real post rises between the flipper tips for 15 s with each new ball and 10 s more for every clean cue (up to 25 s). There is no invisible ball save outside the rehearsal, multiball and the closing line.
- **Multiball:** 2 clean cues light the SIREN (4 after the first time); shoot it for fire-truck multiball. During multiball the siren is the jackpot: 4,000, then 1,000 more each time, × multiplier.
- **Extra ball:** a ×3 clean run (once a show) or a new scene (twice a show) lights it at the sponsor orbit.
- **A-I-R lanes:** all three relight the kickbacks and pay an on-air bonus. The skill shot is the lit lane on the launch.
- **Storm:** thunder that comes true makes the table wet: less rolling drag, rubber that barely grips, hotter kickers.
- **The closing line:** under the closing theme every sound on the table is live for 25 s (15 s if the station cut away early).
- **Headlines:** each show has 8 endings (none, one, two or all three of cow, horse and storm). The good version of a headline needs 70% of the cues answered (on the mark or a lit red one taken) and 5 on the mark, or 3 on the mark and 7 answered; otherwise the paper prints the flop version.
- The line under the ball count always says the next goal (for example "2 CLEAN CUES LIGHT MULTIBALL").

## The two shows

| | Episode 201: At the Pine Cone Station | Episode 202: The Lost Mine |
|---|---|---|
| Aired | May 29, 1936 ([scan](https://archive.org/details/CAT11087275201)) | June 5, 1936 ([scan](https://archive.org/details/CAT11087275202)) |
| Story | a stolen car, the old fire truck and a fight on the little bridge | a mining engineer, old Tom's secret and a runaway car |
| Steps in the script | 116 | 109 |
| Cues | 34 | 23 |

Both episodes use the same table; the inserts are re-labelled. Episode 201 calls 19 different sounds on a table of 15 objects, so four objects carry two related sounds each (phone and phone bell, gears and the motor revving, brakes and the motor dying, a punch and a shot). Each episode has its own endings, gallery and leaderboard.

## Measured

Every number here comes from a tool in `tools/`, run on a 4-core cloud machine.

**Loading** (`tools/load-test.mjs`, Chromium, cold cache, network throttled with CDP to 10 Mbit/s and 40 ms): play-ready (first frames drawn, title live) in 0.8 s and 1.7 s in two runs; the page `load` event at 0.45-0.47 s; 330 kB fetched before play-ready. Audio streams in the background in show order (6.1 MB in the first 45 s) and never blocks anything: a line not loaded within 0.7 s plays as caption only. In the first 45 s of a show no line was late, and the first line started 125-130 ms after Space. The 308 voice lines are mono 64 kbit/s MP3 (10.5 MB in all, from 20.3 MB).

**Frame rate** (`tools/check.mjs`, Chromium on SwiftShader, no GPU, 1280×720, lowest tier): 59.9 fps in play, 50.2 fps in multiball with the cow, horse and storm on the table. No page or console errors, both episodes.

**Physics** (`tools/sim-test.mjs`, `tools/stuck-scan.mjs`): the table steps at 960 Hz. 10,000 random shots at up to 6 m/s, half of them with the up-post raised: 0 tunnels. 3,165 balls dropped at rest on a 1 cm grid over the playfield: 0 stuck spots with the post down or up; the 1,995 that came to rest by the flippers all left on a flip.

**Bots** (`tools/show-sim.mjs`: the real game rules and script with stubbed audio, 24 shows per bot and episode, 3 balls). *Random* flips late (70-150 ms, sometimes 300 ms) and never aims; *Clean* catches the ball and aims at the called target with the cradle-aim table; *Chaos* aims at the lit red targets whenever there is one.

| Bot | Episode | Ball life, median (25th-75th pct) | Listeners, median | Good headline | Cues on the mark / red taken / missed, per show |
|---|---|---|---|---|---|
| Random | 201 | 16.8 s (6.9-23.7) | 24,060 | 1/24 | 1.3 / 1.1 / 1.7 |
| Random | 202 | 16.8 s (8.7-28.9) | 29,700 | 0/24 | 1.4 / 1.2 / 1.9 |
| Clean | 201 | 26.7 s (13.7-51.5) | 56,000 | 11/24 | 5 / 1 / 2 |
| Clean | 202 | 35 s (14.3-75.1) | 45,550 | 7/24 | 4.5 / 0.9 / 3.2 |
| Chaos | 201 | 20.9 s (11.9-39.4) | 23,550 | 4/24 | 1.6 / 2.3 / 1.8 |
| Chaos | 202 | 28.1 s (14.2-54.1) | 27,700 | 1/24 | 1.9 / 1.9 / 2.5 |

The storm is felt: with the table wet the Clean bot's ball averages 0.519 m/s against 0.46 dry (Episode 202), the Chaos bot's 0.507 against 0.413. A whole show runs about 9 to 11 minutes; with unlimited balls every Clean-bot run (16 of Episode 202, 6 of Episode 201) reached the sign-off. No human players have been measured.

## Build

```
npm install
npm run build        # type check, then the site in site/
npm run test:sim     # physics: tunnels and the cradle-aim table
node tools/show-sim.mjs 24 all 2    # bot shows (random, clean, chaos) on Episode 202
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
