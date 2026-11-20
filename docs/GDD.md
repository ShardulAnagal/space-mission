# Space Mission: Game Design Document

> **Status:** Living document. Single source of truth for _what_ the game is.
> Implementation details live in [ARCHITECTURE.md](ARCHITECTURE.md); scope and sequencing in [ROADMAP.md](ROADMAP.md).
> Content data (systems, planets, gravity, MVP flags) is defined in code at
> [`packages/shared/src/catalogue.ts`](../packages/shared/src/catalogue.ts). If this document and the catalogue disagree, fix one of them so they match.

---

## 1. Overview

|                    |                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| **Working title**  | Space Mission (to rename: change `GAME_BRAND` in `packages/shared/src/brand.ts`; ARCHITECTURE lists what else a rename touches) |
| **Genre**          | A level-based physics space game with star ratings and unlockable worlds (2D side-scrolling flight)                             |
| **Platform**       | Web browser (desktop first; touch controls in Phase 6)                                                                          |
| **Session length** | 1–3 minutes per level                                                                                                           |
| **Audience**       | Casual players and space enthusiasts; easy to pick up, with stars to chase for mastery                                          |

**Pitch:** Fly a small spaceship across our galaxy, one planet at a time. Every planet is a short level with its own real-world gravity and a signature hazard. Earn 1–3 stars per level, unlock the next planet, and gather enough stars to jump to the next star system. The **Milky Way** is all flying, coins, dodging and planet hazards, with no combat: our Solar System teaches you to fly, and real exoplanet systems bring debris belts, lava geysers and star flares. Combat (weapons, aliens, bosses) is saved for the next galaxy, **Andromeda**.

### Design pillars

1. **Feel the planet.** Gravity, hazards and colour palette make each planet feel different. Jupiter is heavy, Mars is light.
2. **Short, replayable levels.** Easy to finish, harder to master. Checkpoints keep failure cheap; stars reward collecting everything quickly and without crashing.
3. **Real astronomy, lightly worn.** Real systems and planets with a short fact card each. Facts season the game; they never slow it down.
4. **Play instantly.** No sign-up wall. Guests play right away; accounts are optional extras (cloud save, leaderboards).

---

## 2. Content hierarchy

```
Universe
└── Galaxy            (Milky Way: the only one in scope)
    └── Star System   (5 in the Milky Way, played in order)
        └── Planet    (each planet = exactly one level or demo stage)
```

- **Galaxy.** Only the **Milky Way** is in scope. **Andromeda** is the planned next galaxy (combat; §3.0 and §12); others are listed for future expansion only (§11).
- **Star system.** An ordered group of planets with a shared colour palette, signature hazards and theme. You need a star threshold to enter.
- **Planet / level.** One playable stage. Planets are played in order within a system (demos first, then outwards from the star).

---

## 3. The Milky Way: star systems and planets

### 3.0 The galaxy plan

- **Milky Way (this game, the MVP): no combat anywhere.** Flying, coins, dodging and planet hazards. Casual and welcoming: checkpoints in every level (§5.3) and a slow, steady difficulty curve with star ratings (§5.10). The system order and the 12-stage MVP are unchanged.
- **Andromeda (a future galaxy, not built yet): combat.** Shooting, enemies and bosses, plus new features from player feedback (§12). All Phase 5 combat code, art, audio, tuning and tests are kept for it. The four Phase 5 combat levels are parked as **Andromeda drafts**, playable only from the dev menu in development builds and never saved (ARCHITECTURE "Andromeda drafts").
- Andromeda's star systems will have to be **fictional** (essentially no confirmed planets are known in another galaxy), and the game will label them as such.
- The galaxy map shows a small locked teaser after Kepler-90: "Andromeda: coming soon. Weapons unlock in the next galaxy." It is not clickable and not counted anywhere.

Star systems are played in this order. After our own system, each one has more planets than the last.

| #   | System           | Planets            | Combat | Theme                                                             |
| --- | ---------------- | ------------------ | ------ | ----------------------------------------------------------------- |
| 1   | Our Solar System | 2 demos + 6 levels | No     | Learn to fly: coins, asteroids, planet hazards                    |
| 2   | HR 8799          | 4                  | No     | Young system, four huge glowing giants, two debris belts          |
| 3   | 55 Cancri        | 5                  | No     | Binary star system, orange/pink lava, geysers                     |
| 4   | TRAPPIST-1       | 7                  | No     | Dim, flaring red dwarf, Earth-sized worlds close together         |
| 5   | Kepler-90        | 8                  | No     | Sun-like star, "mirror of our Solar System", the Milky Way finale |

### 3.1 Our Solar System (no combat)

Goal: collect coins, dodge asteroids and planet hazards, reach the finish gate.

**Demo / tutorial stages** (before Level 1; no stars, do not count towards star totals):

| Stage          | Teaches           | Gravity |
| -------------- | ----------------- | ------- |
| Mercury (demo) | Collecting coins  | 0.38    |
| Venus (demo)   | Dodging asteroids | 0.91    |

**Levels**, from Earth outwards:

| Level | Planet  | Gravity (× Earth) | Signature hazard                        |
| ----- | ------- | ----------------- | --------------------------------------- |
| 1     | Earth   | 1.00              | None special. The gentle first level.   |
| 2     | Mars    | 0.38              | Dust storms (reduced visibility)        |
| 3     | Jupiter | 2.36              | Storm bands that push the ship sideways |
| 4     | Saturn  | 0.92              | Ring debris fields                      |
| 5     | Uranus  | 0.89              | Tilted / icy hazard lanes               |
| 6     | Neptune | 1.12              | Strong winds                            |

**Gravity rule:** each planet uses its real surface gravity relative to Earth as a multiplier. The physics layer may apply one global scale factor for playability, but **relative values must be kept** (Jupiter must feel heavy, Mars light). See §5.2.

### 3.2 HR 8799 (4 levels)

Planets from the star outwards: **e, d, c, b**. A young system with four huge, glowing giant planets and two debris belts (an inner and an outer one, as Spitzer found).

- Signature hazard: **debris belts**, streams of small drifting rocks with clear lanes (level e, §5.11).
- The first world outside the Solar System, so level e starts gentler than Neptune.

### 3.3 55 Cancri (5 levels)

Binary star system. Planets from the star outwards:

| Planet | Name      | Notes                                                   |
| ------ | --------- | ------------------------------------------------------- |
| e      | Janssen   | Lava world (first level): lava geysers                  |
| b      | Galileo   | Gravity wells introduced, one at a time (one-time hint) |
| c      | Brahe     | Wells sitting on debris streams                         |
| f      | Harriot   | Wells in the wind (the system's breather)               |
| d      | Lipperhey | Pulsing wells, movers and wind, heavy gravity (finale)  |

- Theme: orange/pink lava palette, two suns in the sky (the orange star shrinks with each planet's
  distance; the red-dwarf companion stays a small red point). b, c, f and d are gas giants with
  cloud-deck floors.
- Hazards: **lava geysers** on e, always announced by a bubbling glow and a warning sound (§5.11);
  **gravity wells** on b–d, the system's signature (see
  [LEVELS-MILKY-WAY.md](LEVELS-MILKY-WAY.md) for the full design and tuning).

### 3.4 TRAPPIST-1 (7 levels)

Planets **b, c, d, e, f, g, h**. A dim red dwarf with Earth-sized rocky worlds packed closely together.

- Hazards: **star flares** (periodic screen-wide danger moments; hide in the shadow of a metal shelter, level b, §5.11).

### 3.5 Kepler-90 (8 levels)

Planets from the star outwards: **b, c, i, d, e, f, g, h**. A Sun-like star, a "mirror of our Solar System".

- Level b is the **Milky Way finale**: every hazard learned so far in short, readable sections (§5.11).

### 3.6 Presentation per system

- Each star system has a **distinct colour palette** (background, primary, secondary, accent), and each Solar System planet its own colours and procedurally painted look (§8.1).
- Each planet has a **short real-astronomy fact card** on the level intro. The 8 Solar System cards have 2–3 facts each, **checked against NASA sources** in Phase 4 (see [FACTS.md](FACTS.md), which also lists the corrections made). Exoplanet cards are checked when their levels get content in Phase 5.

### 3.7 Exoplanet gravity

Surface gravity is not well known for most exoplanets. Each planet's `gravitySource` in the catalogue records where its value comes from:

- `measured`: real values (Solar System).
- `estimated`: rounded from published mass/radius estimates (e.g. TRAPPIST-1 planets, 55 Cancri e).
- `gameplay`: chosen for feel where no reliable surface value exists (e.g. gas giants).

---

## 4. Game flow

```
Title
 ├─ Play as guest ─────────────┐
 └─ Log in / Sign up ──────────┤
                               ▼
                         Galaxy map (star systems; locked ones show their star threshold)
                               ▼
                         System map (planets; locked/unlocked; stars earned)
                               ▼
                         Level intro + fact card
                               ▼
                         Countdown (3-2-1-GO)
                               ▼
                         Play  ⇄  Pause (resume / restart / settings / quit to map)
                               ▼
                         Results (stars, coins, time, score, leaderboard rank)
                               ├─ Next level
                               ├─ Retry
                               └─ Back to map
```

**As built in Phase 2 (guest mode):** every screen has a URL (`/`, `/galaxy`, `/system/:id`, `/level/:id`, `/play/:id`, `/settings`), so the browser back button works. Title → Play/Continue → galaxy map → system map → level intro (planet, gravity and what it feels like, fact card, star goals, best result) → **Launch** (Enter) → 3-2-1-GO countdown inside the game (no control; hazards frozen; the timer starts at GO) → play → results. On the results screen, stars pop in one by one, and coins and time vs par are shown with "New best!" / "First clear!" markers, plus a hint for the next star. Buttons: **Retry** (R), **Next level** (Enter, only if unlocked; shows why if not), **Back to map** (Esc). A crash shows Retry or Back to map. When a run unlocks a star system, the results show "New star system unlocked: …". Menus support Enter to confirm and Esc to go back. Accounts, score and leaderboards arrive in Phase 3.

- **Settings** (audio volumes, mute, control remapping later, reduced motion) are reachable from the title screen and from pause.
- **Pause** is available at any time during play (Esc / P, and an on-screen button).
- The leaderboard rank on Results is shown only when signed in and online; guests see a prompt to create an account.

---

## 5. Core gameplay

### 5.1 Level structure

- **Side-scrolling.** The world is wider than the screen. The camera follows the ship horizontally (with a small look-ahead), bounded to the world.
- Each level has a **start zone**, a series of coin/hazard sections, and a **finish gate** at the far end.
- Fixed logical resolution of **1600 × 900**, scaled to fit the browser (letterboxed).

### 5.2 Flight model

Thrust-based flight against planet gravity. All physics is **delta-time based** (frame-rate independent).

| Input                         | Action                                         |
| ----------------------------- | ---------------------------------------------- |
| Up / W / Space                | Thrust upwards (against gravity)               |
| Left / A, Right / D           | Horizontal movement with acceleration and drag |
| X / J (Andromeda drafts only) | Shoot (no weapon anywhere in the Milky Way)    |
| Esc / P                       | Pause                                          |

- Vertical: `dv/dt = gravity − thrust − verticalDamping × v`, where `gravity = baseGravity × planetMultiplier ^ gravityExponent`, clamped to a max rise and max fall speed. Light gravity therefore means slow, floaty falls (Mars); heavy gravity means fast falls and slow climbs (Jupiter).
- Horizontal: constant acceleration while held (boosted when steering against the motion), exponential drag when released (stronger on the ground), max speed clamp.
- The equations are solved exactly each frame, so the ship flies identically at any frame rate.
- The ceiling and side walls block the ship; the ground can be landed on safely everywhere in the Milky Way. Ground contact damage is an Andromeda feature (§12). Levels stop hugging the ground from being a free route by placing obstacles and hazards near the ground too (§5.10).
- The ship is drawn 1.2× larger (with a dark outline, for contrast on blue skies) but its hitbox keeps its size.
- All values live in `apps/client/src/game/tuning.ts` (first-pass defaults; to be tuned by playing).

### 5.3 The Milky Way loop: checkpoints, no combat

Collect coins → avoid obstacles and the planet's signature hazard → reach the finish gate. One hit (an obstacle, a geyser eruption, a flare outside shade) is a crash, but **a crash never ends the run**:

- Every scored level has **2–3 checkpoint beacons** (the training levels' beacons), each placed just before a harder section, in a safe spot. Level validation enforces that no obstacle path comes within its radius + 150 px and no hazard zone or geyser within 250 px (horizontally), so a respawn never lands inside a hazard.
- On a crash: the explosion plays (unchanged), and about **1 s later** the ship respawns at the last checkpoint passed (or the level start), blinking and **invulnerable for 2 s**.
- **Coins already collected stay collected.** The timer keeps running. Moving obstacles and hazards keep their normal timing (the world is never rewound).
- Crashes are **counted** and shown small in the HUD ("No crashes", "2 crashes") and on the results screen. 3 stars need zero crashes (§5.5).
- **R** still restarts the whole level from scratch.
- A small **coin magnet** pulls coins within 70 px of the ship towards it (faster when closer), so near-misses still count. The radius is modest and lives in the tuning file (`coinMagnetRadius`, `coinMagnetSpeed`).

### 5.4 Combat (kept for Andromeda; Andromeda drafts only)

> **Parked.** The whole Milky Way is combat-free. This section describes the Phase 5 combat design, kept for the future Andromeda galaxy and playable today only in the **Andromeda drafts** (dev menu, development builds, never saved). In a draft, a crash still ends the run as in Phase 5.

In a combat level, everything above applies plus:

- **Shooting:** hold **X** or **J** to fire straight ahead from the ship's nose (7 shots/s). Each shot adds heat (9 of 100). The gun cools all the time, and twice as fast once you stop firing.
  - Sustained fire overheats it after about 5 seconds. The gun then locks for at least 1.2 s and until it has cooled to 40%.
  - The HUD shows a heat bar ("OVERHEATED" when locked).
  - An **Auto-fire** accessibility option (Settings) fires whenever an enemy or breakable rock is on screen ahead.
- **Hull and shield:**
  - The ship has 3 hull points plus a shield that absorbs one hit and recharges after 4 s without damage.
  - After any hit the ship blinks and is invulnerable for 1 s, and it is knocked back from whatever hit it.
  - At 0 hull it crashes exactly as in the Solar System.
  - The HUD shows hull pips and a shield ring (which fills up while recharging).
  - Touching an asteroid damages the ship instead of crashing it.
- **Asteroids:**
  - Normal rocks have health by size (about 1 hit per 20 px of radius). Big rocks (50 px and up) split into 2 fragments, or 3 from 85 px; smaller ones shatter.
  - Fragments drift and bounce, and also hurt.
  - **Metal rocks** (polished steel with rivets) can't be destroyed, so dodging still matters. Shots spark off them.
  - Hits flash the rock and add cracks; big breaks shake the screen, unless **Reduced motion** is on (Settings; it also halves particles and defaults to the system preference).
- **Power-ups** (placed in levels or dropped by a wave's last enemy):
  - **Repair:** +1 hull.
  - **Shield:** recharge it now.
  - **Rapid fire:** 10 shots/s with no heat build-up, for 6 s.

#### 5.4.1 Enemies

Waves are defined in the level data. They spawn just off the right edge of the screen when the camera reaches their trigger point. Every attack is telegraphed.

| Enemy    | First appears | Behaviour and telegraph                                                                                                                                                                       | Health | Points |
| -------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| Scout    | HR 8799 e     | Flies in on a sine wave or a swoop towards the middle of the screen; contact damage only                                                                                                      | 2      | 100    |
| Shooter  | 55 Cancri e   | Slides on screen, hovers, and every 2.4 s charges up (its cannon glows and a faint aim line shows) before firing one slow, aimed shot; leaves after 3 shots. Only fires while fully on screen | 4      | 250    |
| Swarm    | TRAPPIST-1 b  | Groups of small drones in formation (line, column, V) weaving together; one hit each                                                                                                          | 1      | 50     |
| Kamikaze | Kepler-90 b   | Appears near the right edge, locks on for 1.1 s (red reticle on the ship plus a warning line), then dashes in a straight line                                                                 | 1      | 150    |

Enemies that leave the screen are gone. Ramming a scout, drone or kamikaze destroys it but doesn't count as shooting it down.

#### 5.4.2 The mini-boss (Kepler-90 b)

The warp gate at the end of Kepler-90 b is sealed by a red energy barrier until the **mothership** is destroyed.

- **Arrival:** when the last screen comes into view, the boss arrives with a warning sound and the boss music. The camera holds the arena, and the arena closes behind the ship. A health bar appears at the top.
- **Health:** 60.
- **Phase 1:** aimed triple shots, and launching minion drones.
- **Phase 2** (from half health):
  - it is invulnerable for 1.5 s while it changes (a flash and an "ENRAGED" label);
  - then it fires ring bursts with a gap to fly through, five-way aimed spreads, and minions, at a faster pace.
- **Telegraphs:** every attack is preceded by 0.9 s in which the core swells and changes colour (red for aimed shots, amber with a visible ring for bursts, green for minions).
- **Destroyed:** a big explosion, the barrier dissolves, the gate flashes, the "gate unlock" chime plays and "Warp gate open!" appears.
- **Score:** worth a 3,000-point bonus.

#### 5.4.3 The Andromeda drafts (the Phase 5 combat levels)

Kept exactly as built in Phase 5, under new ids (`draft-combat-hr8799-e`, `draft-combat-55cnc-e`, `draft-combat-trappist1-b`, `draft-combat-kepler90-b`); each borrows the art and gravity of the planet it was made for. Difficulty rises in order:

| Level        | Theme and hazard                                                                                                                                                                                                                                                             | Layout idea                                                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HR 8799 e    | Combat tutorial; dense debris belts. A bright white young star and huge glowing giant planets                                                                                                                                                                                | Step-by-step prompts that wait for you: fire → break a rock → overheat the gun → split a big rock; then metal rocks, the first scouts, two debris belts |
| 55 Cancri e  | Lava geysers erupt from below, each announced by a growing, glowing bubble (and a rumble) 1.4 s before. Two suns: the orange star, huge and close, and a distant red-dwarf companion                                                                                         | Heavy gravity (2.27 g) keeps the route low between eruptions while the first shooters hover and fire                                                    |
| TRAPPIST-1 b | Star flares: the screen tints, "☀ Flare incoming!" counts down for 2.5–3 s, then the flare burns anything not in a rock's shadow (shadows are always drawn, darker as a flare nears); the shield can take it as a hit. A dim red star with other TRAPPIST-1 planets close by | Two flare zones with metal shelters at most 1,000 px apart; swarms weave through                                                                        |
| Kepler-90 b  | Everything: a headwind, geysers, a flare zone, all enemy types including kamikazes. A warm Sun-like star and a line-up of planets ("mirror of our Solar System")                                                                                                             | Ends with the mini-boss guarding the locked gate                                                                                                        |

### 5.5 Stars and scoring

Every scored (non-demo) level awards **0–3 stars**. The best rating is kept.

| Stars | Rule (implemented in `packages/shared/src/progression/stars.ts`)                                                                 |
| ----- | -------------------------------------------------------------------------------------------------------------------------------- |
| ★     | Complete the level (reach the finish gate)                                                                                       |
| ★★    | Complete with **at least 70%** of the coins (`coins × 100 ≥ total × 70`, so exactly 70% counts)                                  |
| ★★★   | **All** coins **and** a time **at or under par** **and zero crashes**; on combat levels (Andromeda) also **at most 1 hit taken** |

- Thresholds live in one config (`STAR_RULES`: `twoStarCoinPercent: 70`, `threeStarCoinPercent: 100`, `threeStarMaxCrashes: 0`, `threeStarMaxHits: 1`).
- The results screen says what is missing, e.g. "Finish without crashing for ★★★" or "Collect all 15 coins, beat par (0:30.0) and finish without crashing for ★★★".
- Each level defines `parTimeSeconds` and `minPlausibleTimeSeconds` (the fastest humanly possible time, for Phase 3 anti-cheat) in its level data; the coin total is the number of coins in the level.
- The timer runs from "GO" to the finish gate, through any respawns.
- Bests are kept **separately** per level: best stars (only ever go up), best time, and best coin count. A slower run with more coins still raises the best coin count.
- Crashes are counted per run and sent with the result (self-reported, like hits; ARCHITECTURE §9). Results saved before checkpoints existed keep their stars; they are never recomputed.
- No score penalty for crashes beyond the time they cost.
- **Score** (for leaderboards): see §6.1. On combat levels it includes points for every enemy shot down and the boss bonus.
- Training levels (the Mercury and Venus demos) award **no stars** but must be completed once: Mercury unlocks Venus, Venus unlocks Earth. They can be replayed at any time.

### 5.6 Progression and unlocking

- Completing a level unlocks the **next level** in the same system (the training chain Mercury → Venus → Earth is the same rule).
- The first playable level of an unlocked system is always open.
- Entering a **new star system** requires both:
  1. completing **every playable (MVP) level** of the previous system, and
  2. a **total star threshold** (stars from all systems, `starsRequiredToUnlock` in the catalogue).
- Planets that are not in the MVP appear on the system map as **"Coming soon"** and cannot be played.
- Thresholds are **computed from the catalogue**, not hand-set: **floor(1.25 × the number of playable star-earning levels in the systems before it)** (`withStarThresholds`, `STAR_THRESHOLD_FACTOR` in `catalogue.ts`). They stay right as levels are added, and a casual player averaging a little over one star per level can keep going. A unit test checks the rule. They will be **revisited with playtest data**:

| System           | Stars required (rule)        | With every Milky Way level built |
| ---------------- | ---------------------------- | -------------------------------- |
| Our Solar System | 0                            | 0                                |
| HR 8799          | floor(1.25 × 6 Solar levels) | 7                                |
| 55 Cancri        | floor(1.25 × 10)             | 12                               |
| TRAPPIST-1       | floor(1.25 × 15)             | 18                               |
| Kepler-90        | floor(1.25 × 22)             | 27                               |

While some levels are still "coming soon", the numbers are lower (they only count playable levels). The full level plan is in [LEVELS-MILKY-WAY.md](LEVELS-MILKY-WAY.md).

- **Milky Way complete:** the first clear of the galaxy's last stage (Kepler-90 h) shows a celebration before the results: total stars out of 90, a line about the journey from Earth to Kepler-90, and the Andromeda teaser ("Weapons unlock in the next galaxy. Coming soon."). It is derived from the run's `firstClear` (`completesMilkyWay` in `progress.ts`), so the save itself remembers it and nothing new is stored: once per save, for guests and accounts, online or offline.
- Unlock state is **derived** from progress and the catalogue (never stored separately), so changing thresholds never corrupts saves. Implemented as pure functions in `packages/shared/src/progression/progress.ts`, with unit tests.
- Guest progress is saved in the browser (localStorage) with a random guest id, ready to merge into an account in Phase 3.

### 5.7 Economy: coins

- Coins go into a persistent **wallet**, but only when you **beat your previous best coin count on a level**, and only by the difference: `banked = newBestCoins − previousBestCoins`. Example: 5 coins on your first Earth run banks 5. A later run with 9 banks 4 more. Replaying with 9 or fewer banks nothing. Replaying easy levels can't farm coins, and the wallet always equals the sum of your best coin counts (until the shop lets you spend).
- Guests see the same wallet, computed locally with the same rule. Merging a guest save banks only coins the account didn't already have.
- On the server every change is a ledger row (`wallet_transactions`, reason `LEVEL_BEST`, `GUEST_MERGE`, later shop purchases), and the balance is the sum of the ledger.
- The wallet is the currency for the future **Hangar / Shop** (post-MVP): ship upgrades for **shield, fuel, thrust, weapons**, each with tiers. The results screen shows "+N coins banked"; the title screen and galaxy map show the balance.

### 5.8 Planet hazards (Phase 4)

Hazards are data in the level files (ARCHITECTURE "Level format"), so later levels can reuse them.

- **Geysers and flares** (introduced for combat in Phase 5) work in every level, combat or not: in the Milky Way, an eruption or an unshaded flare is a crash and a checkpoint respawn.
- **Wind zones** push the ship with a set force inside a region (optionally only a horizontal band of the sky). Their strength can change smoothly over time ("gusts": a slow sine wave between a minimum and full strength; a negative minimum briefly reverses the wind).
  - The push adds a separate **drift** to the ship's own motion: it settles at force ÷ 2 px/s, so a 600 px/s² wind drifts the ship at up to 300 px/s, which steering can always beat.
  - Limits keep winds fair: sideways at most 900, vertical at most 350 px/s².
- **Dust storms** hide the background (the dust closes in around the ship) and may push in gusts. Obstacles, coins and checkpoint beacons are always drawn **above** the dust, with a subtle dark outline, so storms never hide what you dodge or collect.
- **Readability rules** (enforced by the level validator where possible):
  - every zone starts at least 700 px into the level, so it scrolls into view before it acts;
  - strength ramps up over 160 px at each edge;
  - gusts change no faster than every 2 s;
  - wind zones show faint streaks moving with the wind, only inside the zone (speed and opacity follow the gusts), and pulsing chevrons at the entry edge, kept below the HUD band so they never cover the coin counter;
  - dust storms show a visible wall of dust ahead;
  - the HUD warns "Wind ahead →", "Gusty wind ahead" or "Dust storm ahead" up to 1,100 px before a zone.
- **Obstacle kinds** (rock, ice, satellite, debris, metal) are visual only: every obstacle has the same fair circular hitbox, and touching any of them is a crash.
- **Backgrounds** are dimmed by about 30–40% (a dark veil between the backdrop and the play layer; strongest on the bright gas giants) so coins and obstacles stand out.
- **Gas giants** (Jupiter, Saturn, Uranus, Neptune, and HR 8799 e) have no surface: their floor is drawn as a glowing **cloud deck** instead of solid ground. Gameplay is the same: it is still the safe floor.

### 5.10 Difficulty curve (gentle, level by level)

Principles:

- **One new thing at a time:** a new hazard first appears in a safe, easy section, with a short prompt.
- **Then combine** it with what the player already knows.
- **The first level of a new star system is welcoming:** easier than the previous system's last level, but harder than the previous system's first (a rising sawtooth; the full rules and every level's target are in [LEVELS-MILKY-WAY.md](LEVELS-MILKY-WAY.md), and a unit test checks them).
- **Finishing is for everyone; 3 stars is a real challenge.** Checkpoints make finishing achievable for casual players; 3 stars needs every coin, par and no crashes.
- **Breathers after hard levels:** Saturn is easier than Jupiter.

Target curve: Earth very easy → Mars easy → Jupiter medium (heavy gravity is its challenge, so the layout stays simple) → Saturn a breather → Uranus medium → Neptune medium-hard (the Solar System finale) → HR 8799 e easier than Neptune, rising through d and c to b → 55 Cancri e easier than HR 8799 b, rising through b and c, f a breather, d the finale → TRAPPIST-1 → Kepler-90, ending with Kepler-90 h, the hardest.

The rebalance (from a non-gamer playtest: mostly 1 star; best coins Earth 13/15, Mars 15/16, Jupiter 5/15, Saturn 9/15, Uranus 4/15, Neptune 7/18) widened gaps, slowed moving obstacles, removed forced near-misses, put coins on natural flight paths, softened winds and dust, and added low obstacles so the floor is not a free route.

A **difficulty report** (`npm run report:difficulty`, `packages/shared/src/levels/difficulty.ts`) gives each level's length, obstacles, moving obstacles, fastest mover, low obstacles, hazards, gravity wells, narrowest static gap, checkpoints, coins, par and gravity, plus a composite score. A unit test checks that the scores follow the curve above, breathers included.

### 5.11 The four Milky Way exoplanet levels

No weapons, no enemies, no hull: one hit is a crash and a checkpoint respawn. Each is built around one signature hazard, about as long as the Solar System levels, with coins on sensible flight paths (never inside a geyser column; validated).

| Level        | Signature hazard                                                                                                                                                          | Layout (sections, each after a checkpoint)                                                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HR 8799 e    | **Debris belts:** streams of small rocks drifting slowly in bands, always with a clear lane. The inner and outer belts of the real system                                 | Inner belt, sparse (one thin stream, wide gaps) → inner belt, dense (streams above and below an obvious lane) → outer belt (two streams crossing in an X, clear in the middle)                                                    |
| 55 Cancri e  | **Lava geysers** erupting from below, always announced by a bubbling, brightening vent glow and a warning sound. Vents are visible even when calm. Two suns in the sky    | Single geysers with long warnings → timed pairs (neighbours take turns, so one vent is always calm) → geysers with slow moving rocks. Heavy gravity (2.27 g) makes flying over costly                                             |
| TRAPPIST-1 b | **Star flares:** screen tint, HUD "☀ Flare incoming!" with a countdown, then a flare that crashes the ship unless it is in the visible shadow of a **metal shelter** rock | Long warnings (4 s) and big shelters close together → shorter warnings, smaller shelters, drifting rocks → short warnings, small shelters. Shelters hang high, so the shade below is roomy; touching one still crashes (one rule) |
| Kepler-90 b  | **The finale:** everything learned, in short readable sections                                                                                                            | Debris streams with a slow elevator → geyser pairs and a moving rock → flares with shelters and drifting rocks → a headwind through a sparse stream → a calm final stretch to the gate                                            |

### 5.9 Training levels (tutorial design)

- **Prompts appear at the right moment, one at a time.** A prompt can wait for an action (thrust, steer, collect a coin). Until the player does it, later prompts don't appear, and a short "✓ Nice!" confirms each step. Prompts can also be tied to a stretch of the level ("Fly over this one").
- **Impossible to fail badly:** a crash never ends the run (now true in every Milky Way level, §5.3). After the explosion the ship respawns at the last checkpoint passed (beacons light up green, with a chime), blinking and safe for 2 s. Coins and the timer carry on.
- Training levels award no stars; finishing Mercury unlocks Venus, and Venus unlocks Earth.

---

## 6. Online features (player-facing)

- **Guest-first.** Play immediately; progress is saved in the browser (local storage).
- **Optional account.** Sign up with just a **username and password** (no email: we don't need it, and holding it is a privacy cost). Usernames are 3–20 letters, numbers or underscores, unique regardless of case, and reserved or offensive names are refused. On sign-up or login, **guest progress is merged** into the account: best result per field wins, and only results that pass the server's checks are kept (ARCHITECTURE §8). After logging out, the browser starts a fresh guest save.
- **Cloud save.** Per-level best stars, best time, best coins and best score, plus the coin wallet. Unlocks are derived from these. Upgrades come later.
- **Leaderboards** (only usernames are public):
  - Per level: **fastest time** and **best score** (each player's best, top 10 plus your own rank).
  - Global: **total stars**, ties broken by the lower sum of best times.
  - Guests can view them and are invited to create an account to appear on them.
- **Fair play.** The server validates every submitted run: the level is real and unlocked, the coin ids exist in that level and aren't repeated, and the time isn't below the level's minimum plausible time. It computes stars and score itself. Invalid results are rejected and never reach leaderboards.
- **Offline.** If the server can't be reached while signed in, finished runs are kept on the device ("Not synced yet") and sent later.
- **No password reset in the MVP** (there's no email to send a reset link to). See the ROADMAP.

### 6.1 Score (leaderboards)

```
score = coins × 100 + round(max(0, par − time) × 50)      (par and time in seconds)
```

Every coin is worth 100 points, and every second under par adds 50 (no bonus at or over par). Example: all 15 Earth coins in 20 s against a 24 s par gives 1500 + 200 = 1700. Crashes cost only the time they take.

**Combat levels** (Andromeda) add points for each enemy shot down (scout 100, shooter 250, kamikaze 150, swarm drone 50) and a **3,000-point boss bonus**:

```
score = coins × 100 + round(max(0, par − time) × 50) + Σ enemy points
```

Points are defined once in the shared package (`calculateScore`, `ENEMY_STATS`), so the client and server always agree.

## 7. Controls and accessibility (targets)

- Keyboard first; gamepad optional (post-MVP); **touch controls** in Phase 6 (on-screen thrust and left/right zones).
- Remappable keys (Phase 6).
- Reduced-motion option (disables screen shake and heavy particles).
- Colour-blind-safe hazard and enemy markers (shape + colour, never colour alone).
- Readable UI at 1600 × 900 scaled down to small laptop screens.

---

## 8. Art and audio direction

### 8.1 Art direction (Phase 4)

- **One style everywhere: clean, stylised sci-fi with soft glow.** Smooth gradients lit from the upper left, rounded shapes, gentle procedural texture, and a soft coloured glow on anything important (ship cockpit, coins, warp gate, stars). No photographs and no pixel art: mixing styles is avoided on purpose.
- **Everything is drawn in code** (procedural Canvas 2D painting; see ARCHITECTURE "Asset pipeline"). Art "created in code" is one of the three allowed sources, and it keeps the style consistent and the download tiny. No image files are shipped; [CREDITS.md](../CREDITS.md) lists every generator.
- **Sprites:** the ship (with a 6-frame flickering thrust flame and a rear booster), a 12-frame spinning coin with a sparkle on pickup, five rock shapes, three ice fragments, a satellite and two kinds of debris (all rotating; hitboxes stay the fair circles from Phase 1), a glowing warp gate (pylons, an energy curtain and rising sparks) and checkpoint beacons.
- **Planet backgrounds** have layers, back to front: deep starfield (3 parallax layers), the Sun (its size shows the distance, from huge at Mercury to a bright point at Neptune), moons where they belong (Earth's Moon, Phobos at Mars), the planet itself large in the background, haze, and a near layer (heat shimmer on Mercury, thick clouds on Venus, dust on Mars, ring particles at Saturn, ice crystals and a cold blue-green tint at Uranus).
  - Most planets rise from the bottom of the screen, viewed at a tilt so their bands and continents show.
  - Saturn and Uranus hang in the sky whole, so Saturn's rings dominate and Uranus's sideways rings show its tilt.
  - Jupiter's Great Red Spot and Neptune's dark spot are visible.
- **Maps** use the same painters: planet icons on the system map, with the Sun at the left as the centre of the system and faint orbit arcs behind the planets; each system's own star on the galaxy map (white for HR 8799, orange for 55 Cancri, red for TRAPPIST-1).
- The 4 exoplanet levels keep their simple Phase 2 backgrounds (their own content arrives in Phase 5) but use the new ship, coin, rock and gate art.

### 8.2 Audio (Phase 4)

- **All music and sound effects are synthesised live** with the Web Audio API: no audio files.
- **Music:** a calm menu track (A minor 9 → F maj 7 → C maj 7 → G 6, slow pads and soft plucks, 72 bpm) and a gameplay track (D minor → B♭ → F → C, eighth-note bass, arpeggio, light drums, 112 bpm). Each is an endless 4-bar loop scheduled bar by bar, so it never has a loop seam.
- **Sound effects:** thrust (a looping engine rumble while thrust is held), coin pickup, crash, level complete, one rising bell per star on the results screen, button clicks, countdown beeps and the "GO" tone, the new-system unlock fanfare, a checkpoint chime and a tutorial "step done" chime.
- **Behaviour:** separate music and sound volumes plus mute, saved on the device. Sound starts on the first click or key press (the browser autoplay rule). Only one track plays at a time: menus share the menu track without restarting it, and entering a level crossfades to the gameplay track. Music continues across React screens and Phaser levels. There is a quick mute button and the M key during play, and full controls in Settings.

## 9. MVP content summary

32 stages in total (see [ROADMAP.md](ROADMAP.md)); the MVP started with 12:

- Mercury and Venus demos + the 6 Solar System levels (8 stages).
- HR 8799 (4), 55 Cancri (5), TRAPPIST-1 (7) and Kepler-90 (8): 24 exoplanet stages, all non-combat since the Milky Way restructure.

---

### 9.1 MVP level layouts

All levels are one screen tall; scored levels are 5,800–8,600 px wide. Each is built around one signature mechanic, introduced gently and always visible before it acts (§5.8), with 2–3 checkpoints. The difficulty curve is in §5.10; the exoplanet levels in §5.11.

| Level              | Gravity | Mechanic and layout (rebalanced in the Milky Way restructure)                                                                                                                  |
| ------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mercury (training) | 0.38 g  | Step-by-step tutorial under a huge Sun: thrust → steer → collect a coin → warp gate, each prompt waiting for the player                                                        |
| Venus (training)   | 0.91 g  | Dodging in three steps under thick yellow clouds: one static rock, then two slow movers, then a gap guarded by a moving rock to time. Checkpoints                              |
| Earth              | 1.00 g  | Very easy. Low Earth orbit: three slow satellites, tumbling debris (some resting low), wide gaps, coins on gentle arcs. 2 checkpoints                                          |
| Mars               | 0.38 g  | Easy. **Dust storms:** a light storm, then a thicker one that pushes a little downwards; wide gaps and slow movers. 3 checkpoints                                              |
| Jupiter            | 2.36 g  | Medium. **Heavy gravity** is the challenge; simple layout, slow movers, low coins. Gentle tailwind, headwind, then a jet stream only in the upper sky. Cloud-deck floor        |
| Saturn             | 0.92 g  | Breather. **Ring debris** with wide lanes: a still band with a big gap, slowly drifting bands around a middle lane, a tilted band, two slow chunks. Cloud-deck floor           |
| Uranus             | 0.89 g  | Medium. **Tilted world:** slow diagonal movers (a sweeper, a crossing X, a looping triangle, a final diagonal) with static and low rocks between. Cloud-deck floor             |
| Neptune            | 1.12 g  | Medium-hard, the Solar System finale. **Winds:** tailwind elevators, a headwind loop that eases off in gusts, a lifting crosswind; wider gaps, slower movers. Cloud-deck floor |
| HR 8799 e          | 1.6 g   | **Debris belts** (§5.11). Easier than Neptune. Cloud-deck floor (a gas giant)                                                                                                  |
| 55 Cancri e        | 2.27 g  | **Lava geysers** (§5.11)                                                                                                                                                       |
| TRAPPIST-1 b       | 1.1 g   | **Star flares** and metal shelters (§5.11)                                                                                                                                     |
| Kepler-90 b        | 1.3 g   | **The finale** (§5.11): hardest                                                                                                                                                |

Par times come from an asteroid-free route estimate (start → every coin → gate, using the real flight model): estimate × 1.6, + 0.8 s per moving obstacle, + 0.2 s per static one, + 1.5 s per hazard zone, + 2 s. A test enforces par ≥ 1.25 × the estimate. The minimum plausible time is 90% of the fastest physically possible run, **including the extra speed a tailwind can give**. They still need a playtesting pass.

## 10. Open questions (to resolve during development)

- Exact star rules (coin %, par time, damage threshold) per level type. (Milky Way: decided, §5.5.)
- Asteroid collision penalty in the Solar System. (Decided: checkpoint respawn, crash counted, no lives.)
- Star thresholds: computed as floor(1.25 × playable star levels before each system); to be checked against playtest data.
- Coin reward on replays (anti-farming rule).
- Whether demos are replayable from the system map after completion.
- Boss design for each system.
- Score formula weighting.

---

## 11. Future expansion (post-MVP)

- Remaining exoplanet levels (HR 8799 d/c/b, 55 Cancri b/c/f/d, TRAPPIST-1 c–h, Kepler-90 c–h).
- **Hangar / Shop** with ship upgrades.
- **Bonus Pluto level** (dwarf planet, unlocked by 3-starring the Solar System).
- **Andromeda** (combat; §12) and other galaxies.
- Daily challenges, ghost replays of the best run, achievements.

---

## 12. Andromeda backlog (combat galaxy, after the Milky Way)

Andromeda's star systems will be **fictional** (essentially no confirmed planets are known in another galaxy) and labelled as such in the game. The Phase 5 combat code is the starting point (the Andromeda drafts). External player feedback on the combat version, to be built there:

1. **No free ground-crawling.** The ship must not crawl along the planet surface without damage: ground contact costs hull in combat levels. (The Milky Way keeps the ground safe and uses level design instead.)
2. **Fall/impact damage that grows with how hard the ship hits the ground.** Base it on **impact speed**, not height, so braking with thrust before touchdown is rewarded. Reuse the safe-landing-speed idea from the dropped cockpit prototype (branch `prototype/cockpit`): a green/amber/red speed indicator against a safe landing speed, scaled by the planet's gravity.
3. **No dev keys in tester builds.** A tester pressed K on Kepler-90 b and jumped straight to the mothership. K is the dev-only "skip to boss" key and is absent from production builds, so testers must get a playtest build without dev keys (planned for Phase 6).
4. **Limited missiles.** The laser stays unlimited (with heat). Powerful missiles for big ships and bosses are limited and earned: enemy drops, level rewards, and bought with coins in the future hangar/shop, using the existing wallet ledger.

---

## 13. Deep Space Run (built)

An **endless, seeded run** through the whole Milky Way in one flight, unlocked by finishing Earth. The rules and the final numbers are in [DEEP-SPACE-RUN.md](DEEP-SPACE-RUN.md):

- auto-scroll that starts slow (160 px/s) and rises smoothly to a cap below the ship's top speed;
- density rising with distance;
- obstacle types joining in campaign order;
- one life with a rare shield;
- score = metres + coins × 10 × a multiplier that grows by 0.25 per zone;
- personal bests;
- server-checked runs for accounts.

The bullets below were the original design note. What changed when it was built:

- One life, no checkpoints.
- No flares, geysers or combat in v1.
- No per-zone unlocks or trails yet.
- Hazards join by zone in campaign order rather than strictly by theme.

Original note:

- **Same game, no surprises:** the controls, the flight physics and the gravity stay the same for the whole run (one fixed gravity, so the ship never suddenly feels different). Only the course changes.
- **Rising challenge:** speed and obstacle density rise smoothly with distance. The course is generated from a seed (the planned seeded level generator), so a run can be replayed or shared, and a date seed gives a daily run.
- **Zones as scenery:** the backdrop changes zone by zone: Mercury → Venus → Earth → Mars → Jupiter → Saturn → Uranus → Neptune, then a warp jump to HR 8799, 55 Cancri, TRAPPIST-1 and Kepler-90. Backdrops crossfade smoothly between zones, and each new zone shows a "Now passing Saturn" banner with a one-line fact.
- **Hazards follow the zone's theme** (dust near Mars, ring ice at Saturn, geysers at 55 Cancri, flares at TRAPPIST-1), reusing the existing data-driven hazards, but tuned for an endless run.
- **Personal best = the furthest zone reached** (plus distance within it), which is easy to understand and to share.
- **First-time zone unlocks:** reaching a zone for the first time unlocks its fact card, and possibly a cosmetic ship trail.
- **One life**, or checkpoints at zone borders: to be decided by playtesting.
