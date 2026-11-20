# Deep Space Run (endless mode)

One long flight outward through space. The only goal is the highest score. It gets harder the
further you go, and the backdrop changes from planet to planet. Code: `packages/shared/src/endless/`
(rules, generator, scoring, anti-cheat), `apps/client/src/game/endless/` and
`apps/client/src/screens/EndlessScreen.tsx` (play), `apps/server/src/services/endless.ts` (server).
`npm run report:endless` prints the zone table below from the code.

## Rules

- **Entry:** "Deep Space Run" on the title screen, route `/endless` (`#/endless` in hash builds).
  Locked until Earth (`sol-earth`) is completed ("Finish Earth to unlock"); always open in review
  mode (locks off) and in dev builds. The first run shows a 5-second how-to card (any key or click
  skips it): "Fly as far as you can. One hit ends the run. Collect coins and shields."
- **Same flight as the campaign:** same controls, flight model and tuning. Gravity is Earth's
  (1.0 g) for the whole run. Zones change the scenery and the course, never the physics.
- **Auto-scroll:** the camera moves right on its own. The left edge of the screen is a wall that
  carries the ship along (it can never fall behind or die from it); the right edge is a soft
  limit (the ship can't get more than a screen ahead). Floor and ceiling work as in the levels.
- **One life:** any hit ends the run. No checkpoints. A rare **shield** pickup absorbs one hit (a
  short blink, then it's gone); the ship holds at most one.
- **Keys:** as in levels, plus pause works the same (P / Esc, Resume button, auto-pause when the
  tab is hidden or the window loses focus); R restarts the run; M mutes.

## Speed, density and obstacle types

Distances are world pixels (the ship is about 60 px long). **10 px = 1 m.**

- **Scroll speed** rises smoothly with distance `d`: `v(d) = 160 + (480 − 160) · (1 − e^(−d / 120 000))` px/s.
  It starts at 160 px/s (slower than the average pace of the campaign levels) and never reaches
  480 px/s, which is 86% of the ship's top speed (560 px/s; the hard rule is at most 90%), so the
  ship can always fly ahead of the scroll.
- **Density:** the free space between chunks shrinks smoothly from 900 px to 260 px:
  `gap(d) = 260 + (900 − 260) · e^(−d / 120 000)` px (plus a seeded 0–120 px of variation).
- **Chunk tiers:** each chunk is tier 1 (gentle), 2 or 3. Tier 2 appears from Mars, tier 3 from
  HR 8799. In the second lap tier 1 chunks are rare.
- **Obstacle types join in campaign order**, each first in a gentle chunk:
  Mercury static asteroids · Venus moving asteroids · Earth debris streams · Mars diagonal movers ·
  Jupiter wind · Uranus dust · 55 Cancri gravity wells · TRAPPIST-1 darkness patches. Saturn,
  Neptune, HR 8799 and Kepler-90 add no new type (more density, harder chunks). No flares,
  geysers or combat.
- **Gentle limits** (below the campaign maxima): wind push at most 260 px/s² sideways, no
  updrafts or downdrafts; dust density at most 0.55; well pull at most 280 px/s², radius at most
  230 px; darkness at most 0.65 (outlines are drawn as in the campaign).

## Zones

| #   | Zone       | Planned time | Backdrop     | New in this zone                     |
| --- | ---------- | ------------ | ------------ | ------------------------------------ |
| 0   | Mercury    | 34 s         | Mercury      | static asteroids                     |
| 1   | Venus      | 48 s         | Venus        | moving asteroids                     |
| 2   | Earth      | 50 s         | Earth        | debris streams; shields from here on |
| 3   | Mars       | 52 s         | Mars         | diagonal movers; tier 2              |
| 4   | Jupiter    | 55 s         | Jupiter      | wind                                 |
| 5   | Saturn     | 58 s         | Saturn       | —                                    |
| 6   | Uranus     | 60 s         | Uranus       | dust                                 |
| 7   | Neptune    | 62 s         | Neptune      | —                                    |
| 8   | HR 8799    | 65 s         | HR 8799 e    | warp jump; tier 3                    |
| 9   | 55 Cancri  | 68 s         | 55 Cancri e  | gravity wells                        |
| 10  | TRAPPIST-1 | 70 s         | TRAPPIST-1 b | darkness patches                     |
| 11  | Kepler-90  | 72 s         | Kepler-90 b  | everything mixed                     |
| 12+ | Deep Space | 50 s each    | from Mercury | second lap, faster; Andromeda teaser |

- A zone is one **breather** segment (4.5 s at the zone's starting speed: no obstacles, a gentle
  line of coins, sometimes a shield) followed by whole 1 800 px **segments**, as many as fit the
  planned time at the zone's starting speed. Because the speed keeps rising inside a zone, the
  real times come out a little different; `npm run report:endless` prints them.
- **Changing zone:** the next backdrop is built (hidden) during the current zone's breather, long
  before it is needed, then the two crossfade over 2 s at the border. The old one is destroyed,
  so at most two backdrops ever exist. The banner says "Now passing Saturn" plus the first
  sentence of that planet's catalogue fact (exoplanet systems: the system's catalogue line). No
  new facts are written for this mode. HR 8799 also shows "Warp jump", and the second lap shows
  "Deep Space: lap 2" with the existing Andromeda teaser ("Weapons unlock in the next galaxy.
  Coming soon.").

## Score, bests and coins

- **Score** = `floor(distance px / 10)` + `round(Σ coins in zone z × 10 × multiplier(z))`.
- **Multiplier** `= 1 + 0.25 × z` for zone index `z` (counting on through the laps), capped at
  ×5: x1 on Mercury, x2 on Jupiter, x3.75 on Kepler-90.
- **Distance** is how far right the ship got from the start.
- **Personal best** (on the device for guests, on the server for accounts): best score, best
  distance, furthest zone and the number of runs. A faint vertical "Your best" line stands in the
  world at the best distance; passing it shows "New best!".
- **Results:** score, distance, "Furthest: Saturn", coins and any new best; "My best: Saturn" is
  the line to repeat to friends. Run again (R / Enter) restarts at once; Title (Esc).
- **Coins into the wallet:** every coin collected in a run is banked, up to **200 per day** for
  endless runs (UTC days on the server, the local date for guests). The levels' own coin rule
  (bank only above your best) is unchanged. The cap keeps the endless mode from flooding the
  future shop: a good run collects 100–200 coins, and every level together holds about 600.
- **Guest → account merge:** the guest's endless best (each field: the higher of the two; runs
  added) and the guest's banked endless coins, at most **200**, are carried over once per guest
  id, like the level merge. A best that is impossible for its distance is skipped.
- **Offline / static builds:** everything is local; no requests.
- **Dev runs** (god mode, time scale, start zone) are never saved or sent.

## Fairness

- The course is made of hand-designed **chunks** (each tagged with its tier, its earliest zone
  and the obstacle types it uses). The generator picks and varies them with a seeded random
  generator: `generateSegment(seed, index)` is a pure function, so the same seed always gives
  the same course, on the client and on the server.
- **Safe-path check** (`checkCourse`): the course is cut into 10 px columns. In each column
  every static rock blocks its height plus the ship's radius and a 10 px margin; every moving
  rock blocks its **whole sweep** (every position it can ever reach), so the safe path never
  depends on timing; the strong inner part of a gravity well (60% of its radius) also counts as
  blocked. Moving at the scroll speed for that distance (the slowest the ship can go, because
  the left edge carries it), the ship can climb at most 250 px/s and drop at most 400 px/s,
  half of what the flight model allows, which leaves room for wind, wells and human reactions.
  The check carries the set of reachable heights from column to column and fails if it ever
  becomes empty.
- It also applies the level rules: at least 100 px of passage between static rocks in every
  column, coins at least 30 px from static rocks and inside the sky, rock radius at most 300 px,
  and the hazard limits shared with level validation.
- A test generates the first 15 zones for 60 seeds and runs the check on every segment, stitched
  together (so rocks near a segment border are checked with their neighbours).

## Anti-cheat (signed-in players)

`POST /api/endless/runs` with `{ seed, generatorVersion, durationMs, distancePx, coinsByZone,
score }` (same per-user rate limit as level runs). The server regenerates the course from the
seed with the shared generator and rejects (HTTP 422):

| Code               | When                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `ENDLESS_VERSION`  | `generatorVersion` is not the server's (the course would differ)                                   |
| `ENDLESS_DURATION` | duration not between 1 s and 4 h                                                                   |
| `ENDLESS_DISTANCE` | the distance is more than the scroll can cover in that time (+2%) plus one screen of lead          |
| `ENDLESS_ZONES`    | coins listed for a zone the distance doesn't reach                                                 |
| `ENDLESS_COINS`    | more coins in a zone than the generator placed there (up to the distance, plus the magnet's reach) |
| `ENDLESS_SCORE`    | the score doesn't match the formula for that distance and those coins                              |

An accepted run updates the stored best (`endless_bests`, one row per player) and banks its coins
in the coin ledger (`ENDLESS_RUN`), up to what is left of the day's 200. The scroll distance is
computed with fine steps on the server; the client's frame steps may differ slightly, which the
2% covers. Pauses don't count as time, on either side.
