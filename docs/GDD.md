# Space Mission: Game Design Document

> **Status:** Living document. Single source of truth for _what_ the game is.
> Implementation details live in [ARCHITECTURE.md](ARCHITECTURE.md); scope and sequencing in [ROADMAP.md](ROADMAP.md).
> Content data (systems, planets, gravity, MVP flags) is defined in code at
> [`packages/shared/src/catalogue.ts`](../packages/shared/src/catalogue.ts). If this document and the catalogue disagree, fix one of them so they match.

---

## 1. Overview

|                    |                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------- |
| **Working title**  | Space Mission (easy to rename; the name appears only in UI strings and package metadata) |
| **Genre**          | 2D side-scrolling flight game with level-based progression, in the style of Angry Birds  |
| **Platform**       | Web browser (desktop first; touch controls in Phase 6)                                   |
| **Session length** | 1–3 minutes per level                                                                    |
| **Audience**       | Casual players and space enthusiasts; easy to pick up, with stars to chase for mastery   |

**Pitch:** Fly a small spaceship across our galaxy, one planet at a time. Every planet is a short level with its own real-world gravity and a signature hazard. Earn 1–3 stars per level, unlock the next planet, and gather enough stars to jump to the next star system. Our Solar System teaches you to fly; beyond it, real exoplanet systems bring combat, aliens and bosses.

### Design pillars

1. **Feel the planet.** Gravity, hazards and colour palette make each planet feel different. Jupiter is heavy, Mars is light.
2. **Short, replayable levels.** Easy to finish, harder to master. Stars reward collecting everything quickly and cleanly.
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

- **Galaxy.** Only the **Milky Way** is in scope. **Andromeda** and other galaxies are listed for future expansion only (see §11).
- **Star system.** An ordered group of planets with a shared colour palette, enemy roster and theme. You need a star threshold to enter.
- **Planet / level.** One playable stage. Planets are played in order within a system (demos first, then outwards from the star).

---

## 3. The Milky Way: star systems and planets

Star systems are played in this order. After our own system, each one has more planets than the last.

| #   | System           | Planets            | Combat            | Theme                                                    |
| --- | ---------------- | ------------------ | ----------------- | -------------------------------------------------------- |
| 1   | Our Solar System | 2 demos + 6 levels | No                | Learn to fly: coins, asteroids, planet hazards           |
| 2   | HR 8799          | 4                  | Yes (starts here) | Young system, four huge glowing giants, two debris belts |
| 3   | 55 Cancri        | 5                  | Yes               | Binary star system, orange/pink lava                     |
| 4   | TRAPPIST-1       | 7                  | Yes               | Dim red dwarf, Earth-sized worlds close together         |
| 5   | Kepler-90        | 8                  | Yes               | Sun-like star, "mirror of our Solar System", final boss  |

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
| 3     | Jupiter | 2.53              | Storm bands that push the ship sideways |
| 4     | Saturn  | 1.07              | Ring debris fields                      |
| 5     | Uranus  | 0.89              | Tilted / icy hazard lanes               |
| 6     | Neptune | 1.14              | Strong winds                            |

**Gravity rule:** each planet uses its real surface gravity relative to Earth as a multiplier. The physics layer may apply one global scale factor for playability, but **relative values must be kept** (Jupiter must feel heavy, Mars light). See §5.2.

### 3.2 HR 8799 (4 levels, combat begins)

Planets from the star outwards: **e, d, c, b**. A young system with four huge, glowing giant planets and two debris belts.

- New mechanics: **shooting**, **destructible asteroids** (asteroid-shooting tutorial in level e), **ship health**.
- Enemies: **alien scouts** (first appearance).
- Boss: at the end of the system (planet b).

### 3.3 55 Cancri (5 levels)

Binary star system. Planets from the star outwards:

| Planet | Name      | Notes                    |
| ------ | --------- | ------------------------ |
| e      | Janssen   | Lava world (first level) |
| b      | Galileo   |                          |
| c      | Brahe     |                          |
| f      | Harriot   |                          |
| d      | Lipperhey | System boss              |

- Theme: orange/pink lava palette.
- Enemies: **shooter aliens** (new) + scouts.
- Hazards: **lava eruptions**.

### 3.4 TRAPPIST-1 (7 levels)

Planets **b, c, d, e, f, g, h**. A dim red dwarf with Earth-sized rocky worlds packed closely together.

- Hazards: **star flares** (periodic screen-wide danger moments).
- Enemies: **alien swarms** (new) + previous types.

### 3.5 Kepler-90 (8 levels)

Planets from the star outwards: **b, c, i, d, e, f, g, h**. A Sun-like star, a "mirror of our Solar System".

- Enemies: **all types**, including **kamikaze** aliens.
- **Final boss of the Milky Way** on planet h.

### 3.6 Presentation per system

- Each star system has a **distinct colour palette** (background, primary, secondary, accent). Palettes are placeholders in the catalogue until art direction in Phase 4.
- Each planet has a **short real-astronomy fact card**, shown when the planet unlocks (and on the level intro). Fact text in the catalogue is a first draft and must be **fact-checked in Phase 4**.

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

| Input                                         | Action                                         |
| --------------------------------------------- | ---------------------------------------------- |
| Up / W / Space                                | Thrust upwards (against gravity)               |
| Left / A, Right / D                           | Horizontal movement with acceleration and drag |
| Fire (combat systems; e.g. J / Enter / mouse) | Shoot (tuned in Phase 5)                       |
| Esc / P                                       | Pause                                          |

- Vertical: `dv/dt = gravity − thrust − verticalDamping × v`, where `gravity = baseGravity × planetMultiplier ^ gravityExponent`, clamped to a max rise and max fall speed. Light gravity therefore means slow, floaty falls (Mars); heavy gravity means fast falls and slow climbs (Jupiter).
- Horizontal: constant acceleration while held (boosted when steering against the motion), exponential drag when released (stronger on the ground), max speed clamp.
- The equations are solved exactly each frame, so the ship flies identically at any frame rate.
- Phase 1: the ceiling and side walls block the ship; the ground can be landed on safely. Ground and ceiling damage or crashes may come in later systems.
- All values live in `apps/client/src/game/tuning.ts` (first-pass defaults; to be tuned by playing).

### 5.3 Solar System loop (no combat)

Collect coins → avoid asteroids and the planet's signature hazard → reach the finish gate. Hitting an asteroid ends the run (explosion, then the crash screen with an instant Retry). Retrying is fast, so levels stay short; the Solar System is forgiving through wide gaps and slow hazards rather than extra lives. Planet signature hazards (dust storms, storm bands, wind, …) are not built yet (Phase 4); for now each level's layout reflects its planet (see 9.1).

### 5.4 Combat loop (other systems)

Everything above, plus:

- **Shooting** with a cooldown.
- **Destructible asteroids** (some drop coins).
- **Ship health and shields.** Damage taken affects the 3-star rating.
- **Power-ups:** e.g. shield recharge, rapid fire, magnet (pulls in coins), short invulnerability.
- **Enemy types:**

| Enemy    | Introduced                | Behaviour                                                          |
| -------- | ------------------------- | ------------------------------------------------------------------ |
| Scout    | HR 8799                   | Simple patrol/sine-wave paths; light damage                        |
| Shooter  | 55 Cancri                 | Keeps distance and fires aimed shots                               |
| Swarm    | TRAPPIST-1                | Groups of weak units with flocking motion                          |
| Kamikaze | Kepler-90                 | Locks on and dives at the ship                                     |
| Boss     | End of each combat system | Multi-phase pattern fight; Kepler-90 h is the Milky Way final boss |

### 5.5 Stars and scoring

Every scored (non-demo) level awards **0–3 stars**. The best rating is kept.

| Stars | Rule (implemented in `packages/shared/src/progression/stars.ts`)                                       |
| ----- | ------------------------------------------------------------------------------------------------------ |
| ★     | Complete the level (reach the finish gate)                                                             |
| ★★    | Complete with **at least 70%** of the coins (`coins × 100 ≥ total × 70`, so exactly 70% counts)        |
| ★★★   | **All** coins **and** a time **at or under par**. Combat systems will add a low-damage rule in Phase 5 |

- Thresholds live in one config (`STAR_RULES`: `twoStarCoinPercent: 70`, `threeStarCoinPercent: 100`).
- Each level defines `parTimeSeconds` and `minPlausibleTimeSeconds` (the fastest humanly possible time, for Phase 3 anti-cheat) in its level data; the coin total is the number of coins in the level.
- The timer runs from "GO" to the finish gate.
- Bests are kept **separately** per level: best stars (only ever go up), best time, and best coin count. A slower run with more coins still raises the best coin count.
- Crashes are not recorded.
- **Score** (for leaderboards) is deferred to Phase 3, together with leaderboards. It will combine coins, time bonus, enemies destroyed and damage avoided, and be defined in `shared`.
- Training levels (the Mercury and Venus demos) award **no stars** but must be completed once: Mercury unlocks Venus, Venus unlocks Earth. They can be replayed at any time.

### 5.6 Progression and unlocking

- Completing a level unlocks the **next level** in the same system (the training chain Mercury → Venus → Earth is the same rule).
- The first playable level of an unlocked system is always open.
- Entering a **new star system** requires both:
  1. completing **every playable (MVP) level** of the previous system, and
  2. a **total star threshold** (stars from all systems, `starsRequiredToUnlock` in the catalogue).
- Planets that are not in the MVP appear on the system map as **"Coming soon"** and cannot be played.
- Initial thresholds (placeholders, chosen to be reachable with MVP content only; a unit test enforces this):

| System           | Stars required      |
| ---------------- | ------------------- |
| Our Solar System | 0                   |
| HR 8799          | 10 (of 18 possible) |
| 55 Cancri        | 13 (of 21)          |
| TRAPPIST-1       | 16 (of 24)          |
| Kepler-90        | 19 (of 27)          |

- Unlock state is **derived** from progress and the catalogue (never stored separately), so changing thresholds never corrupts saves. Implemented as pure functions in `packages/shared/src/progression/progress.ts`, with unit tests.
- Guest progress is saved in the browser (localStorage) with a random guest id, ready to merge into an account in Phase 3.

### 5.7 Economy: coins

- Coins go into a persistent **wallet**, but only when you **beat your previous best coin count on a level**, and only by the difference: `banked = newBestCoins − previousBestCoins`. Example: 5 coins on your first Earth run banks 5. A later run with 9 banks 4 more. Replaying with 9 or fewer banks nothing. Replaying easy levels can't farm coins, and the wallet always equals the sum of your best coin counts (until the shop lets you spend).
- Guests see the same wallet, computed locally with the same rule. Merging a guest save banks only coins the account didn't already have.
- On the server every change is a ledger row (`wallet_transactions`, reason `LEVEL_BEST`, `GUEST_MERGE`, later shop purchases), and the balance is the sum of the ledger.
- The wallet is the currency for the future **Hangar / Shop** (post-MVP): ship upgrades for **shield, fuel, thrust, weapons**, each with tiers. The results screen shows "+N coins banked"; the title screen and galaxy map show the balance.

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

Every coin is worth 100 points, and every second under par adds 50 (no bonus at or over par). Example: all 13 Earth coins in 16.5 s against a 20 s par gives 1300 + 175 = 1475. Defined once as `calculateScore` in the shared package. Combat levels may add enemies and damage terms in Phase 5.

## 7. Controls and accessibility (targets)

- Keyboard first; gamepad optional (post-MVP); **touch controls** in Phase 6 (on-screen thrust and left/right zones).
- Remappable keys (Phase 6).
- Reduced-motion option (disables screen shake and heavy particles).
- Colour-blind-safe hazard and enemy markers (shape + colour, never colour alone).
- Readable UI at 1600 × 900 scaled down to small laptop screens.

---

## 8. Art and audio direction

- **Phase 0–3:** no art or audio at all. Placeholder shapes only.
- **Phase 4+:** original, CC0 / free-licensed or public-domain assets only (e.g. public-domain NASA imagery). **No copyrighted assets.** Every third-party asset is recorded with its source and licence in a credits file.
- Visual style: clean 2D vector shapes, strong per-system palettes, parallax starfields, glowing coins.
- Audio: light synth/ambient music per system; crisp feedback sounds for coins, thrust, hits and stars.

---

## 9. MVP content summary

12 stages in total (see [ROADMAP.md](ROADMAP.md)):

- Mercury and Venus demos + the 6 Solar System levels (8 stages).
- The first planet of each exoplanet system: **HR 8799 e**, **55 Cancri e (Janssen)**, **TRAPPIST-1 b**, **Kepler-90 b** (4 stages). This makes the whole galaxy map work end to end, including basic combat.

---

### 9.1 MVP level layouts (Phase 2 placeholders)

All levels are one screen tall and 3,200–8,200 px wide. Difficulty rises through width, hazard count, gap size and patrol speed.

| Level              | Gravity | Idea                                                                                             |
| ------------------ | ------- | ------------------------------------------------------------------------------------------------ |
| Mercury (training) | 0.38 g  | No hazards; a coin arc with prompts: thrust, collect coins, finish gate                          |
| Venus (training)   | 0.91 g  | Two big static rocks and two slow patrols, with prompts about dodging                            |
| Earth              | 1.00 g  | Easy: rocks alternate high/low with wide gaps, two slow patrols                                  |
| Mars               | 0.38 g  | Canyon of hanging and rising rocks; coins zig-zag high/low, so slow descents need planning       |
| Jupiter            | 2.53 g  | Low route: hops over ground rocks, rock ceilings, slow patrols, one high reward coin             |
| Saturn             | 1.07 g  | Ring debris: a flat belt splits upper/lower lanes, a tilted belt, two drifting patrols           |
| Uranus             | 0.89 g  | Tilted lanes: diagonal patrols, a crossing X, a looping triangle                                 |
| Neptune            | 1.14 g  | Hardest Solar level: tight gates, fast elevators, square loop, fast sweeper                      |
| HR 8799 e          | 1.6 g   | Dense debris field, elevators, a narrowing three-gate corridor, triangle loop                    |
| 55 Cancri e        | 2.2 g   | "Lava geysers": fast vertical patrols rising from the ground, a low lava-flow patrol             |
| TRAPPIST-1 b       | 1.1 g   | "Star flares": fast sideways sweepers on fixed lanes with safe gaps, then fast vertical sweepers |
| Kepler-90 b        | 1.3 g   | Everything mixed; longest and busiest                                                            |

Par times come from an asteroid-free route estimate (start → every coin → gate, using the real flight model) × 1.6, plus time per hazard. A test enforces par ≥ 1.25 × that estimate. They need a playtesting pass.

## 10. Open questions (to resolve during development)

- Exact star rules (coin %, par time, damage threshold) per level type.
- Asteroid collision penalty in the Solar System (time penalty vs. lives).
- Coin reward on replays (anti-farming rule).
- Whether demos are replayable from the system map after completion.
- Boss design for each system.
- Score formula weighting.

---

## 11. Future expansion (post-MVP)

- Remaining exoplanet levels (HR 8799 d/c/b, 55 Cancri b/c/f/d, TRAPPIST-1 c–h, Kepler-90 c–h).
- **Hangar / Shop** with ship upgrades.
- **Bonus Pluto level** (dwarf planet, unlocked by 3-starring the Solar System).
- **Andromeda** and other galaxies.
- Daily challenges, ghost replays of the best run, achievements.
