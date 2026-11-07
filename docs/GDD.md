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

Collect coins → avoid asteroids and the planet's signature hazard → reach the finish gate. Hitting an asteroid ends the run (explosion, then the crash screen with an instant Retry). Retrying is fast, so levels stay short; the Solar System is forgiving through wide gaps and slow hazards rather than extra lives. Each planet adds its signature hazard (§5.8, §9.1); the training levels respawn at checkpoints instead of ending the run (§5.9).

### 5.4 Combat (the four exoplanet systems; Phase 5)

The Solar System stays combat-free: no weapon, and one hit is a crash. In the exoplanet systems (the catalogue's `combatEnabled` flag), everything above applies plus:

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

#### 5.4.3 Exoplanet levels

Difficulty rises in order:

| Level        | Theme and hazard                                                                                                                                                                                                                                                             | Layout idea                                                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HR 8799 e    | Combat tutorial; dense debris belts. A bright white young star and huge glowing giant planets                                                                                                                                                                                | Step-by-step prompts that wait for you: fire → break a rock → overheat the gun → split a big rock; then metal rocks, the first scouts, two debris belts |
| 55 Cancri e  | Lava geysers erupt from below, each announced by a growing, glowing bubble (and a rumble) 1.4 s before. Two suns: the orange star, huge and close, and a distant red-dwarf companion                                                                                         | Heavy gravity (2.27 g) keeps the route low between eruptions while the first shooters hover and fire                                                    |
| TRAPPIST-1 b | Star flares: the screen tints, "☀ Flare incoming!" counts down for 2.5–3 s, then the flare burns anything not in a rock's shadow (shadows are always drawn, darker as a flare nears); the shield can take it as a hit. A dim red star with other TRAPPIST-1 planets close by | Two flare zones with metal shelters at most 1,000 px apart; swarms weave through                                                                        |
| Kepler-90 b  | Everything: a headwind, geysers, a flare zone, all enemy types including kamikazes. A warm Sun-like star and a line-up of planets ("mirror of our Solar System")                                                                                                             | Ends with the mini-boss guarding the locked gate                                                                                                        |

### 5.5 Stars and scoring

Every scored (non-demo) level awards **0–3 stars**. The best rating is kept.

| Stars | Rule (implemented in `packages/shared/src/progression/stars.ts`)                                                 |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| ★     | Complete the level (reach the finish gate)                                                                       |
| ★★    | Complete with **at least 70%** of the coins (`coins × 100 ≥ total × 70`, so exactly 70% counts)                  |
| ★★★   | **All** coins **and** a time **at or under par**; on combat levels also **at most 1 hit taken** (shield or hull) |

- Thresholds live in one config (`STAR_RULES`: `twoStarCoinPercent: 70`, `threeStarCoinPercent: 100`).
- Each level defines `parTimeSeconds` and `minPlausibleTimeSeconds` (the fastest humanly possible time, for Phase 3 anti-cheat) in its level data; the coin total is the number of coins in the level.
- The timer runs from "GO" to the finish gate.
- Bests are kept **separately** per level: best stars (only ever go up), best time, and best coin count. A slower run with more coins still raises the best coin count.
- Crashes are not recorded.
- **Score** (for leaderboards): see §6.1. On combat levels it includes points for every enemy shot down and the boss bonus.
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

### 5.8 Planet hazards (Phase 4)

Hazards are data in the level files (ARCHITECTURE "Level format"), so later levels can reuse them.

- **Wind zones** push the ship with a set force inside a region (optionally only a horizontal band of the sky). Their strength can change smoothly over time ("gusts": a slow sine wave between a minimum and full strength; a negative minimum briefly reverses the wind).
  - The push adds a separate **drift** to the ship's own motion: it settles at force ÷ 2 px/s, so a 600 px/s² wind drifts the ship at up to 300 px/s, which steering can always beat.
  - Limits keep winds fair: sideways at most 900, vertical at most 350 px/s².
- **Dust storms** reduce visibility (the dust closes in around the ship, which stays visible) and may push in gusts.
- **Readability rules** (enforced by the level validator where possible):
  - every zone starts at least 700 px into the level, so it scrolls into view before it acts;
  - strength ramps up over 160 px at each edge;
  - gusts change no faster than every 2 s;
  - wind zones always show streaks moving with the wind (speed and opacity follow the gusts) and pulsing chevrons at the entry edge;
  - dust storms show a visible wall of dust ahead;
  - the HUD warns "Wind ahead →", "Gusty wind ahead" or "Dust storm ahead" up to 1,100 px before a zone.
- **Obstacle kinds** (rock, ice, satellite, debris) are visual only: every obstacle has the same fair circular hitbox.

### 5.9 Training levels (tutorial design)

- **Prompts appear at the right moment, one at a time.** A prompt can wait for an action (thrust, steer, collect a coin). Until the player does it, later prompts don't appear, and a short "✓ Nice!" confirms each step. Prompts can also be tied to a stretch of the level ("Fly over this one").
- **Impossible to fail badly:** in the training levels a crash never ends the run. After the explosion the ship respawns at the last checkpoint passed (beacons light up green, with a chime), blinking and safe for 1.5 s. Coins and the timer carry on.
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

Every coin is worth 100 points, and every second under par adds 50 (no bonus at or over par). Example: all 15 Earth coins in 20 s against a 23 s par gives 1500 + 150 = 1650.

**Combat levels** add points for each enemy shot down (scout 100, shooter 250, kamikaze 150, swarm drone 50) and a **3,000-point boss bonus**:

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

12 stages in total (see [ROADMAP.md](ROADMAP.md)):

- Mercury and Venus demos + the 6 Solar System levels (8 stages).
- The first planet of each exoplanet system: **HR 8799 e**, **55 Cancri e (Janssen)**, **TRAPPIST-1 b**, **Kepler-90 b** (4 stages). This makes the whole galaxy map work end to end, including basic combat.

---

### 9.1 MVP level layouts

All levels are one screen tall and 3,400–8,200 px wide. The Solar System levels (Phase 4) are each built around one signature mechanic, introduced gently and always visible before it acts (§5.8). Difficulty rises from Earth to Neptune.

| Level              | Gravity | Mechanic and layout                                                                                                                                                                            |
| ------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mercury (training) | 0.38 g  | Step-by-step tutorial under a huge Sun: thrust → steer → collect a coin → warp gate, each prompt waiting for the player                                                                        |
| Venus (training)   | 0.91 g  | Dodging in three steps under thick yellow clouds: one static rock, then two slow movers, then a gap guarded by a moving rock to time. Checkpoints                                              |
| Earth              | 1.00 g  | Low Earth orbit: satellites cruising along their orbits and tumbling space debris, wide gaps. Earth and the Moon behind                                                                        |
| Mars               | 0.38 g  | **Dust storms:** two storms over a canyon of rocks. Visibility closes in and gusts push back (the second is thicker, gustier, and also pushes down). Phobos in the sky                         |
| Jupiter            | 2.36 g  | **Storm gusts:** a gusty tailwind, a headwind, then a fierce jet stream only in the upper sky (stay low), plus the heaviest gravity. Great Red Spot behind                                     |
| Saturn             | 0.92 g  | **Ring debris:** bands of icy fragments with clear lanes: a still band with a gap, two slowly drifting bands around a safe middle lane, a tilted band, two fast chunks. The rings fill the sky |
| Uranus             | 0.89 g  | **Tilted world:** icy chunks moving on diagonal paths (a sweeper, a crossing X, a looping triangle, a crossing pair) in a cold blue-green haze                                                 |
| Neptune            | 1.12 g  | **Supersonic winds:** a gusty tailwind through fast elevators, a headwind that briefly reverses around a square loop, a lifting crosswind through the final narrow gate. Hardest Solar level   |
| HR 8799 e          | 1.6 g   | Dense debris field, elevators, a narrowing three-gate corridor, triangle loop                                                                                                                  |
| 55 Cancri e        | 2.27 g  | "Lava geysers": fast vertical patrols rising from the ground, a low lava-flow patrol                                                                                                           |
| TRAPPIST-1 b       | 1.1 g   | "Star flares": fast sideways sweepers on fixed lanes with safe gaps, then fast vertical sweepers                                                                                               |
| Kepler-90 b        | 1.3 g   | Everything mixed; longest and busiest                                                                                                                                                          |

Par times come from an asteroid-free route estimate (start → every coin → gate, using the real flight model): estimate × 1.6, + 0.8 s per moving obstacle, + 0.2 s per static one, + 1.5 s per hazard zone, + 2 s. A test enforces par ≥ 1.25 × the estimate. The minimum plausible time is 90% of the fastest physically possible run, **including the extra speed a tailwind can give**. They still need a playtesting pass.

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
