# Space Mission: Architecture

> **Status:** Living document. Describes _how_ the game is built. Gameplay design lives in [GDD.md](GDD.md); sequencing in [ROADMAP.md](ROADMAP.md).
> Describes the system as built through Phase 3. Items marked **(planned)** are not implemented yet.

---

## 1. Overview

Space Mission is a TypeScript monorepo (npm workspaces) with three packages:

```
┌───────────────────────────── Browser ─────────────────────────────┐
│ apps/client  (Vite + React + Phaser 4)                            │
│   React: title, auth, galaxy/system maps, results, leaderboards   │
│   Phaser: the in-level game (mounted inside a React component)    │
│   Local save (guest) ── localStorage                              │
└───────────────┬───────────────────────────────────────────────────┘
                │  HTTPS / JSON, httpOnly auth cookies, /api/*
┌───────────────▼───────────────────────────────────────────────────┐
│ apps/server  (Node.js + Fastify + Prisma)                         │
│   Auth, cloud save, guest merge, leaderboards, result validation  │
└───────────────┬───────────────────────────────────────────────────┘
                │  Prisma Client
┌───────────────▼──────────────┐
│ PostgreSQL                   │
└──────────────────────────────┘

packages/shared ── imported by both client and server:
   content types + Milky Way catalogue, levels, star/score/validation/unlock/wallet rules,
   account rules, API contracts
```

**Key principle:** anything that client and server must agree on (level data, star rules, score formula, validation limits, API request/response shapes) lives in `packages/shared`, written once.

---

## 2. Monorepo layout

```
.
├── apps/
│   ├── client/                 Vite + React + Phaser 4 web client
│   │   ├── index.html
│   │   ├── vite.config.ts      dev server (port 5173), /api proxy → :3000, Vitest config
│   │   └── src/
│   │       ├── main.tsx        React entry
│   │       ├── App.tsx         router (React Router) + ProgressProvider + save notice
│   │       ├── paths.ts        every screen URL
│   │       ├── screens/        Title, GalaxyMap, SystemMap, LevelIntro, Play (+ ResultsPanel),
│   │       │                   Settings, NotFound, dev/DevMenuScreen (dev only)
│   │       ├── components/     PhaserGame, ServerStatus, ui (stars, orbs, header), dev/TuningPanel
│   │       ├── progress/       ProgressRepository, LocalStorage- and ApiProgressRepository,
│   │       │                   PendingRunQueue, saveFormat, ProgressProvider/useProgress, devSettings
│   │       ├── hooks/          useHotkeys, useLeaderboard, useAudioSettings
│   │       ├── art/            procedural painters (planets, stars, sprites), backdrops data, atlas
│   │       ├── audio/          AudioManager (Web Audio), music patterns, settings
│   │       ├── settings/       gameSettings (auto-fire, reduced motion)
│   │       ├── game/
│   │       │   ├── createGame.ts  game factory (preview | flight + FlightLaunch), restartFlight
│   │       │   ├── launch.ts   FlightLaunch / RunReport: the React ↔ Phaser contract
│   │       │   ├── tuning.ts   every gameplay tuning value (+ live copy for the dev panel)
│   │       │   ├── logic/      pure, unit-tested logic: flightModel, camera, coinTracker, routeEstimate,
│   │       │   │               tutorial (prompt steps), checkpoints
│   │       │   ├── levels/     TEST_LEVEL (dev only), level pacing test
│   │       │   ├── combat/     CombatSystem (Phaser), combatTuning, logic/ (weapon, defense, rocks,
│   │       │   │               enemyMotion, waves, boss: pure + tested)
│   │       │   ├── scenes/     FlightScene, HudScene, backdrop, hazardLayer, devHud (dev only), StarfieldScene
│   │       │   └── textures.ts builds the runtime sprite atlas + animations from src/art
│   │       └── lib/            small pure helpers: format, mapLayout (+ tests)
│   └── server/                 Fastify API
│       ├── prisma/             schema.prisma + migrations/
│       ├── prisma.config.ts    Prisma CLI config (reads DATABASE_URL)
│       ├── test/               API tests, globalSetup (throwaway schema), helpers
│       └── src/
│           ├── index.ts        process entry: config, Prisma, listen, graceful shutdown
│           ├── app.ts          buildApp({ config, db }): plugins, hooks, routes
│           ├── config.ts       env → typed config
│           ├── db.ts           Prisma client on @prisma/adapter-pg (schema-aware)
│           ├── errors.ts       HttpError + uniform { error: { code, message } } responses
│           ├── security.ts     Origin check (CSRF)
│           ├── auth/           password (Argon2id), sessions, session hook / requireUser
│           ├── services/       progress (runs, merge, wallet), leaderboards (SQL)
│           └── routes/         health, auth, progress (+ runs, merge), leaderboards
├── packages/
│   └── shared/                 shared types + data
│       └── src/
│           ├── types.ts        Galaxy, StarSystem, Planet, Palette, ...
│           ├── catalogue.ts    the full Milky Way content
│           ├── catalogueQueries.ts helpers (getMvpPlanets, getPlanetById, getPlanetPalette, ...)
│           ├── levels/         LevelDefinition, validateLevel, patrolPosition, hazards (wind/dust maths), builders,
│           │   ├── registry.ts planet id → level
│           │   └── data/       one file per MVP level
│           ├── progression/    stars.ts (stars, score), progress.ts (bests, unlocks, wallet, merge),
│           │                   validation.ts (run + guest record checks)
│           ├── combat.ts       ENEMY_STATS (health, points), enemy ids, COMBAT_REFERENCE, boss timing
│           ├── accounts.ts     username / password rules
│           └── api.ts          API contracts (request/response types)
├── docs/                       GDD, ARCHITECTURE, ROADMAP
├── docker-compose.yml          local PostgreSQL (dev only)
├── eslint.config.js            shared ESLint flat config
├── tsconfig.base.json          shared strict TypeScript settings
└── package.json                workspaces + root scripts
```

### How packages reference each other

- `apps/client` and `apps/server` depend on `@space-mission/shared` (`"0.0.0"`, linked by npm workspaces).
- `packages/shared/package.json` uses **conditional exports**:
  - `source` → `./src/index.ts`, used by Vite, Vitest, `tsx` (dev server) and `tsc --noEmit` (via `customConditions`). No build step needed in development.
  - `types` / `default` → `./dist/*`, used by the production server build (`node dist/index.js`).
- The root `build` script builds in dependency order: shared → server → client.

### Tooling

| Concern                     | Tool                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| Language                    | TypeScript 6 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)             |
| Client bundler / dev server | Vite 8 + `@vitejs/plugin-react`                                                             |
| Game engine                 | Phaser 4.2 (WebGL renderer, fixed logical resolution 1600×900, `Scale.FIT` + `CENTER_BOTH`) |
| Server                      | Fastify 5, run with `tsx watch` in dev                                                      |
| ORM                         | Prisma 7 (`prisma-client` generator, output in `apps/server/src/generated/`, gitignored)    |
| Tests                       | Vitest (per workspace)                                                                      |
| Lint / format               | ESLint 10 flat config + typescript-eslint, Prettier (root config)                           |
| Runtime                     | Node.js 26 LTS (`.nvmrc`)                                                                   |

**Phaser 4 reference:** the installed package ships official AI skill guides in `node_modules/phaser/skills/` (e.g. `v3-to-v4-migration`, `physics-arcade`, `cameras`, `scenes`). Follow them when writing Phaser code, because many v3-era examples online no longer apply (e.g. FX → filters, `Geom.Point` → `Vector2`, `Math.TAU` is now 2π, `roundPixels` defaults to `false`). The game uses `Phaser.AUTO`, which picks WebGL; the Canvas renderer is deprecated in v4 and is only a fallback.

---

## 3. Client architecture

### React ↔ Phaser boundary

- **React** owns routing and all non-game screens: title, auth, galaxy map, system map, level intro/fact card, results, leaderboards, settings.
- **Phaser** owns the in-level experience: countdown, flight, collisions, HUD, pause overlay.
- `PhaserGame` creates a `Phaser.Game` in a `useEffect` and destroys it on unmount (this is safe with React StrictMode's double mount).
- **Bridge (Phase 2):** React creates the game with a `FlightLaunch` (`{ levelId, onRunFinished }`, `game/launch.ts`), which `createGame` puts in the registry in `callbacks.preBoot`, before any scene runs. `FlightScene` reads it in `init()`, and when a run ends (after the explosion or gate flash) it calls `onRunFinished(RunReport)` exactly once. React then saves the result and shows the results screen. Retry calls `restartFlight(game)` (scene restart, no new game). Next level and Back to map navigate to another route, which unmounts and destroys the game. `PlayScreen` keeps the launch object stable per level and routes the callback through a ref, so re-renders never recreate the game.
- **Who owns which keys:** while a run is live, Phaser handles R (restart), P/Esc (pause) and the dev keys. Once a run has ended, Phaser ignores them and the React results screen owns R / Enter / Esc.
- Game logic that can be tested without Phaser lives in plain TypeScript modules (`game/logic/`, and `shared` for anything the server needs too) with unit tests; Phaser scenes stay thin.

### Routing (Phase 2)

React Router (declarative `<BrowserRouter>`), routes in `App.tsx`, URLs in `paths.ts`:

| URL                 | Screen                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `/`                 | Title (Play/Continue, Settings, server status; Dev tools in dev builds)                               |
| `/galaxy`           | Galaxy map                                                                                            |
| `/system/:systemId` | System map (redirects to `/galaxy` if locked or unknown)                                              |
| `/level/:levelId`   | Level intro + fact card + Launch                                                                      |
| `/play/:levelId`    | Game + results (redirects to the intro if the level is locked; `?dev=1` skips the lock in dev builds) |
| `/settings`         | Settings (reset progress)                                                                             |
| `/dev`              | Dev tools (only registered in dev builds)                                                             |

Launch pushes `/play/:id` (so back returns to the intro). Next level and Back to map use `replace`, so the history doesn't fill up with finished runs. The Vite dev and preview servers already serve `index.html` for every path. A production host needs the same SPA fallback (Phase 7).

### Level format (Phase 2)

- `LevelDefinition` (`packages/shared/src/levels/levelTypes.ts`): `id` (= catalogue planet id), `width`, `start`, `finish` (`x`, `width`; full-height gate), `coins[]`, `asteroids[]` (`x`, `y`, `radius`, `spinDegPerSec`, optional `patrol` with waypoints, speed and ping-pong/loop mode), `parTimeSeconds`, `minPlausibleTimeSeconds`, optional `tutorialPrompts[]` (`text` shown while the ship's x is in `[fromX, toX)`). Every level is 900 px tall with the ground at y = 830.
- `validateLevel()` (hand-written, no dependency) returns readable problems:
  - geometry: width range, objects inside the bounds, unique ids, valid patrols (≥ 2 points, speed > 0, start = first waypoint), rocks clear of the start (whole patrol path) and of the finish gate, coins not too close to static rocks to collect safely, gate in the last 800 px;
  - reachability: no column may be sealed by static rocks (a ≥ 100 px vertical gap everywhere);
  - timing: `0 < minPlausible ≤ straight-line time at REFERENCE_MAX_HORIZONTAL_SPEED (560 px/s) < par`.

  Every registered level is validated in tests, and in development whenever it loads.

- **Phase 4 additions** (all optional, all validated):
  - `hazards[]`:
    - `{ type: 'wind', id, fromX, toX, top?, bottom?, force: {x, y}, gust? }`
    - `{ type: 'dust', id, fromX, toX, density, push?, gust? }`
    - `gust = { periodSeconds, minFactor, phase? }` (strength = sine wave between `minFactor` and 1).
  - `checkpoints[]`: `{ id, x, y }`, left to right, each clear of every obstacle's whole path by its radius + 150 px.
  - `tutorialPrompts[].completeOn`: `'thrust' | 'steer' | 'coin'`.
  - `asteroids[].kind`: `'rock' | 'ice' | 'satellite' | 'debris'` (visual only).
  - Validation also checks:
    - hazard zones start ≥ 700 px into the level, end before the gate, and stay within `HAZARD_LIMITS` (|wind x| ≤ 900, |wind y| ≤ 350 px/s²);
    - gust periods are ≥ 2 s, dust density is ≤ 0.85, and wind bands lie inside the sky.
- **Milky Way restructure additions** (all validated):
  - Every scored level has 2–3 `checkpoints` (a shared test). A checkpoint must be clear of every obstacle path by radius + 150 px **and** at least `LEVEL_RULES.checkpointHazardClearance` (250 px, horizontally) from every wind, dust and flare zone and geyser column, so a respawn never starts inside a hazard.
  - Coins may not sit inside a geyser's eruption column (no forced near-misses into lava).
  - Builders `drift(...)` and `stream(...)` make slowly swaying obstacles for debris belts.
  - Geysers and flares are no longer combat-only: the Milky Way's 55 Cancri e, TRAPPIST-1 b and Kepler-90 b use them. Enemy waves, power-ups and the boss stay combat-only (a test asserts no Milky Way level has any).
- **Phase 5 additions** (originally combat levels only; now geysers and flares are used everywhere):
  - `hazards[]` gains two timed types:
    - `{ type: 'geyser', id, x, width, height, periodSeconds, warnSeconds, eruptSeconds, offsetSeconds? }`;
    - `{ type: 'flare', id, fromX, toX, periodSeconds, warnSeconds, durationSeconds, offsetSeconds? }`.
  - `enemyWaves[]`: `{ id, triggerX, type: 'scout'|'shooter'|'kamikaze'|'swarm', count, y, formation?, path?, drop? }`. A wave spawns when the camera's right edge reaches `triggerX`. **Enemy ids are `${wave.id}-1 … -count`**, plus `boss.id` (`enemyIdsOf(level)`), so the server can validate them.
  - `powerUps[]`: `{ id, type: 'repair'|'shield'|'rapid', x, y }`.
  - `boss?`: `{ id, x, y }`.
  - `asteroids[].kind` gains `'metal'` (indestructible).
  - `tutorialPrompts[].completeOn` gains `'fire' | 'destroy' | 'overheat' | 'split'`.
  - **Validation** also checks:
    - geysers: width 40–160, height 120–720, ≥ 1 s warning, eruption ≤ 3 s, ≥ 1 s calm per cycle;
    - flares: ≥ 2 s warning, ≤ 2 s burn, ≥ 3 s between flares, and **static shelters at most 1,000 px apart** across the zone;
    - waves: known type and formation, 1–12 enemies (swarms ≥ 3), trigger between x = 2000 and the gate, enemies inside the sky, paths only for scouts, known drop types, unique derived enemy ids;
    - power-ups: inside the level, before the gate, clear of static rocks;
    - the boss: hovers in the last 900 px before the gate, no asteroid paths in that arena.
  - The plausible-time limit includes the boss fight (see `fastestPossibleSeconds`).
- **Hazard maths** (`packages/shared/src/levels/hazards.ts`, pure, unit-tested; shared so a future server-side replay can use it):
  - `windAt(hazards, x, y, t)` sums the zones, each ramped over 160 px at its edges and scaled by its gust;
  - `dustDensityAt(hazards, x)` gives the dust strength at a position;
  - `stepDrift(drift, push, k, dt)` gives the exact drift: `d(drift)/dt = push − k·drift` (k = `tuning.windDriftDamping` = 2/s; frame-rate independent like the flight model);
  - `fastestPossibleSeconds(level)` gives the fastest possible run including tailwind drift, so `minPlausibleTimeSeconds` can't reject honest runs. The client test asserts `windDriftDamping ≥ HAZARD_LIMITS.referenceDriftDamping`.
  - Phase 5: `geyserPhase` / `geyserHeightAt` / `inGeyser` and `flarePhase` give idle → warning → active cycles, and `isShadowed(x, y, casters)` checks the flare shadow (light comes straight down; a shadow is 0.8 × an obstacle's radius wide). `fastestPossibleSeconds` adds `bossMinSeconds` = boss health ÷ `COMBAT_REFERENCE.maxPlayerDps` + the phase change (60 ÷ 10 + 1.5 = 7.5 s).
- `registry.ts` maps planet id → level. A test checks that every MVP planet has a level and every level belongs to an MVP planet. The client-only `TEST_LEVEL` uses the same format.
- **Andromeda drafts** (`packages/shared/src/levels/drafts/andromeda/`): the four Phase 5 combat levels, moved out of the Milky Way unchanged except for their ids (`draft-combat-hr8799-e`, `draft-combat-55cnc-e`, `draft-combat-trappist1-b`, `draft-combat-kepler90-b`; the `draft-` prefix can never clash with a planet id). `ANDROMEDA_DRAFTS` lists them with a title and a `basePlanetId` (the planet whose art, palette and gravity they borrow). They are **not** in the registry or the catalogue, so they never appear on the maps, the server rejects their ids (`UNKNOWN_LEVEL`, also in guest merges), and they never touch progress, the wallet or leaderboards. Tests keep them valid (`validateLevel`) and exercise the combat validation rules through an injectable `LevelLookup` (`validateCompletedRun(run, lookup)`), so the server-side combat rules stay tested while no catalogue level uses them. The client reaches them only behind `import.meta.env.DEV` (the dev menu, `resolveLevel`, `PlayRoute`), and the shared package is marked `"sideEffects": false`, so production bundles contain none of them (the bundle scan checks for `draft-combat`).
- **Difficulty report** (`packages/shared/src/levels/difficulty.ts`, pure): per level the length, obstacles, moving obstacles (drifters that sway < 100 px count as static), fastest mover, low obstacles (within 150 px of the ground), hazards, narrowest static gap, checkpoints, coins, par and gravity, plus a composite score (crowding by size, mover speed, gap tightness, hazard load weighted by pace and warning time, and gravity above 1 g). `npm run report:difficulty` prints it as a Markdown table; `levels.test.ts` asserts the curve from GDD §5.10 (Earth easiest, Saturn a breather, Neptune the Solar System peak, HR 8799 e below Neptune, then rising to Kepler-90 b, the hardest).
- Colours: `getPlanetPalette(planet)` = the planet's own palette (Solar System planets) or its system's. `background` → camera background, `primary` → horizon glow and map orb, `secondary` → surface line (darkened for the ground).

### Flight scenes

- **Scenes:** `FlightScene` (world, ship, coins, asteroids, gate, camera) and `HudScene` (coins, timer, planet label, overlays) run in parallel. The HUD is a separate scene so camera shake and scrolling never move it. They share a plain `RunState` object through the game registry: `FlightScene` writes it, `HudScene` polls it each frame. This avoids event-listener cleanup across restarts.
- **Frame loop:** read input → `stepFlight()` (pure) solves the motion exactly over `dt` and returns the end velocity and the exact displacement → the ship's Arcade body is given `displacement / dt` as this frame's velocity → `FlightScene` steps Arcade itself (`customUpdate: true`, `fixedStep: false`) with the same `dt` → velocity components blocked by world bounds are zeroed → camera (`followCameraX`, pure, exponential smoothing with a dead zone and look-ahead) and visuals. As a result, velocity _and_ position are the same at any frame rate (covered by the unit tests: 60 vs 144 fps vs uneven frame times).
- **Arcade Physics usage:** circular bodies, world bounds (the ground is the bottom bound), overlap checks for coins, asteroids and the finish zone, and debug drawing. World gravity is 0; gravity comes from the flight model, i.e. `baseGravity × planet.gravityMultiplier ^ gravityExponent`.
- **Asteroids:** bodies with `moves = false`. Their position comes from the level data each frame (`patrolPosition()`, constant speed along waypoints, ping-pong or loop), so moving hazards are deterministic.
- **Input:** held keys (thrust, steer) are polled each frame. One-shot keys (pause, restart, debug, planet select) use `keydown-*` events, deduplicated per `KeyboardEvent`, because Phaser re-dispatches a frame's whole key queue on every DOM key event.
- **Frame-time cap:** `tuning.maxFrameDeltaSeconds` (1/30 s) prevents tunnelling after a hitch.
- **Countdown and timing (Phase 2):** each run starts in `countdown` (3-2-1, `tuning.countdownStepMs`), with no control and patrols frozen, so every attempt starts from the same layout. Then `playing` begins at "GO" (the timer starts here), and the run ends in `complete` (or `crashed`, only in the combat drafts).
- **Checkpoint respawns (Milky Way restructure):** `CheckpointRespawns` (`game/logic/respawn.ts`, pure, unit-tested) is a small state machine on the **level clock**, which never stops after "GO" (patrols, geysers and flares keep their normal timing, and the run timer keeps running through a crash). `crash(t)` counts the crash and starts a `respawnDelayMs` (1 s) wait while the explosion plays and the ship is hidden; `update(t, furthestX)` then returns the respawn point (the last checkpoint passed, else the start) and starts `respawnInvulnerableMs` (2 s) of blinking invulnerability. Coins live in the `CoinTracker` and are never reset by a respawn; R restarts the scene. Only levels without combat use it: in a combat draft, losing the hull still ends the run. The crash count goes into `RunState` (HUD), the debug snapshot and the `RunReport` (`crashes`).
- **Timed hazards:** `TimedHazards` (`game/scenes/timedHazards.ts`) runs geysers (always-visible vent, warning glow and bubbles + sound, eruption column) and flares (shadows to the ground with a bright safe-shade edge, warning tint and HUD countdown) for any level. It hits once per cycle through a callback: `crash()` in the Milky Way, `CombatSystem.hitShip()` in a draft. Shadow casters are all obstacles (or, in a draft, the rocks still alive).
- **Coin magnet:** `magnetStep` (`game/logic/coinMagnet.ts`, pure, unit-tested) moves coins within `tuning.coinMagnetRadius` (70 px) towards the ship each frame (static bodies re-synced with `updateFromGameObject`). Only the pickup is easier; coin ids are validated as before.
- **Draw order:** coins, obstacles and checkpoint beacons are at depth 9, above the dust walls (6) and the dust fog (8); the ship is at 10. Obstacle, coin and ship sprites get a dark outline baked into the atlas (`withOutline` in `art/sprites.ts`). A dimming veil (depth −1, 32–40% opacity) sits between the backdrop layers and the play layer. Gas giants draw a cloud deck instead of ground (`createCloudDeck`); the floor is unchanged for physics. The ship sprite is scaled by `tuning.shipScale` (1.2) while its Arcade circle is divided by the same scale, so the hitbox stays `shipHitboxRadius`.
- **Dev-only tools** (`import.meta.env.DEV`; not in production bundles): the gravity override (keys 1–8 or click; 0 = the level's own; results then aren't saved), the debug overlay (backtick: hitboxes, camera dead zone, FPS, velocity, tuning values; the gravity list and dev key help show **only** with the overlay, so they never cover the play area), the live tuning panel (React, lazy-loaded), the dev menu at `/dev` (unlock everything, reset, level jump, Andromeda drafts), and `window.__SPACE_MISSION_DEBUG__` (snapshot incl. crashes and respawn state; layout incl. checkpoints and live obstacle positions; teleport; used by `scripts/smoke.mjs`).

### Combat (Phase 5; kept for Andromeda)

- **On/off:** `isCombatLevel(planet, isDraft)` is true only for an Andromeda draft (every catalogue planet has `combatEnabled: false`). FlightScene creates a `CombatSystem` only then. No Milky Way level constructs one, so none has a weapon (the smoke test fires in all 32). The combat dev keys (H, K) and spawn buttons are bound only when a `CombatSystem` exists, i.e. only in drafts; the music director picks the combat track only for drafts.
- **Pure logic** (`game/combat/logic/`, unit-tested):
  - `Weapon`: fire interval, heat, overheat lock, rapid fire; frame-rate independent.
  - `Defense`: hull, recharging shield, invulnerability, hits taken, god mode.
  - `rockHp` / `splitRock`: health by size, fragments.
  - `enemyMotion`: formations, scout sine and swoop, swarm weave, the shooter timeline with its charge-up, kamikaze lock → dash, aiming.
  - `dueWaves`: wave triggers.
  - `BossBrain`: phases, the telegraph → attack schedule, ring and spread angles.
  - All numbers are in `combatTuning.ts`, one commented config. Enemy health and points are in shared `ENEMY_STATS`.
- **`CombatSystem`** (Phaser) runs it each frame: input (or auto-fire) → weapon → spawning waves and the boss → moving everything → circle-collision tests → damage, scoring and drops.
  - **Pooling:** player bullets, enemy bullets, fragments and particles come from Phaser groups (`get` / `killAndHide`).
  - **Enemy bullets** only spawn from enemies that are on screen.
  - **Flashes** use the Phaser 4 tint mode (`setTint().setTintMode(FILL)`); `setTintFill` no longer exists.
  - **Boss fight:** the camera holds the final screen and the world bounds close the arena. The gate stays outside the world until the boss is destroyed.
- **Reporting:** the run report adds `destroyedEnemyIds` (level ids only; boss minions have no id and score nothing) and `hitsTaken` (every shield or hull hit).
- **HUD:** hull pips, the shield ring, the heat bar (rapid-fire timer / OVERHEATED) and the boss bar. The flare tint and countdown moved to `RunState` (`flareWarning`, `flareActive`) since flares are no longer combat-only.
- **Settings:** auto-fire and reduced motion live in `settings/gameSettings.ts` (localStorage; reduced motion defaults to `prefers-reduced-motion`).
- **Dev tools** (development builds only; their bodies are compiled out of production, and the bundle scan checks for their strings):
  - G god mode, H refill, K skip to boss, and spawn buttons in the dev HUD;
  - debug-hook `godMode`, `refill`, `skipToBoss`, `spawn` and `damageBoss` (used by the smoke test).

### Deep Space Run (endless mode)

Rules, numbers and the anti-cheat rationale are in [DEEP-SPACE-RUN.md](DEEP-SPACE-RUN.md).

- **Shared** (`packages/shared/src/endless/`, pure, used by the client, the server and the tests):
  - `rules.ts`: constants, the speed and density curves, the exact scroll distance, score and multiplier.
  - `zones.ts`: the zone list and the cached course plan (zone → breather + segments).
  - `random.ts`: seeded mulberry32 and seed mixing.
  - `chunks.ts`: the 23 hand-designed chunks.
  - `generator.ts`: `generateSegment(seed, index)`.
  - `fairness.ts`: `checkCourse`, the level rules plus a safe path at the scroll speed.
  - `validation.ts`: `validateEndlessRun`, bests, merge plausibility, unlock and zone labels.
  - `report.ts`: `npm run report:endless`.
  - Bump `ENDLESS_GENERATOR_VERSION` whenever a seed would produce a different course.
- **Client:**
  - `game/endless/EndlessScene.ts` + `EndlessHudScene.ts` run as their own Phaser game mode (`createGame({ mode: 'endless' })`). They reuse the flight model, hazard maths, `HazardLayer`, `DarknessLayer`, `BackdropLayers`, the pause controller and the pause overlay. `FlightScene` is untouched apart from moving shared helpers into `logic/hazardWarning.ts`, `gasGiants.ts` and `scenes/pauseOverlay.ts`.
  - `SegmentWindow` (`endlessLogic.ts`) builds segments 900 px before they scroll in and releases them 300 px after they leave.
  - Rocks and coins are pooled physics images.
  - Each segment's hazards get their own `HazardLayer`, destroyed with the segment.
  - `BackdropLayers` gained `parallaxScale` / `originScrollX` options, `setAlpha` / `setVisible` / `destroy`, and reference-counted planet textures. Levels use the defaults, so nothing changes for them.
  - The floor is a scrolling tile (`endlessGround.ts`) per zone.
  - React: `screens/EndlessScreen.tsx` (route, how-to card, saving) and `EndlessResults.tsx`.
- **Saving:**
  - Guests: an optional `endless` block in the save file (no version bump; older saves read as "never played"), with the daily coin cap by local date.
  - Accounts: `ApiProgressRepository.saveEndlessRun` → `POST /api/endless/runs`, queued offline in its own `PendingRunQueue`.
  - Both run the shared checks first (`progress/endlessLocal.ts`).
- **Dev tools** (development builds only, stripped like the others and covered by `check:no-dev`): `/endless?zone=N&speed=K&god=1&seed=S`, G for god mode, a seed / zone / speed line in the HUD, and the `window.__SPACE_MISSION_ENDLESS__` test hook used by `smoke:endless` and `stress --endless`.

### Asset pipeline (Phase 4)

- **All art is generated in code** (allowed source (c) in the brief). The look is consistent and no image files are downloaded or shipped:
  - `src/art/planets.ts` paints planets, moons and stars with Canvas 2D (seeded fBm noise, bands, storms, craters, rings, a lit limb, atmosphere glow). Its `viewTilt` option shows mid-latitudes on horizon views. The disc is cut out with an anti-aliased `destination-in` fill.
  - `src/art/sprites.ts` paints the ship, flame frames, coin frames, rocks, ice, satellite, debris, gate pylon, beacon, streaks and fog.
  - `src/art/backdrops.ts` describes each Solar System level's layers (data); `game/scenes/backdrop.ts` builds them (parallax factors, animated near layer).
- **Texture atlas:** every small sprite (about 40 frames) is painted once into one 1024-px canvas by `art/atlas.ts` (shelf packing) and registered as a single Phaser texture with named frames (`game/textures.ts`), plus the `flame`, `booster` and `coin-spin` animations. Large backgrounds (planets, the Sun, sky gradients, dust walls) are separate canvas textures, painted at a fixed resolution (planet radius 400 px) and scaled. Textures are cached in the game's texture manager, so retries don't repaint.
- The same painters draw the React map icons (`components/PlanetIcon.tsx`, cached as data URLs), so maps and levels match.
- **Size:** 0 bytes of image or audio files. The art and audio code adds about 20 KB gzipped to the main bundle. Generating a level's textures takes well under the 2-second countdown.
- **Credits:** [CREDITS.md](../CREDITS.md) lists every asset. `npm run check:credits` (in `npm run check`, also run by a client test) fails if a file under `apps/client/public/assets/` has no row in its "Asset files" table, or a row points at a missing file. To add a downloaded CC0 or NASA asset later: put the file in `apps/client/public/assets/`, add its row (path, source URL, author, licence, changes), and load it with Phaser's loader.

### Audio (Phase 4)

- **`src/audio/audioManager.ts`** is a single `AudioManager` (Web Audio API) shared by React and Phaser; Phaser's own sound system is disabled (`audio: { noAudio: true }`).
  - The `AudioContext` is created on the first pointer or key event (the autoplay rule), so nothing is logged before then; a track requested earlier starts on unlock.
  - Buses: master (mute) → music and effects gains (volume sliders squared for perceived loudness).
  - Settings `{ musicVolume, sfxVolume, muted }` are saved in localStorage (`space-mission:audio`), parsed defensively, and exposed to React through `useSyncExternalStore`.
- **Music** (`src/audio/music.ts`, pure and tested): tracks are data (bpm, a 4-bar chord loop, parts), and `barEvents(track, bar)` turns a bar into note events. The manager schedules whole bars about 0.35 s ahead with a 60 ms timer (sample-accurate, so there's no loop seam).
  - `setMusic(name)` does nothing if that track is already playing, which keeps music continuous across screens; switching tracks crossfades over 1.2 s.
  - `AudioDirector` in `App.tsx` picks the track from the route: `/play/*` → gameplay, everything else → menu.
- **Effects** are short synthesised tones and filtered-noise bursts. The thrust rumble is a looping band-passed noise source with fade in/out, driven by FlightScene (and stopped on pause or scene shutdown). Results stars play `playStar(i)` in time with the pop-in animation.

### Accounts on the client (Phase 3)

- `ProgressProvider` owns the session and picks the repository:
  - At startup it calls `GET /api/auth/me`. A signed-in player uses `ApiProgressRepository`; otherwise the guest `LocalStorageProgressRepository`.
  - If the server can't be reached, a remembered account opens from its cached progress (offline); with no remembered account, the game runs in guest mode.
  - After login or register, the local guest save is merged (§8), then archived. Logout archives any save and starts a fresh guest.
- **`ApiProgressRepository`** implements the same `ProgressRepository` interface.
  - `saveResult` posts `{ levelId, timeMs, collectedCoinIds }` and returns the server's stars, score, coins banked and unlocks.
  - On a network error, 5xx or 429, it validates and scores the run locally with the shared rules, shows that optimistic result, and stores the run in a per-account **`PendingRunQueue`** (localStorage, max 50).
  - The queue is retried on the next launch (`load`) and after the next successful submission.
  - Validation rejections (4xx) are shown to the player and never queued or retried.
  - The screens show a "Not synced yet (n)" badge while runs are queued.
- **Screens:** `/login`, `/register` (explains cloud save + leaderboards; no email), and `/leaderboards` (global).
  - The title screen has the account area (username, Log out) and the wallet.
  - The galaxy map has the wallet and a Leaderboard button.
  - The level intro and results screen have a Leaderboard tab (fastest time / best score, top 10, your rank). Guests see it read-only with a "Create an account" prompt.

### State and persistence (Phase 2: guest mode)

- **`ProgressRepository`** (`progress/ProgressRepository.ts`): `load()`, `saveResult(run)` and `reset()`, all async. `saveResult` returns the new snapshot plus the `RunOutcome` (stars, new bests, first clear, unlocked levels and systems). In Phase 3 an API implementation computes the outcome on the server behind the same interface.
- **`LocalStorageProgressRepository`**: key `space-mission:save`. The save is `{ version: 2, guestId, createdAt, updatedAt, progress: { levels: { [levelId]: { bestStars, bestTimeMs, bestCoins, bestScore, completions } } } }`. Migration `1 → 2` (Phase 3) adds `bestScore`. The guest wallet is the sum of best coin counts.
  - `saveFormat.parseSave()` never throws. Missing data gives a fresh save with a new guest UUID. Older versions run through `SAVE_MIGRATIONS` step by step. Invalid JSON, a missing or newer version, or a failed migration all give a fresh save; the old text is copied to `space-mission:save:backup` and the player sees a one-time notice. Malformed level entries are dropped individually.
  - If localStorage is blocked or full, the game keeps running from memory, and the title and results screens say progress won't persist.
  - Reset keeps the guest id. `newGuestId()` falls back to `getRandomValues` where `crypto.randomUUID` is unavailable (plain-http LAN testing).
- **`ProgressProvider` / `useProgress()`** load once and share the snapshot, `recordRun`, `resetProgress` and `unlockOptions` with every screen.
- Unlock state is **derived** from progress + catalogue (`getLevelStatus`, `getSystemStatus`, `canPlay` in shared), never stored. The dev "unlock everything" switch is a separate dev-only localStorage flag passed as `unlockOptions`; it never touches the save.
- Results are not saved for the dev test level or when the dev gravity override is active.

---

## 4. Server architecture

- `buildApp({ config, db })` constructs the Fastify instance. `index.ts` only loads config, creates the Prisma client and calls `listen()`. Tests call `buildApp()` with a test database and use `app.inject()` (no network port).
- **Plugins and hooks**, in order:
  - `@fastify/helmet`: security headers, CSP `default-src 'none'; frame-ancestors 'none'`.
  - `@fastify/cors`: only `CLIENT_ORIGIN`, with credentials.
  - `@fastify/cookie`.
  - `@fastify/rate-limit`: per route, not global.
  - The origin check (CSRF).
  - The session hook, which resolves `request.user` from the cookie on every request.
- **Validation:** every route has a JSON Schema for its body, params and query. Unknown properties are rejected (`removeAdditional: false`), and the body limit is 64 KB.
- **Errors:** every error response is `{ error: { code, message } }` (`ApiErrorBody` in shared). Unexpected errors are logged and return a generic 500.
- **Code layout:** `src/auth/` (password, sessions, plugin), `src/services/` (progress, leaderboards), `src/routes/` (thin HTTP layer), `src/security.ts` (origin check), `src/db.ts` (Prisma client on `@prisma/adapter-pg`).
- **All game rules come from `@space-mission/shared`**: validation, stars, score, unlocks, merge and the wallet rule. The server never re-implements them.

---

## 5. Data model

Defined in [`apps/server/prisma/schema.prisma`](../apps/server/prisma/schema.prisma). The first migration is `prisma/migrations/*_init`.

Content (levels, systems, upgrades) is **not** stored in the database. Tables reference it by **string ids** from the shared catalogue (e.g. `"sol-earth"`). **Unlocks, total stars and the wallet balance are never stored:** they are derived on each request.

| Table                 | Purpose                                                    | Key columns / indexes                                                                                                                                                                                                                                                                                                       |
| --------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`               | Accounts (no email)                                        | `id` uuid; `username` (display form, public); `username_key` (lower-case, **unique**: names are unique case-insensitively); `password_hash` (Argon2id)                                                                                                                                                                      |
| `sessions`            | Server-side sessions behind the cookie                     | `token_hash` (unique, SHA-256 of the cookie token), `user_id`, `expires_at` (sliding), `last_seen_at`, `revoked_at`, `user_agent`; indexes on `user_id`, `expires_at`                                                                                                                                                       |
| `level_progress`      | Each player's bests per level (one row per user and level) | PK (`user_id`, `level_id`); `best_stars`, `best_time_ms`, `best_coins`, `best_score`, `completions`, `best_time_at`, `best_score_at`, `first_completed_at`. Indexes (`level_id`, `best_time_ms`, `best_time_at`) and (`level_id`, `best_score` DESC, `best_score_at`) serve the per-level leaderboards                      |
| `runs`                | Every accepted, server-validated run                       | `user_id`, `level_id`, `time_ms`, `coins_collected`, `coin_ids` (text[]), `destroyed_enemy_ids` (text[]), `hits_taken` (self-reported), `crashes` (self-reported, default 0; migration `*_run_crashes`), `stars`, `score`, `coins_banked` (all server-computed); indexes (`user_id`, `created_at`), (`level_id`, `time_ms`) |
| `wallet_transactions` | Append-only coin ledger                                    | `user_id`, `amount` (±), `reason` enum (`LEVEL_BEST`, `GUEST_MERGE`, `SHOP_PURCHASE`, `ADMIN_ADJUSTMENT`), `reference` (level id), `run_id`; index (`user_id`, `created_at`)                                                                                                                                                |
| `endless_bests`       | Each player's Deep Space Run bests (one row per user)      | PK `user_id`; `best_score`, `best_distance_m`, `furthest_zone`, `runs`, `best_score_at` (for a future leaderboard), `updated_at`; index (`best_score` DESC, `best_score_at`). Migration `*_endless_bests`, which also adds the ledger reason `ENDLESS_RUN`                                                                  |
| `merged_guests`       | Guest saves already merged (idempotency)                   | `guest_id` (PK: a guest id merges once), `user_id`, `levels_count`, `coins_banked`, `merged_at`                                                                                                                                                                                                                             |
| `user_upgrades`       | Owned ship upgrades (post-MVP shop)                        | unique (`user_id`, `upgrade_id`), `tier`                                                                                                                                                                                                                                                                                    |

Notes:

- **Wallet balance = `SUM(amount)`** of the user's ledger rows (no separate balance table, so there's nothing to drift out of sync). The future shop will insert a negative `SHOP_PURCHASE` row inside the same per-user lock (see §9).
- **Leaderboards read `level_progress`**, so each player appears once with their best. `runs` keeps the full history for analytics and later anti-cheat review.
- Rejected runs are **not stored**. They are logged (`warn`, with user id, level and code).

---

## 6. Authentication and sessions

- **Accounts:** username + password only (no email: less personal data to hold). Rules are in `packages/shared/src/accounts.ts` and shared with the sign-up form:
  - usernames are 3–20 characters `[A-Za-z0-9_]`, unique case-insensitively (`username_key`);
  - a small blocklist covers reserved names (admin, root, support, guest, …) and offensive fragments;
  - passwords are 8–128 characters.
- **Hashing:** Argon2id via `@node-rs/argon2` (prebuilt native module, no system install), 19 MiB memory, 2 iterations, 1 lane (the OWASP minimum).
- **Login errors are generic** ("Incorrect username or password.") for both unknown users and wrong passwords. Unknown users are verified against a dummy hash, so both cases take the same time.
- **Sessions:**
  - Logging in creates a random 32-byte token (base64url). Only its SHA-256 is stored in `sessions`; the raw token lives only in the cookie.
  - The cookie is `sm_session`: `httpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production (`NODE_ENV=production` or `COOKIE_SECURE=true`).
  - **Sliding expiry:** a session lasts `SESSION_TTL_DAYS` (30) without use. Once less than half its lifetime remains, a request pushes `expires_at` to now + TTL and re-sends the cookie. Fresh sessions aren't rewritten on every request.
  - Expired or revoked sessions resolve to "guest", and the dead cookie is cleared.
  - **Logout revokes** the session server-side (`revoked_at`), so a copied cookie stops working. Deleting the user's session rows logs out every device.
- **CSRF:** SameSite=Lax cookies plus an **Origin check**: every state-changing request (anything but GET/HEAD/OPTIONS) must carry an `Origin` (or, failing that, a `Referer`) that matches `CLIENT_ORIGIN`. Otherwise it gets 403 `BAD_ORIGIN`. JSON bodies only.
- **CORS** allows only `CLIENT_ORIGIN`, with credentials. In development the client calls the API through the Vite proxy, so it's same-origin anyway.
- **Rate limits** (`@fastify/rate-limit`, in-memory per process):
  - login and register: `AUTH_RATE_LIMIT_MAX` (10) per minute per IP, each;
  - run submissions: `RUN_RATE_LIMIT_MAX` (30) per minute **per user**;
  - guest merges: 10 per minute per user.
  - Going over returns 429 `RATE_LIMITED`. Behind a proxy, set `TRUST_PROXY=true`. With several server instances, a shared store (e.g. Redis) would be needed (Phase 7).
- **Password reset is out of scope for the MVP** (there's no email to send to). See the ROADMAP.

---

## 7. REST API

All routes are under `/api`, JSON in and out. 🔒 = needs a session (401 `UNAUTHENTICATED` otherwise). Types are in `packages/shared/src/api.ts`.

| Method | Path                                                        | Purpose                                                                                                                                                                                                                                                                                                                                           |
| ------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`                                               | Liveness: `{ status, timestamp, uptimeSeconds }`                                                                                                                                                                                                                                                                                                  |
| GET    | `/api/config`                                               | Public settings the client must agree with: `{ progressionLocksEnabled }`                                                                                                                                                                                                                                                                         |
| POST   | `/api/auth/register`                                        | `{ username, password }` → 201 `{ user }`, sets the session cookie. 400 `INVALID_USERNAME` / `INVALID_PASSWORD`, 409 `USERNAME_TAKEN`                                                                                                                                                                                                             |
| POST   | `/api/auth/login`                                           | `{ username, password }` (any casing) → `{ user }`, sets the cookie. 401 `INVALID_CREDENTIALS`                                                                                                                                                                                                                                                    |
| POST   | `/api/auth/logout`                                          | Revokes the current session and clears the cookie → 204 (also fine without a session)                                                                                                                                                                                                                                                             |
| GET    | `/api/auth/me`                                              | `{ user: { username } \| null }`                                                                                                                                                                                                                                                                                                                  |
| DELETE | `/api/auth/account` 🔒                                      | `{ password }` → 204; deletes the user and **everything** that cascades from it (sessions, level progress, runs, coin ledger, merged guest records, upgrades), clears the cookie. 401 `INVALID_CREDENTIALS` on a wrong password; rate-limited like login                                                                                          |
| GET    | `/api/progress` 🔒                                          | `{ levels, totalStars, wallet, endless, unlocks: { levels, systems } }`; unlocks are computed with the shared rules; `endless` = Deep Space Run bests                                                                                                                                                                                             |
| POST   | `/api/endless/runs` 🔒                                      | Deep Space Run: `{ seed, generatorVersion, durationMs, distancePx, coinsByZone, score }` → `{ result: { score, distanceM, furthestZone, coins, coinsBanked, newBest }, progress }`. The server regenerates the course from the seed and checks it (422 `ENDLESS_*`, see [DEEP-SPACE-RUN.md](DEEP-SPACE-RUN.md)); same per-user rate limit as runs |
| POST   | `/api/runs` 🔒                                              | `{ levelId, timeMs, collectedCoinIds, destroyedEnemyIds?, hitsTaken? }` (defaults `[]` / `0`, so runs queued offline by older clients still sync) → `{ result: { stars, score, coinsBanked, firstClear, newBest, unlockedLevelIds, unlockedSystemIds }, progress }`. 422 with a rejection code (see §9)                                           |
| POST   | `/api/progress/merge` 🔒                                    | `{ guestId, levels, endless? }` → `{ progress, merge: { alreadyMerged, levelsMerged, coinsBanked, rejected[], endlessMerged } }`. 409 `GUEST_ALREADY_MERGED` if another account merged that guest id. `endless` (optional) carries the guest's Deep Space Run bests (merged field by field if plausible) and at most 200 endless coins            |
| GET    | `/api/leaderboards/levels/:levelId?type=time\|score&limit=` | Top entries `{ rank, username, value }[]` + `me: { rank, value } \| null`. `limit` is 1–50 (default 10); 404 for non-playable levels                                                                                                                                                                                                              |
| GET    | `/api/leaderboards/global?limit=`                           | Total stars, ties broken by the lower sum of best times; same shape                                                                                                                                                                                                                                                                               |

Leaderboards are public (guests get `me: null`). **Only usernames leave the server**: no ids, no timestamps.

---

## 8. Guest → account merge

```
Guest plays ──► progress in localStorage (save v2, with a random guestId)
                    │
     register or login succeeds (session cookie set)
                    │
Client: POST /api/progress/merge { guestId, levels: { [levelId]: LevelRecord } }
                    │
Server, in ONE transaction, holding a row lock on the user:
  guestId already merged? ─ same account → no-op ("alreadyMerged": idempotent)
                          └ other account → 409 GUEST_ALREADY_MERGED
  for each guest record:  validateGuestRecord (shared)
      level exists and is in the MVP; bestCoins ≤ level coins; bestTimeMs ≥ minPlausible;
      claimed stars/score capped at what (bestCoins, bestTimeMs) could give. Unlock order is
      NOT checked (guest unlocks used the same shared rules); impossible records are rejected
  merge best-of per field (stars max, time min, coins max, score max; completions added)
  bank max(0, guestBestCoins − accountBestCoins) per level → GUEST_MERGE ledger rows
  insert merged_guests(guestId)
                    │
Client: archives the guest save (copied to space-mission:save:merged:<guestId>, kept as a
        backup, never used again) and switches to ApiProgressRepository.
Logout: back to guest mode with a FRESH local save (new guestId); the merged save is not reused.
```

- **Deep Space Run:** the request may carry `endless: { stats, coins }`. If `plausibleEndlessStats` (shared) accepts the bests, they are merged field by field (runs added) into `endless_bests`, and at most 200 coins go in as a `GUEST_MERGE` row with reference `endless`. All of this happens in the same transaction and under the same guest id, so it is idempotent too.
- Idempotency comes from two sides. The `merged_guests` primary key makes a repeat a no-op, and even without it best-of merging plus improvement-only banking never double counts coins.
- If the merge request fails because the server can't be reached, the guest save stays and the merge is retried on the next launch while signed in.
- Merged records feed the leaderboards like runs do, since they passed the same time and coin checks. The `runs` table only holds individually submitted runs.

---

## 9. Result validation

The client is untrusted. Every `POST /api/runs` goes through these checks, in order. Rejections are HTTP 422 with a stable `code` (`ResultRejection` in shared) and are logged, not stored.

| Check          | Rule                                                                                                                                             | Code                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Shape          | JSON Schema: `levelId` (slug), `timeMs` ≥ 0, `collectedCoinIds` (≤ 200 strings); unknown fields (e.g. client `stars`) are rejected               | 400 `VALIDATION_ERROR`                    |
| Level exists   | id is in the catalogue (Andromeda draft ids never are)                                                                                           | `UNKNOWN_LEVEL`                           |
| Level playable | in the MVP and has a level definition                                                                                                            | `LEVEL_NOT_PLAYABLE`                      |
| Time           | finite, 0 ≤ timeMs ≤ 1 h                                                                                                                         | `INVALID_TIME`                            |
| Plausible      | `timeMs ≥ level.minPlausibleTimeSeconds × 1000`                                                                                                  | `TIME_TOO_FAST`                           |
| Coins          | no more ids than the level has coins                                                                                                             | `TOO_MANY_COINS`                          |
| Coins          | every id exists in that level                                                                                                                    | `INVALID_COIN_ID`                         |
| Coins          | no id repeated                                                                                                                                   | `DUPLICATE_COIN_ID`                       |
| Enemies        | Non-combat levels: none allowed                                                                                                                  | `INVALID_ENEMY_ID`                        |
| Enemies        | No more ids than the level has enemies                                                                                                           | `TOO_MANY_ENEMIES`                        |
| Enemies        | Every id is one of `enemyIdsOf(level)`                                                                                                           | `INVALID_ENEMY_ID`                        |
| Enemies        | No id repeated                                                                                                                                   | `DUPLICATE_ENEMY_ID`                      |
| Boss           | Levels with a boss: its id must be in the list (the gate only opens after it)                                                                    | `BOSS_NOT_DEFEATED`                       |
| Crashes        | Optional, default 0 (older clients). Integer, 0 ≤ crashes ≤ 1000 (schema and `MAX_CRASHES`; self-reported, see below)                            | 400 from the schema, or `INVALID_CRASHES` |
| Hits           | Integer, 0 ≤ hits ≤ 200 (`COMBAT_REFERENCE.maxHitsTaken`); exactly 0 on non-combat levels, i.e. every Milky Way level (self-reported, see below) | `INVALID_HITS` (or 400 from the schema)   |
| Unlocked       | `canPlay(progress, levelId)` on the player's stored progress                                                                                     | `LEVEL_LOCKED`                            |
| Rate           | per-user limit                                                                                                                                   | 429 `RATE_LIMITED`                        |

Then, inside one transaction holding a per-user row lock (`SELECT … FOR UPDATE` on `users`, so concurrent runs and merges can't race):

1. `applyRunResult` (shared) computes stars and score and merges the bests separately.
2. The `level_progress` row is upserted.
3. The run is inserted.
4. If coins were banked, a `LEVEL_BEST` ledger row is inserted that references the run.

The guest client runs the same `validateCompletedRun` before saving, so a guest can never store a result the server would refuse.

Hardening options for later: signed run tokens with server timestamps (wall-clock ≥ claimed time), input replay of top entries on the deterministic physics, and flagging outliers for review.

**Wallet rule:** coins are banked only when a level's best coin count improves, by `newBestCoins − previousBestCoins`. Replays can't farm, and the balance always equals the sum of best coin counts until the shop exists. Guests see the same number, computed locally as `walletFromProgress`.

**Score rule:** `score = coins × 100 + round(max(0, par − time) × 50) + Σ enemy points` (par and time in seconds, computed in integer milliseconds; enemy points from `ENEMY_STATS`, the boss's being the 3,000 bonus). It is defined once as `calculateScore` in shared. Crashes add no score penalty (they only cost time). Stars: 3 stars need every coin, time ≤ par and `crashes ≤ STAR_RULES.threeStarMaxCrashes` (0); combat levels also need `hitsTaken ≤ STAR_RULES.threeStarMaxHits` (1). The minimum plausible time is unchanged by checkpoints, since a respawn only ever adds time.

**Limitation: hits taken are self-reported.** The server checks that the number is a sensible, non-negative integer, but it **cannot know** how many hits a run really took, because the fight happens on the client. A modified client could claim 0 hits for a third star, or list enemies it never shot (only ids that exist in the level, each once). The other checks narrow this down but don't close it: the time floor, coin and enemy validation, and the boss-required rule. Possible future approaches are in the ROADMAP: replaying recorded inputs on the deterministic simulation for leaderboard runs, signed run tokens, and outlier review.

**Limitation: crashes are self-reported too** (the same limitation as hits taken). The server checks only that the count is a sensible, non-negative integer; a modified client could report 0 crashes to claim a third star. The time floor and coin checks still apply, and the same future approaches (input replay, signed tokens, outlier review) would close it. Results saved before checkpoints existed have no crash count; they keep the stars they earned and are never recomputed.

Guest merges get the same checks where a record allows them: the boss level's time floor, and `bestScore` capped at the coins + time bonus + **every** enemy's points. Records contain no hit or crash counts, so merged stars are capped by coins and time only; old and new guest saves merge the same way (the save format did not change).

---

## 10. Environments and configuration

| Variable                                    | Where          | Purpose                                                                                                                                                 |
| ------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HOST`, `PORT`                              | server         | Listen address (default `127.0.0.1:3000`)                                                                                                               |
| `NODE_ENV`                                  | server         | `production` → Secure cookies, `DATABASE_URL` required                                                                                                  |
| `DATABASE_URL`                              | server         | PostgreSQL; `?schema=` selects the schema (default `public`)                                                                                            |
| `TEST_DATABASE_URL`                         | server tests   | Optional database for API tests (defaults to `DATABASE_URL`); tests always use their own throwaway schema                                               |
| `CLIENT_ORIGIN`                             | server         | Allowed browser origin(s), comma-separated (CORS + CSRF check)                                                                                          |
| `SESSION_TTL_DAYS`                          | server         | Sliding session lifetime (30)                                                                                                                           |
| `COOKIE_SECURE`                             | server         | Force `Secure` cookies outside production                                                                                                               |
| `TRUST_PROXY`                               | server         | Trust `X-Forwarded-*` (behind a reverse proxy)                                                                                                          |
| `AUTH_RATE_LIMIT_MAX`, `RUN_RATE_LIMIT_MAX` | server         | Per-minute limits (10 per IP per auth route, 30 runs per user)                                                                                          |
| `PROGRESSION_LOCKS_ENABLED`                 | server         | `false` = review mode (see below). Missing = `true`. Must be `true` in production                                                                       |
| `VITE_API_BASE_URL`                         | client         | API base path (default `/api`; proxied by Vite in dev)                                                                                                  |
| `VITE_PROGRESSION_LOCKS_ENABLED`            | client         | Same setting for the client. Production builds ignore `apps/client/.env` for it and default to `true`                                                   |
| `VITE_ONLINE_FEATURES`                      | client (build) | `false` = static build with no server: the API client never makes a request; accounts and leaderboards show "Online features are unavailable right now" |
| `VITE_ROUTER`                               | client (build) | `hash` = hash URLs (`index.html#/galaxy`) for static hosting in a subfolder or iframe                                                                   |
| `CLIENT_BASE`                               | client (build) | Vite `base`; `./` makes every asset path relative (portal and playtest builds)                                                                          |
| `VITE_PLAYTEST`                             | client (build) | `true` = shows "Copy my results" on the title screen                                                                                                    |
| `VITE_FEEDBACK_URL`                         | client (build) | Optional "Send feedback" link on the title screen (hidden when empty)                                                                                   |
| `POSTGRES_*`                                | root `.env`    | docker-compose overrides                                                                                                                                |

`.env` files are gitignored; only `.env.example` templates are committed. There are no signing secrets: session tokens are random and stored hashed.

**Progression locks (review mode).** `PROGRESSION_LOCKS_ENABLED` (server) and `VITE_PROGRESSION_LOCKS_ENABLED` (client) are both parsed by the shared `parseProgressionLocks`, where missing or empty means `true`, and turned into unlock options by `unlockOptionsFor` (`packages/shared/src/progression/locks.ts`). The unlock rules themselves (`getLevelStatus`, `getSystemStatus`, `canPlay`) are unchanged. With locks off they receive their existing `{ unlockAll: true }` option, which opens every MVP level and keeps planets without a level "coming soon". The server passes those options into `canPlay` (the only check skipped when locks are off; coin ids, times, enemy ids, the boss kill and hits are still validated) and into the `unlocks` of progress responses. It serves its value at `GET /api/config`. The client uses the server's value whenever it can reach it (the server validates runs, so it wins), shows a dev-only warning on the galaxy map when the two differ, and shows a "Review mode" banner when locks are off. As safety nets, `vite.config.ts` bakes `true` into production builds unless the build environment itself sets the variable, and the server logs a warning at startup when locks are off.

**Local database:** `npm run db:up` starts PostgreSQL 17 on host port **5433**. `npm run db:migrate -w @space-mission/server` applies migrations in development, and `db:deploy` (`prisma migrate deploy`) applies them on release.

**Deployment (Phase 7, to be decided):** the client builds to static files (any static host or CDN, or served by Fastify for a single origin; either way, configure the SPA fallback and `CLIENT_ORIGIN`). The server runs as a Node process with managed PostgreSQL and `NODE_ENV=production`.

---

### Offline and static builds (web portals, the itch.io playtest)

Web portals host a static copy of the game, so it must be fully playable without the server.

- **Guest play needs no server:** progress, unlocks, stars and the wallet are computed locally with the shared rules (local storage). Online features are accounts, cloud save and leaderboards.
- **Unreachable server:** `lib/api.ts` treats a network failure, a 502/503/504, or any non-JSON answer (a static host's 404 page or SPA fallback for `/api/...`) as "unreachable" (`NetworkError`) and reports it to `lib/online.ts`. Screens read `useOnlineState()`: leaderboards (global, level intro, results) and the log-in / create-account screens show one calm message, "Online features are unavailable right now", and the title badge says guest play works as normal. Each page load makes at most a handful of requests (`/config`, `/auth/me`, `/health`); nothing polls or retries in a loop (the pending-run queue retries only after the next successful request).
- **Static builds** (`VITE_ONLINE_FEATURES=false`): the API client never touches the network at all (no requests, so no browser console noise), the online-only UI is hidden (Log in / Create account, the server status badge, the galaxy map's Leaderboard button and the leaderboard tabs; the `/login`, `/register` and `/leaderboards` routes still show the calm message if opened directly), `CLIENT_BASE=./` makes asset paths relative, and `VITE_ROUTER=hash` uses hash URLs, because a portal iframe at an unknown subfolder can't serve deep links. `npm run build:playtest` sets all of these (plus locks ON and `VITE_PLAYTEST=true`), checks the output and writes the itch.io zip (`scripts/build-playtest.mjs`, a small built-in zip writer, no dependency).
- **Smoke check:** `npm run smoke:offline` (`scripts/smoke-offline.mjs`) serves (A) the normal production build with `/api` answering 502, and (B) the unzipped playtest zip from a subfolder inside an iframe, and clicks through title, maps, a real Mercury run, results, leaderboards, log-in, create-account, Settings and all 32 levels. B must make zero API requests and log nothing; A may only show the browser's own "Failed to load resource" lines for its few `/api` requests.
- **Local play statistics** (`progress/playStats.ts`, key `space-mission:play-stats`): attempts (each "GO") and crashes per catalogue level, reported by FlightScene through `FlightLaunch.onRunEvent`. Stored next to the save, not in it, so the save format and the server are unchanged; cleared by "Reset progress". Used only by the playtest "Copy my results" summary (`progress/playtestSummary.ts`).

### Size budget

`npm run check:size` (`scripts/check-size.mjs`, part of `npm run check` after the build) measures the **initial download**: `index.html`, the entry script, its stylesheet and every chunk it preloads or imports statically (dynamic imports count only in the total). It fails above **8 MB uncompressed**. Today the whole build is 4 files, about 1.76 MB (0.48 MB gzipped), and all of it is initial: Phaser is 1.34 MB (0.34 MB gzipped) and the app chunk (React, game code, every level's data, the parked combat code) 0.45 MB (0.14 MB gzipped). All art and audio are generated in code, so there are no asset files. The only thing loaded up front that the first level doesn't need is the combat code (kept for Andromeda, unreachable in production): small, and it could become a lazy chunk later.

### Renaming the game

The display name, tagline and description live in **`GAME_BRAND`** (`packages/shared/src/brand.ts`). The title screen, the page `<title>` and meta description / Open Graph tags (filled into `index.html` by a small Vite plugin), the Settings text and the playtest results summary all read it. A rename would still touch these, which can't read the constant:

- npm package names: `space-mission` (root, also the playtest zip's file name) and the `@space-mission/shared`, `@space-mission/server`, `@space-mission/client` workspaces (every import of `@space-mission/shared`), plus their `description` fields;
- local storage keys `space-mission:save`, `:save:backup`, `:account`, `:audio`, `:settings`, `:play-stats`, `:dev:unlock-all` and the `__space-mission-probe__` probe. **Keep these** (or add a migration), or players lose their saves;
- the session cookie `sm_session` (renaming it logs everyone out);
- Docker and the database: container `space-mission-db`, database `space_mission`, user `space` (docker-compose, `.env` files, `DATABASE_URL`);
- the dev-only debug hook `window.__SPACE_MISSION_DEBUG__`;
- document titles (README, GDD, ARCHITECTURE, ROADMAP, FACTS, CREDITS, PLAYTEST) and a few code comments (Markdown can't import the constant).

### Determinism (for input replay)

Input replay (ghost racing, server-side verification of runs) needs a **deterministic, fixed-timestep simulation**: the same inputs at the same ticks must always produce the same run. The current physics is solved exactly per frame with a **variable delta time** (`stepFlight`, `stepDrift`, Arcade overlaps), capped at 1/30 s. It is frame-rate independent for motion, but not bit-for-bit reproducible: collision checks happen at frame boundaries, and floating-point results depend on the frame times. Phase 6 plans to step the simulation at a fixed rate (e.g. 120 Hz, rendering interpolated) and record inputs per tick, which input replay and seeded content then build on.

## 11. Testing strategy

| Layer        | Tooling                                              | Examples                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared logic | Vitest                                               | Catalogue (incl. NASA gravity, no Milky Way combat), levels and hazard/checkpoint validation (2–3 safe checkpoints per level, coins out of geysers), the difficulty curve, Andromeda drafts (valid, not playable), hazard maths, star rules (incl. crashes), score formula, run/guest validation (crashes, drafts rejected, combat rules via drafts), unlocks, merge, wallet, username rules                                                                                            |
| Server API   | Vitest + `app.inject()` + real PostgreSQL            | Auth (register/login/logout/me, duplicates, bad names, wrong passwords, rate limits, session expiry and sliding, CSRF origin), run validation (every rejection code), server-computed stars, best merging, wallet (no double counting or farming, ledger = balance), merge (idempotency, re-validation, caps, other-account conflict), leaderboards (order, ties, limit, own rank, privacy)                                                                                             |
| Client logic | Vitest (mocked `fetch`)                              | Flight physics, tutorial steps, checkpoint respawns (position, coins kept, clock, invulnerability), coin magnet, results panel (crashes, hints, no unlock messages in review mode; rendered with `react-dom/server`), atlas packing, music patterns and audio settings, colours, save format (migrations, corruption), local and API repositories, the pending run queue, the API client, level pacing (par vs route estimate; tuning within validated limits), the asset credits check |
| End-to-end   | `scripts/smoke.mjs` (playwright-core + local Chrome) | Guest plays the Mercury tutorial step by step → creates an account (progress merges) → plays Venus → leaderboard → log out / in → all 32 Milky Way levels play with no weapon → god mode → crash after a checkpoint, respawn there with coins kept, results show the crash and hint → Andromeda drafts from the dev menu (fire, break, hit, mini-boss gate, not saved) → teaser card → dev tools                                                                                        |

**API test database:** `apps/server/test/globalSetup.ts` connects to PostgreSQL, creates a uniquely named schema (`test_<time>_<random>`), runs `prisma migrate deploy` into it, hands its URL to the tests, and **drops it afterwards**. The Prisma client sets both the adapter schema and the connection `search_path`, so raw leaderboard SQL also stays inside it. The dev data in `public` is never touched. Test files run one at a time and truncate the tables between tests. The tests need the database container (`npm run db:up`) and fail with a clear message if it isn't running.
