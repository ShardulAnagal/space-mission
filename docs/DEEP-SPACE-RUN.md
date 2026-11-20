# Deep Space Run (endless mode)

One long flight outward through space. The only goal is the highest score. It gets harder the
further you go, and the backdrop changes from planet to planet.

Code:

- `packages/shared/src/endless/`: rules, generator, fairness check, scoring and anti-cheat.
- `apps/client/src/game/endless/` and `apps/client/src/screens/EndlessScreen.tsx`: playing a run.
- `apps/server/src/services/endless.ts`: the server side.

`npm run report:endless` prints the zone table below from the code. The numbers here are final
for generator version 1.

## Rules

- **Entry:** a "Deep Space Run" button on the title screen, between Play / Continue and
  Settings. The route is `/endless` (`#/endless` in hash builds).
  - Locked until Earth (`sol-earth`) is completed. The button then reads "Finish Earth to
    unlock", and the route sends the player back to the title.
  - Always open in review mode (locks off) and in dev builds.
- **First run:** a how-to card shows for 5 seconds. Any key or a click skips it. It reads: "Fly
  as far as you can. One hit ends the run. Collect coins and shields."
- **Same flight as the campaign:** the same controls, flight model and tuning.
  - Gravity is Earth's (1.0 g) for the whole run.
  - Zones change the scenery and the course, never the physics.
- **Auto-scroll:** the camera moves right on its own.
  - The left edge is a wall 50 px inside the screen that carries the ship along. In the 170 px
    in front of it, the ship is eased up to the scroll speed, so it drifts forward instead of
    being shoved. It can never fall behind or die from it.
  - The right edge is a soft limit: in the last 260 px before a line 140 px inside the screen,
    forward speed eases down to the scroll speed.
  - Floor and ceiling work as in the levels.
- **One life:** any hit ends the run, and there are no checkpoints.
  - A rare **shield** pickup absorbs one hit. The ship then blinks and is safe for 1.2 s, and
    the shield is gone.
  - The ship holds at most one shield.
- **Keys:** as in levels.
  - P / Esc pause, and the overlay has a Resume button.
  - The game pauses by itself when the tab is hidden or the window loses focus.
  - R restarts with a new course. M mutes.
- **Music:** the gameplay track. There is no per-zone variation in v1.

## Speed, density and obstacle types

Distances are world pixels (the ship is about 60 px long). **10 px = 1 m.**

- **Scroll speed** rises smoothly with the scroll distance `d`:
  `v(d) = 160 + 320 · (1 − e^(−d / 120 000))` px/s.
  - It starts at 160 px/s, slower than the average pace of the campaign levels (Earth's par is
    about 220 px/s).
  - Its cap of 480 px/s is never reached. That is 86% of the ship's top speed (560 px/s; the
    rule is at most 90%), so the ship can always fly ahead.
  - The client and the server both use the exact solution
    `d(t) = 120 000 · ln(2/3 + e^(t/250) / 3)`, so frame steps never matter.
- **Density:** the free space between chunks shrinks smoothly from 850 px to 160 px:
  `gap(d) = 160 + 690 · e^(−d / 100 000)` px, plus a seeded 0–120 px.
- **Chunks:** 23 hand-designed pieces of course, each tier 1 (gentle), 2 or 3.
  - Tier 2 appears from Mars and tier 3 from HR 8799.
  - In the second lap, tier 1 chunks are rare (a quarter of their usual weight).
  - In the zone that introduces a type, that type's chunks are 3× as likely, so the player
    meets it properly.
- **Obstacle types join in campaign order**, each first in a gentle chunk:

  | Zone       | New type         |
  | ---------- | ---------------- |
  | Mercury    | static asteroids |
  | Venus      | moving asteroids |
  | Earth      | debris streams   |
  | Mars       | diagonal movers  |
  | Jupiter    | wind             |
  | Uranus     | dust             |
  | 55 Cancri  | gravity wells    |
  | TRAPPIST-1 | darkness patches |

  Saturn, Neptune, HR 8799 and Kepler-90 add no new type: they bring more density and harder
  chunks. There are no flares, geysers or combat.

- **Gentle limits**, all below the campaign maxima:

  | Hazard   | Limit                                                 |
  | -------- | ----------------------------------------------------- |
  | Wind     | at most 260 px/s² sideways; no updrafts or downdrafts |
  | Dust     | density at most 0.55, push at most 80 px/s²           |
  | Wells    | pull at most 280 px/s², radius at most 230 px, static |
  | Darkness | at most 0.65, with outlines drawn as in the campaign  |

## Zones

| #   | Zone           | Starts at | Speed (px/s) | Time in zone | Reached after | Backdrop     |
| --- | -------------- | --------- | ------------ | ------------ | ------------- | ------------ |
| 0   | Mercury        | 0 m       | 160–176      | 37 s         | 0:00          | Mercury      |
| 1   | Venus          | 640 m     | 176–201      | 55 s         | 0:37          | Venus        |
| 2   | Earth          | 1 680 m   | 201–225      | 49 s         | 1:32          | Earth        |
| 3   | Mars           | 2 730 m   | 225–251      | 55 s         | 2:21          | Mars         |
| 4   | Jupiter        | 4 032 m   | 251–275      | 50 s         | 3:16          | Jupiter      |
| 5   | Saturn         | 5 345 m   | 275–300      | 54 s         | 4:06          | Saturn       |
| 6   | Uranus         | 6 909 m   | 300–325      | 58 s         | 5:00          | Uranus       |
| 7   | Neptune        | 8 724 m   | 325–350      | 61 s         | 5:59          | Neptune      |
| 8   | HR 8799 (warp) | 10 790 m  | 350–372      | 64 s         | 7:00          | HR 8799 e    |
| 9   | 55 Cancri      | 13 107 m  | 372–393      | 67 s         | 8:04          | 55 Cancri e  |
| 10  | TRAPPIST-1     | 15 675 m  | 393–411      | 70 s         | 9:11          | TRAPPIST-1 b |
| 11  | Kepler-90      | 18 492 m  | 411–427      | 73 s         | 10:21         | Kepler-90 b  |
| 12+ | Deep Space 2   | 21 557 m  | 427–480      | 48–49 s each | 11:34         | from Mercury |

These targets are a guess until playtesting:

- A non-gamer usually reaches Earth or Mars (1½–3 minutes).
- An average player reaches Saturn to Neptune (4–7 minutes).
- A skilled player reaches the exoplanet systems (7+ minutes).

How zones are built:

- A zone is one **breather** segment followed by whole 2 400 px **segments**, as many as fit
  the zone's planned time at its starting speed.
  - The breather lasts 4.5 s at the zone's starting speed (the very first one is a full
    screen, 1 600 px). It has no obstacles, a gentle wave of coins, and from Earth on a 35%
    chance of a shield.
  - Planned times: Mercury 34 s, Venus 54, Earth 50, Mars 56, Jupiter 55, Saturn 58,
    Uranus 60, Neptune 62, HR 8799 65, 55 Cancri 68, TRAPPIST-1 70, Kepler-90 72, later laps 50.
  - The speed keeps rising inside a zone, so the real times in the table come out a little
    different.
- **Changing zone:**
  - The next backdrop is built, hidden, 0.6 s into the current zone (during its breather, long
    before it is needed). At the border the two crossfade over 2 s, with the sky colour blended
    too.
  - The old backdrop is then destroyed, so at most two ever exist. Big planet textures are
    reference-counted and freed when no backdrop uses them.
  - The banner says "Now passing Saturn" and the first sentence of that planet's catalogue
    fact; for an exoplanet system it uses the system's catalogue line. No new facts were
    written.
  - HR 8799 adds "Warp jump to HR 8799" with a short flash. The second lap says "Deep Space:
    lap 2" with the existing Andromeda teaser: "Andromeda: weapons unlock in the next galaxy.
    Coming soon."

## Score, bests and coins

- **Score** = `floor(distance px / 10) + round(Σ coins in zone z × 10 × multiplier(z))`.
  - A coin counts for the zone it was placed in.
- **Multiplier** = `1 + 0.25 × z` for zone index `z`, counting on through the laps, capped at
  ×5:

  | Zone          | Multiplier |
  | ------------- | ---------- |
  | Mercury       | ×1         |
  | Jupiter       | ×2         |
  | Kepler-90     | ×3.75      |
  | lap 2's Venus | ×5 (cap)   |

  Coins become worth more than distance as the run goes on, but distance always counts.

- **Distance** is how far right the ship got from its start (x = 200).
- **Personal best:** best score, best distance, furthest zone and the number of runs.
  - Guests keep it in the browser save; accounts keep it on the server.
  - A faint vertical "Your best" line stands in the world at the best distance. Passing it shows
    "New best!" once.
- **Results:**
  - Shows the score, the distance, "Furthest: Saturn", coins, coins banked and any new best.
  - "My best: Saturn" is the line to repeat to friends, and it also shows under the title
    button.
  - Run again (R / Enter) restarts at once with a new course. Title is Esc.
- **Coins into the wallet:** every coin collected in a run is banked, up to **200 a day** from
  endless runs.
  - The day is a UTC day on the server and the local date for guests.
  - Why 200: a good run collects 100–200 coins, and every level together holds about 600. The
    cap keeps the mode from flooding the future shop, while a normal day of play loses nothing.
  - The levels' own coin rule (bank only above your best) is unchanged.
- **Guest → account merge:**
  - The guest's endless best is carried over once per guest id, like the level merge: each
    field keeps the higher value and the runs are added.
  - The guest's banked endless coins are carried over too, at most **200**.
  - A best that is impossible for its distance is skipped, together with its coins.
- **Offline / static builds:** everything is local; there are no requests.
- **Accounts offline:** the run is checked and applied locally, then queued and sent later. Its
  coins are banked by the server when it arrives.
- **Dev runs** (god mode, time scale, start zone) are never saved or sent.
- **Copy my results** (the playtest build) includes the endless best.

## Fairness

- The generator is `generateSegment(seed, index)`. It is a pure function, so the same seed
  always gives the same course, on the client and on the server, whatever order segments are
  built in.
  - It picks chunks for each segment with a seeded random generator (mulberry32 mixed with the
    segment index) and varies them.
  - Chunks never cross a segment border.
- **Safe-path check** (`checkCourse`): the course is cut into 10 px columns.
  - In each column, every static rock blocks its height plus the ship's radius and a 10 px
    margin.
  - Every moving rock blocks its **whole sweep** (every position it can ever reach), so the
    safe path never depends on timing.
  - The strong inner 60% of a gravity well also counts as blocked.
  - The ship moves at the scroll speed for that distance. That is the slowest it can go,
    because the left edge carries it, and so the most time it can have.
  - It may climb at most 250 px/s and drop at most 400 px/s. That is about half of what the
    flight model allows, leaving room for wind, wells and human reactions.
  - The check carries the set of reachable heights from column to column and fails if that set
    is ever empty.
- It also applies the level rules:
  - at least 100 px of passage between static rocks in every column;
  - coins at least 30 px from static rocks and inside the sky;
  - rock radius at most 300 px;
  - the hazard limits shared with level validation (`hazardLimitProblems`);
  - calm breathers;
  - nothing leaves its segment.
- A test generates the first 15 zones for 60 seeds and checks them stitched together, so rocks
  near a border are checked with their neighbours. Other tests prove the check catches a wall,
  a swing too fast to make, a full-height sweeper, a coin inside a rock and a strong wind.

## Anti-cheat (signed-in players)

The client sends `POST /api/endless/runs` with
`{ seed, generatorVersion, durationMs, distancePx, coinsByZone, score }`. It has the same
per-user rate limit as level runs. The server regenerates the course from the seed with the
shared generator and rejects the run with HTTP 422 as follows:

| Code               | When                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `ENDLESS_VERSION`  | `generatorVersion` is not the server's (the course would differ)                                          |
| `ENDLESS_DURATION` | the duration is not between 1 s and 4 h                                                                   |
| `ENDLESS_DISTANCE` | the distance is more than the scroll covers in that time (+2%) plus one screen of lead (1 600 px)         |
| `ENDLESS_ZONES`    | coins are listed for a zone the distance doesn't reach                                                    |
| `ENDLESS_COINS`    | a zone has more coins than the generator placed there (up to the distance, plus the magnet's 86 px reach) |
| `ENDLESS_SCORE`    | the score doesn't match the formula for that distance and those coins                                     |
| `ENDLESS_LOCKED`   | the player hasn't completed Earth (skipped in review mode)                                                |

- An accepted run updates the stored bests. The table is `endless_bests`, one row per player,
  added by the migration `20261120151615_endless_bests`.
- It banks the run's coins in the coin ledger (`ENDLESS_RUN`), up to what is left of the day's 200.
- Pauses don't count as time on either side.
- Guests run the same checks locally before saving, so an impossible run is never stored.
- What this can't stop: a client that plays honestly but slowly, or one that collects coins it
  really could reach. The rules only refuse results that the course itself makes impossible.
