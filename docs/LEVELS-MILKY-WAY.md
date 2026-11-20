# Milky Way levels: the plan (all 32 stages)

> **Status:** source of truth for the Milky Way's level list, each level's one idea and its
> difficulty target. Part 1 builds HR 8799 d, c, b and 55 Cancri b, c, f, d; part 2 builds
> TRAPPIST-1 c–h and Kepler-90 c–h. Update this document when a level is built or re-tuned.
>
> **Difficulty scores are a heuristic** (`packages/shared/src/levels/difficulty.ts`,
> `npm run report:difficulty`): they add up crowding, moving obstacles, gap tightness, hazard
> load and gravity. They keep the curve honest while building, but **human playtests decide**.

## The rules (a rising sawtooth)

Enforced by the curve test in `packages/shared/src/levels/levels.test.ts` for every built,
star-earning level (training levels are outside the curve):

1. **Inside a system:** its first level is the easiest of the system and its last level the
   hardest. Difficulty rises level by level, with **at most one breather** (a level easier than
   the one before it), only in systems with 5+ levels and never as the first or last step.
2. **Across systems:** each system's first level is harder than the previous system's first
   level, but easier than the previous system's last level (a welcoming start to every world).
3. **Each system's average** is higher than the previous system's.
4. **Kepler-90 h** is the hardest level in the galaxy.
5. **One new idea at a time:** each system has one signature mechanic, introduced gently in its
   first level, then varied and combined with what the player already knows. Each level has one
   clear idea, so no two feel copy-pasted. At most one new hazard type per system.

While a system is only partly built, the test applies the rules to the levels that exist:
rules that need a system's last level or average wait until the system is complete.

## Signature mechanics

| System     | Signature                                                        | Introduced (gently)                       | Then varied and combined with                                                       |
| ---------- | ---------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| Solar      | One hazard per planet (debris, dust, wind…)                      | Earth → Neptune                           | Each other, in Neptune                                                              |
| HR 8799    | **Debris belts** (drifting streams)                              | e: sparse stream → dense → crossing       | d mixed speeds, c big slow chunks in the gap between belts, b chunks + fast streams |
| 55 Cancri  | **Gravity wells** (new hazard type) on b–d                       | b: one well alone, then two, then a mover | c streams, f wind, d everything + heavy gravity. (e keeps its lava geysers.)        |
| TRAPPIST-1 | **Darkness** (new: low visibility, light around the ship) on e–h | e: one dark zone with a wide lane         | f wells in the dark, g flares + dark, h icy finale. (b–d keep flares.)              |
| Kepler-90  | **Remix** of the whole galaxy (no new hazard)                    | b: a gentle mix                           | Every level remixes earlier mechanics at higher difficulty; h is the galaxy finale  |

**Gravity wells** (55 Cancri): circular pull zones created by the distant companion star and
the giant planets. A visible ring marks the edge and a swirl turns inside; the pull fades to
zero at the ring and at the very centre, so it bends the ship's path but can never hold it
(the pull adds a drift of at most strength ÷ 2 px/s, always weaker than the ship's own speed).
Wells can also **glide** slowly out and back (`move`, eased, at most 90 px/s, period ≥ 6 s) and
**pulse** (`gust`: the pull, ring and swirl swell and fade together). With reduced motion the
swirl and specks stop turning, but a gliding well still moves (its pull moves with it). The HUD
announces each well ("Gravity well ahead") and 55 Cancri b shows a one-time hint before the first
one.

Tuning used in 55 Cancri (limits: pull ≤ 650 px/s², radius 120–420 px):

| Level | Wells | Radius px | Pull px/s² (drift at full pull) | Moving / pulsing                                   |
| ----- | ----- | --------- | ------------------------------- | -------------------------------------------------- |
| b     | 4     | 250–260   | 340–380 (170–190 px/s)          | 1 glides 280 px up and down, 12 s (73 px/s peak)   |
| c     | 4     | 240–300   | 360–400 (180–200 px/s)          | –                                                  |
| f     | 5     | 200–300   | 340–420 (170–210 px/s)          | 1 glides 400 px sideways, 16 s (79 px/s peak)      |
| d     | 6     | 220–260   | 400–420 (200–210 px/s)          | 4 pulse (30–100 %, 4–4.5 s), 1 glides 260 px, 12 s |

The ship's top speed is 560 px/s across and 520 px/s climbing, so even the strongest well here
(drift 210 px/s) leaves it well over half its speed to fly out.

**Darkness** (TRAPPIST-1 e–h, reused in Kepler-90): the outer planets are farther from a dim red
star, and the levels fly over their night sides. A dark zone (`type: 'dark'`, `fromX`–`toX`,
`darkness` up to 0.9) reuses the dust-visibility layer as a dark fog centred on the ship, with a
**soft light** around it (clear for 360 px, fading out by about 760 px). It never hides danger
too late: inside a dark zone every obstacle and coin also gets a **faint outline** that is drawn
above the darkness and fades in from 900 px away, so the player can always see the next rock at
full speed with time to react (at 560 px/s, 900 px is 1.6 s). Always announced ("Darkness ahead")
and, the first time (TRAPPIST-1 e), explained by a one-time hint. With reduced motion nothing
pulses or flickers; the darkness and outlines are steady. (NASA's TRAPPIST-1 pages don't say the
planets are tidally locked, so the "night side" is game flavour and is not on any fact card.)

## All 32 stages

Scores marked _(built)_ are measured; the rest are targets. Par is the 3-star time.

| #   | id               | Name                    | System     | The level's one idea                                                    | New element         | Hazards             | Checkpoints | Score                    | Par (s) |
| --- | ---------------- | ----------------------- | ---------- | ----------------------------------------------------------------------- | ------------------- | ------------------- | ----------- | ------------------------ | ------- |
| 1   | sol-mercury-demo | Mercury (training)      | Solar      | Thrust, steer, collect                                                  | Flying              | –                   | 2           | – (training)             | 13      |
| 2   | sol-venus-demo   | Venus (training)        | Solar      | Dodge static, then moving rocks                                         | Obstacles           | –                   | 3           | – (training)             | 17      |
| 3   | sol-earth        | Earth                   | Solar      | Slow satellites, wide gaps                                              | Moving obstacles    | –                   | 2           | 1.44 _(built)_           | 24      |
| 4   | sol-mars         | Mars                    | Solar      | Dust storms hide the sky                                                | Dust                | dust                | 3           | 2.14 _(built)_           | 34      |
| 5   | sol-jupiter      | Jupiter                 | Solar      | Heavy gravity, simple layout                                            | Wind, heavy gravity | wind                | 3           | 3.19 _(built)_           | 30      |
| 6   | sol-saturn       | Saturn                  | Solar      | Ring bands with wide lanes (breather)                                   | –                   | –                   | 3           | 1.89 _(built)_           | 30      |
| 7   | sol-uranus       | Uranus                  | Solar      | Slow diagonal movers                                                    | Diagonal paths      | –                   | 3           | 2.42 _(built)_           | 32      |
| 8   | sol-neptune      | Neptune                 | Solar      | Winds + movers (Solar finale)                                           | Gusts that ease     | wind                | 3           | 3.63 _(built)_           | 38      |
| 9   | hr8799-e         | HR 8799 e               | HR 8799    | Debris belts: sparse → dense → crossing                                 | **Debris streams**  | –                   | 3           | 2.53 _(built)_           | 33      |
| 10  | hr8799-d         | HR 8799 d               | HR 8799    | Dense inner-belt streams at mixed speeds                                | Fast streams        | –                   | 3           | 3.21 _(built)_           | 34      |
| 11  | hr8799-c         | HR 8799 c               | HR 8799    | The calm gap between the belts: huge slow chunks and gravity            | Big drifting chunks | –                   | 3           | 3.36 _(built)_           | 36      |
| 12  | hr8799-b         | HR 8799 b               | HR 8799    | Outer belt: big slow ice chunks mixed with fast streams (system finale) | –                   | –                   | 3           | 3.94 _(built)_           | 39      |
| 13  | 55cnc-e          | 55 Cancri e (Janssen)   | 55 Cancri  | Lava geysers: single → pairs → with movers                              | Geysers             | geyser              | 3           | 3.11 _(built)_           | 38      |
| 14  | 55cnc-b          | 55 Cancri b (Galileo)   | 55 Cancri  | Gravity wells, one at a time in open space                              | **Gravity wells**   | well                | 3           | 3.36 _(built)_           | 37      |
| 15  | 55cnc-c          | 55 Cancri c (Brahe)     | 55 Cancri  | Wells that pull you towards debris streams                              | –                   | well                | 3           | 3.79 _(built)_           | 37      |
| 16  | 55cnc-f          | 55 Cancri f (Harriot)   | 55 Cancri  | Wells in the wind, wide open sky (breather)                             | –                   | well, wind          | 3           | 3.51 _(built)_           | 44      |
| 17  | 55cnc-d          | 55 Cancri d (Lipperhey) | 55 Cancri  | Pulsing wells, movers and wind under heavy gravity (system finale)      | Pulsing wells       | well, wind          | 4           | 4.42 _(built)_           | 47      |
| 18  | trappist1-b      | TRAPPIST-1 b            | TRAPPIST-1 | Flares: hide in metal shelters' shadows                                 | **Flares**          | flare               | 3           | 3.21 _(built)_           | 40      |
| 19  | trappist1-c      | TRAPPIST-1 c            | TRAPPIST-1 | Flares with shorter warnings and smaller, moving shelters               | Moving shade        | flare               | 3           | 3.54 _(built)_           | 36      |
| 20  | trappist1-d      | TRAPPIST-1 d            | TRAPPIST-1 | Flares + debris streams, light gravity (0.62 g)                         | –                   | flare               | 3           | 3.89 _(built)_           | 35      |
| 21  | trappist1-e      | TRAPPIST-1 e            | TRAPPIST-1 | Into the night side: one dark zone at a time                            | **Darkness**        | dark                | 3           | 4.15 _(built)_           | 37      |
| 22  | trappist1-f      | TRAPPIST-1 f            | TRAPPIST-1 | Gentle wells in the dark, wide sky (breather)                           | –                   | dark, well          | 3           | 3.76 _(built)_           | 41      |
| 23  | trappist1-g      | TRAPPIST-1 g            | TRAPPIST-1 | Flares and darkness taking turns, with wells                            | –                   | dark, flare, well   | 4           | 4.48 _(built)_           | 45      |
| 24  | trappist1-h      | TRAPPIST-1 h            | TRAPPIST-1 | Icy finale: dark, wells, ice streams, light gravity (system finale)     | –                   | dark, well, flare   | 4           | 4.91 _(built)_           | 46      |
| 25  | kepler90-b       | Kepler-90 b             | Kepler-90  | A gentle remix: streams, geysers, flares, wind in short sections        | (remix)             | geyser, flare, wind | 3           | 4.07 _(built)_           | 44      |
| 26  | kepler90-c       | Kepler-90 c             | Kepler-90  | Remix of the Solar System: dust, wind, diagonal movers                  | –                   | dust, wind          | 3           | 4.29 _(built)_           | 38      |
| 27  | kepler90-i       | Kepler-90 i             | Kepler-90  | Heat close to the star: flares and dust, a hot rocky world              | –                   | flare, dust         | 3           | 4.48 _(built)_           | 38      |
| 28  | kepler90-d       | Kepler-90 d             | Kepler-90  | Wells and debris streams (the first giant)                              | –                   | well                | 3           | 4.69 _(built)_           | 38      |
| 29  | kepler90-e       | Kepler-90 e             | Kepler-90  | Darkness with movers and wind                                           | –                   | dark, wind          | 4           | 5.13 _(built)_           | 47      |
| 30  | kepler90-f       | Kepler-90 f             | Kepler-90  | Wide wells and wind (breather)                                          | –                   | well, wind          | 3           | 4.61 _(built)_           | 43      |
| 31  | kepler90-g       | Kepler-90 g             | Kepler-90  | A puffy, floaty giant: big wells, dust, streams                         | –                   | well, dust          | 4           | 5.18 _(built)_           | 42      |
| 32  | kepler90-h       | Kepler-90 h             | Kepler-90  | The galaxy finale: everything, then a calm run to the gate              | –                   | all                 | 4           | 6.12 (hardest) _(built)_ | 47      |

### Checking the plan against the rules

| System     | First | Last | Average | Breather        | Rules                                                                      |
| ---------- | ----- | ---- | ------- | --------------- | -------------------------------------------------------------------------- |
| Solar      | 1.44  | 3.63 | 2.45    | Saturn          | –                                                                          |
| HR 8799    | 2.53  | 3.94 | 3.26    | none (4 levels) | 2.53 > 1.44 and < 3.63 ✓; average 3.26 > 2.45 ✓                            |
| 55 Cancri  | 3.11  | 4.42 | 3.64    | f               | 3.11 > 2.53 and < 3.94 ✓; average 3.64 > 3.26 ✓                            |
| TRAPPIST-1 | 3.21  | 4.91 | 3.97    | f               | 3.21 > 3.11 and < 4.42 ✓; average 3.97 > 3.64 ✓                            |
| Kepler-90  | 4.07  | 6.12 | 4.82    | f               | 4.07 > 3.21 and < 4.91 ✓; average 4.82 > 3.97 ✓; h is the galaxy maximum ✓ |

Notes:

- HR 8799 has 4 levels, so it gets no breather: c "feels" calm (wide space, slow chunks) but
  scores a little higher than d because of its big chunks and 1.5 g.
- HR 8799 d, c and b were built a little above their first targets (2.9 / 3.25 / 3.8 →
  3.21 / 3.36 / 3.94). The plan keeps them as built: the order and every rule still hold, and the
  55 Cancri targets still fit (its first level, e at 3.11, stays below HR 8799 b's 3.94, and its
  planned average 3.62 stays above HR 8799's 3.26).
- Kepler-90 b keeps its layout: at 4.04 it already sits between TRAPPIST-1 b (3.21) and the
  planned TRAPPIST-1 h (5.0), as the gentle start of the Kepler-90 system.
- No Solar System level gets harder.
- **Part 2 targets** (TRAPPIST-1 and Kepler-90): TRAPPIST-1 starts at b (3.21), climbs through
  c 3.55, d 3.85 and e 4.15, breathes at f 3.95, then g 4.5 and h 5.0 (average 4.03, above 55
  Cancri's 3.64). Kepler-90 b (4.04) already sits between TRAPPIST-1 b (3.21) and h (5.0), so
  its layout stays as built; only its gravity becomes an estimate (1.32 g from NASA's mass and
  radius instead of a gameplay 1.3, about +0.02). Kepler-90 then climbs c 4.3 → i 4.6 → d 4.9 →
  e 5.2, breathes at f 4.95, then g 5.5 and h 6.0, the hardest level of the galaxy (average 4.94).
- **Kepler-90 as built** (targets revised while building): the rules only need b to be the
  system's easiest, the average to beat TRAPPIST-1's and h to be the galaxy's hardest, so the
  middle levels climb more gently than first planned (which would have needed unfair densities):
  b 4.07 → c 4.29 → i 4.48 → d 4.69 → e 5.13, f 4.61 (breather), g 5.18, h 6.12. Average 4.82.
- TRAPPIST-1 as built: b 3.21 → c 3.54 → d 3.89 → e 4.15, f 3.76 (breather), g 4.48, h 4.91
  (average 3.97, above 55 Cancri's 3.64).
- Kepler-90 i is hot and rocky (NASA: over 800 °F, on par with Mercury), not a lava world, so it
  uses flares and dust rather than geysers.
- Gravity for the new worlds follows part 1 (NASA mass ÷ radius², `estimated`): TRAPPIST-1 c 1.09,
  d 0.62, e 0.82, f 0.95, g 1.04, h 0.57; Kepler-90 b 1.32, c 1.28, i 1.32, d 1.04, e 1.07, f 1.04,
  h 1.6. Kepler-90 g's NASA page gives two masses (15 Earths and 0.8 Jupiters); the measured
  15 Earths would mean about 0.25 g, so g uses a **gameplay** 0.38 (the lightest in the game, like
  Mars). Kepler-90 h is about 1.6 g (the archive's measured mass), lighter than the old 2.4 g draft.
- 55 Cancri as built: b 3.36, c 3.79, f 3.51 (breather), d 4.42 (finale), all within a few
  hundredths of the targets (3.35 / 3.7 / 3.55 / 4.4); the system rules hold.
- **Par for the new levels** follows the GDD formula (route estimate × 1.6 + 0.8 s per moving
  obstacle + 0.2 s per static one + 1.5 s per hazard zone + 2 s), counting **each debris stream as
  one moving obstacle** (a stream reads as one thing). That is why f, the breather, has a generous
  44 s: it has 8 wind and well zones. The minimum plausible time is 90% of the fastest possible run.

## Star thresholds

Computed from the catalogue: **floor(1.25 × the number of playable star-earning levels before
the system)**, plus the previous system completed. With every level built: HR 8799 7,
55 Cancri 12, TRAPPIST-1 18, Kepler-90 27. To be revisited with playtest data.

## Level notes (built levels)

Filled in as levels are built: the sections, checkpoints and par of each new level. Gravity is
the catalogue's gameplay value; "par" is the 3-star time, "min" the anti-cheat floor
(`minPlausibleTimeSeconds`).

### HR 8799 d: mixed-speed streams (score 3.21, par 34 s, min 11.4 s)

7,600 px, 1.6 g, cloud-deck floor, 19 coins. One prompt: "Some streams drift faster than others".

1. A slow band (30 px/s) above a fast band (60 px/s), with an open lane between them.
2. Three bands at three speeds (30 / 45 / 65 px/s) and two lanes; the medium band has gaps to cross.
3. A slow and a fast stream crossing diagonally: weave above or below where they meet.

Checkpoints at x 1350, 3200 and 5300, each in the open lane before a section.

### HR 8799 c: the gap between the belts (score 3.36, par 36 s, min 11.8 s)

7,800 px, 1.5 g, cloud-deck floor, 18 coins. One prompt: "giant chunks drift slowly. Time them".

1. Three giant chunks (radius 90–110) drifting up and down: pass while each is out of the way.
2. Two wide gates of big rocks with a slow chunk patrolling the lane between them.
3. Diagonal chunks under a thin, fast stream along the top of the sky.

Checkpoints at x 1400, 3550 and 5700. Few obstacles, but the heavy pull makes every climb count.

### HR 8799 b: the outer belt, system finale (score 3.94, par 39 s, min 12.7 s)

8,400 px, 1.4 g, cloud-deck floor, 20 coins, icy chunks drawn as ice. One prompt: "slow ice chunks and fast streams together".

1. A fast stream overhead (125 px/s) while a huge ice chunk rolls along the bottom.
2. Two ice chunks sweeping up and down with a fast diagonal stream between them.
3. Fast streams crossing around a giant ice block: go over it or under it.

Checkpoints at x 1400, 3500 and 5700.

### 55 Cancri b, Galileo: wells, one at a time (score 3.36, par 37 s, min 11 s)

7,600 px, 1.37 g (estimated), cloud-deck floor, 17 coins. A **one-time hint** at the first well:
"Gravity wells pull you towards their centre: steer away from it".

1. One well (r 250, pull 340) around a rock high in the sky; a wide, calm lane underneath.
2. Two wells (r 260, pull 380), one high and one low: slip through the gap between their rings,
   past two slow rocks.
3. A well (r 250, pull 380) gliding 280 px up and down every 12 s between two rocks.

Checkpoints at x 1450, 2950 and 5000.

### 55 Cancri c, Brahe: wells on debris streams (score 3.79, par 37 s, min 11.3 s)

7,800 px, 0.75 g (estimated), cloud-deck floor, 18 coins. One prompt: "These wells sit on debris
streams: steer against the pull".

1. A gently swaying stream runs through a high well (r 280, pull 360): fly the lane underneath.
2. Two drifting streams, high and low, each with a well on it (r 240, pull 400): weave through
   the middle while each well tugs towards its rocks.
3. A diagonal stream through a big well (r 300, pull 380), with moving rocks on both sides.

Checkpoints at x 1450, 3150 and 5300.

### 55 Cancri f, Harriot: wells in the wind, breather (score 3.51, par 44 s, min 10.7 s)

7,800 px, 0.78 g (estimated), cloud-deck floor, 16 coins, hardly any rocks.

1. A steady tailwind (320) towards a big well (r 300) and a smaller low one: over or under.
2. A gusty headwind (−340, easing to 20%) between two wells, high and low: hold the middle lane.
3. A gentle downdraft (200) while a well glides 400 px sideways every 16 s, then a wide gate of
   two rocks.

Checkpoints at x 1400, 3400 and 5400.

### 55 Cancri d, Lipperhey: pulsing wells, finale (score 4.42, par 47 s, min 12.7 s)

8,800 px, 2.0 g (gameplay: the real estimate is about 7.3 g), cloud-deck floor, 20 coins,
4 checkpoints. One prompt: "Pulsing wells swell and fade: pass while the swirl dims".

1. One pulsing well (r 260, pull 400, 30–100% every 4 s) around a rock, a calm lane underneath.
2. Two pulsing wells taking turns (opposite phases), high and low, in a gusty headwind (−260),
   with a moving rock by each.
3. A gliding well between two moving rocks and a debris stream.
4. The finale: a downdraft (200), two pulsing wells taking turns (pull 420) and two moving rocks.

Checkpoints at x 1350, 2600, 4800 and 5950.

### TRAPPIST-1 c: shorter warnings, sliding shade (score 3.54, par 36 s, min 12.1 s)

8,050 px, 1.09 g, 18 coins. Flare warnings of 3 → 2.5 → 2.2 s; fixed metal shelters (r 85 → 62)
with a **sliding shelter** in each zone (a metal rock patrolling slowly, 40–50 px/s, its shade
moving with it). Drifting rocks under the shelters in sections 2 and 3. Shelters still crash on
touch. Checkpoints at x 1400, 3650 and 5950.

### TRAPPIST-1 d: flares over the streams (score 3.89, par 35 s, min 12.3 s)

8,150 px, 0.62 g (floaty), 18 coins. The shade is low, where debris drifts: a swaying stream under
three shelters → two streams crossing in an X → a drifting stream through the middle with short
warnings (2.1 s) and small shelters. Checkpoints at x 1400, 3700 and 6000.

### TRAPPIST-1 e: into the night side (score 4.15, par 37 s, min 12.5 s)

8,300 px, 0.82 g, 18 coins. **Darkness introduced**, with the one-time hint "The night side: your
light shows what is near, outlines show what is coming". Three dark zones, each darker (0.55 →
0.75 → 0.85): a dusk over a few slow rocks with a wide lane → a lane between two drifting streams
→ streams and slow moving rocks in the darkest stretch. Checkpoints at x 1400, 3600 and 6025.

### TRAPPIST-1 f: wells in the dark, breather (score 3.76, par 41 s, min 11.9 s)

8,100 px, 0.95 g, 17 coins. Open night sky: one gentle well (pull 320) in a dusk → two wells high
and low (340) in deeper dark → a gliding well between two drifting debris bands, then open sky.
Well rings get outlines in the dark, so the pull is visible before it bites. Checkpoints at x
1400, 3300 and 5250.

### TRAPPIST-1 g: day side, night side (score 4.48, par 45 s, min 13.9 s)

9,300 px, 1.04 g, 18 coins, 4 checkpoints (x 1400, 3175, 5225, 6950). Flares and darkness take
turns: flares with shelters → dark with a well on a drifting stream (another stream below) →
flares with 2.2 s warnings → the darkest stretch with two wells (pull 400), a moving rock and
debris.

### TRAPPIST-1 h: the icy finale (score 4.91, par 46 s, min 14 s)

9,400 px, 0.57 g (very floaty), 18 coins, ice obstacles, 4 checkpoints (x 1400, 3470, 5575, 7600).
Ice streams in the dark → the last flare zone with small shelters over moving ice → two pulsing
wells on ice streams in deep dark → the darkest stretch (0.9): a gliding well and moving ice, then
a calm run to the gate.

### Kepler-90 b: unchanged layout (score 4.07, par 44 s, min 13 s)

Kept as built in Phase 5. Only its gravity changed (1.3 gameplay → 1.32 estimated from NASA's
mass and radius), which moved its score from 4.04 to 4.07: still between TRAPPIST-1 b (3.21) and
h (4.91), and the easiest Kepler-90 level. Its hazard line no longer calls it the finale.

### Kepler-90 c: a Solar System remix (score 4.29, par 38 s, min 12.7 s)

8,400 px, 1.28 g, 18 coins. A dust storm with rocks crossing diagonally (Mars + Uranus) → a gusty
headwind over a diagonal drifting stream (Neptune) → a windy dust storm with a rock gate, diagonal
movers and low rocks. Checkpoints at x 1400, 3350 and 5300.

### Kepler-90 i: heat close to the star (score 4.48, par 38 s, min 12.7 s)

8,400 px, 1.32 g, 18 coins. Hot and rocky (not a lava world, so no geysers): flares with metal
shelters → a thick dust storm with diagonal movers, a drifting band and a rock gate → flares inside
thin dust (2.1 s warnings, small shelters, drifting rocks). Checkpoints at x 1400, 3575 and 5475.

### Kepler-90 d: the first giant (score 4.69, par 38 s, min 12.6 s)

8,600 px, 1.04 g, cloud-deck floor, 18 coins. Wells (pull 440–460) on drifting streams: one well
on a stream with a second stream low → two wells, high and low, each on a stream → a gliding well
between crossing streams, then moving rocks. Checkpoints at x 1400, 3050 and 5150.

### Kepler-90 e: night on a giant (score 5.13, par 47 s, min 14 s)

9,200 px, 1.07 g, cloud-deck floor, 19 coins, 4 checkpoints (x 1400, 3150, 5050, 6950). Darkness
returns with wind: dark with moving rocks and a drifting band → dark in a gusty headwind under a
stream → dark with a downdraft over a low stream → the darkest stretch (0.9) with streams, moving
rocks and an updraft that briefly reverses.

### Kepler-90 f: wide wells and wind, breather (score 4.61, par 43 s, min 12 s)

8,600 px, 1.04 g, cloud-deck floor, 17 coins. Open sky: a tailwind towards a big well (r 320) →
a gusty headwind between two wells → a downdraft while a well glides 420 px sideways, then a wide
rock gate. Slow drifting bands along the top and bottom.

### Kepler-90 g: the floaty giant (score 5.18, par 42 s, min 13.4 s)

9,200 px, 0.38 g (gameplay), cloud-deck floor, 18 coins, 4 checkpoints (x 1400, 3225, 4550,
6650). Light gravity makes every pull count: dust over drifting streams → one huge well (r 400,
pull 500) with a stream crossing its ring → a windy dust storm with drifting streams → two big
wells (r 340–360) with fast moving rocks between them.

### Kepler-90 h: the Milky Way finale (score 6.12, par 47 s, min 14.2 s)

9,500 px, 1.6 g, cloud-deck floor, 20 coins, 4 checkpoints, one before each section (x 1400,
3150, 5075, 6950). A tour of the journey: the Solar System (windy dust, diagonal movers) →
TRAPPIST-1's day side (flares over a drifting stream) → the night side and 55 Cancri (pulsing wells
on streams in the dark) → HR 8799 and everything (a downdraft, a gliding well, crossing streams).
Then a calm last 750 px to the warp gate ("Well flown, pilot").
