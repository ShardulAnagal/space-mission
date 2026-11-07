# Space Mission: Architecture

> **Status:** Living document. Describes _how_ the game is built. Gameplay design lives in [GDD.md](GDD.md); sequencing in [ROADMAP.md](ROADMAP.md).
> Sections marked **(planned)** describe the target design and are not implemented yet.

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
   content types + Milky Way catalogue, API contracts, (later) star/score/validation rules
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
│   │       ├── progress/       ProgressRepository, LocalStorageProgressRepository, saveFormat,
│   │       │                   ProgressProvider/useProgress, devSettings
│   │       ├── hooks/          useHotkeys (Enter / Esc / R on menus)
│   │       ├── game/
│   │       │   ├── createGame.ts  game factory (preview | flight + FlightLaunch), restartFlight
│   │       │   ├── launch.ts   FlightLaunch / RunReport: the React ↔ Phaser contract
│   │       │   ├── tuning.ts   every gameplay tuning value (+ live copy for the dev panel)
│   │       │   ├── logic/      pure, unit-tested logic: flightModel, camera, coinTracker, routeEstimate
│   │       │   ├── levels/     TEST_LEVEL (dev only), level pacing test
│   │       │   ├── scenes/     FlightScene, HudScene, devHud (dev only), StarfieldScene (title)
│   │       │   └── textures.ts placeholder textures generated from Graphics (no image files)
│   │       └── lib/            small pure helpers: format, mapLayout (+ tests)
│   └── server/                 Fastify API
│       ├── prisma/schema.prisma
│       ├── prisma.config.ts    Prisma CLI config (reads DATABASE_URL)
│       └── src/
│           ├── index.ts        process entry: load config, listen, graceful shutdown
│           ├── app.ts          buildApp(): creates and wires Fastify (used by tests)
│           ├── config.ts       env → typed config
│           └── routes/         route plugins (health.ts)
├── packages/
│   └── shared/                 shared types + data
│       └── src/
│           ├── types.ts        Galaxy, StarSystem, Planet, Palette, ...
│           ├── catalogue.ts    the full Milky Way content
│           ├── catalogueQueries.ts helpers (getMvpPlanets, getPlanetById, getPlanetPalette, ...)
│           ├── levels/         LevelDefinition, validateLevel, patrolPosition, builders,
│           │   ├── registry.ts planet id → level
│           │   └── data/       one file per MVP level
│           ├── progression/    stars.ts (STAR_RULES, calculateStars), progress.ts (bests, unlocks)
│           └── api.ts          API contracts (HealthResponse, ...)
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

- `registry.ts` maps planet id → level. A test checks that every MVP planet has a level and every level belongs to an MVP planet. The client-only `TEST_LEVEL` uses the same format.
- Colours: `getPlanetPalette(planet)` = the planet's own palette (Solar System planets) or its system's. `background` → camera background, `primary` → horizon glow and map orb, `secondary` → surface line (darkened for the ground).

### Flight scenes

- **Scenes:** `FlightScene` (world, ship, coins, asteroids, gate, camera) and `HudScene` (coins, timer, planet label, overlays) run in parallel. The HUD is a separate scene so camera shake and scrolling never move it. They share a plain `RunState` object through the game registry: `FlightScene` writes it, `HudScene` polls it each frame. This avoids event-listener cleanup across restarts.
- **Frame loop:** read input → `stepFlight()` (pure) solves the motion exactly over `dt` and returns the end velocity and the exact displacement → the ship's Arcade body is given `displacement / dt` as this frame's velocity → `FlightScene` steps Arcade itself (`customUpdate: true`, `fixedStep: false`) with the same `dt` → velocity components blocked by world bounds are zeroed → camera (`followCameraX`, pure, exponential smoothing with a dead zone and look-ahead) and visuals. As a result, velocity _and_ position are the same at any frame rate (covered by the unit tests: 60 vs 144 fps vs uneven frame times).
- **Arcade Physics usage:** circular bodies, world bounds (the ground is the bottom bound), overlap checks for coins, asteroids and the finish zone, and debug drawing. World gravity is 0; gravity comes from the flight model, i.e. `baseGravity × planet.gravityMultiplier ^ gravityExponent`.
- **Asteroids:** bodies with `moves = false`. Their position comes from the level data each frame (`patrolPosition()`, constant speed along waypoints, ping-pong or loop), so moving hazards are deterministic.
- **Input:** held keys (thrust, steer) are polled each frame. One-shot keys (pause, restart, debug, planet select) use `keydown-*` events, deduplicated per `KeyboardEvent`, because Phaser re-dispatches a frame's whole key queue on every DOM key event.
- **Frame-time cap:** `tuning.maxFrameDeltaSeconds` (1/30 s) prevents tunnelling after a hitch.
- **Countdown and timing (Phase 2):** each run starts in `countdown` (3-2-1, `tuning.countdownStepMs`), with no control and patrols frozen, so every attempt starts from the same layout. Then `playing` begins at "GO" (the timer starts here), and the run ends in `crashed` or `complete`.
- **Dev-only tools** (`import.meta.env.DEV`; not in production bundles): the gravity override (keys 1–8 or click; 0 = the level's own; results then aren't saved), the debug overlay (backtick: hitboxes, camera dead zone, FPS, velocity, tuning values), the live tuning panel (React, lazy-loaded), the dev menu at `/dev` (unlock everything, reset, level jump), and `window.__SPACE_MISSION_DEBUG__` (snapshot, layout and teleport, used by `scripts/smoke.mjs`).

### State and persistence (Phase 2: guest mode)

- **`ProgressRepository`** (`progress/ProgressRepository.ts`): `load()`, `saveResult(run)` and `reset()`, all async. `saveResult` returns the new snapshot plus the `RunOutcome` (stars, new bests, first clear, unlocked levels and systems). In Phase 3 an API implementation computes the outcome on the server behind the same interface.
- **`LocalStorageProgressRepository`**: key `space-mission:save`. The save is `{ version: 1, guestId, createdAt, updatedAt, progress: { levels: { [levelId]: { bestStars, bestTimeMs, bestCoins, completions } } } }`.
  - `saveFormat.parseSave()` never throws. Missing data gives a fresh save with a new guest UUID. Older versions run through `SAVE_MIGRATIONS` step by step (currently none; the hook is tested with injected migrations). Invalid JSON, a missing or newer version, or a failed migration all give a fresh save; the old text is copied to `space-mission:save:backup` and the player sees a one-time notice. Malformed level entries are dropped individually.
  - If localStorage is blocked or full, the game keeps running from memory, and the title and results screens say progress won't persist.
  - Reset keeps the guest id. `newGuestId()` falls back to `getRandomValues` where `crypto.randomUUID` is unavailable (plain-http LAN testing).
- **`ProgressProvider` / `useProgress()`** load once and share the snapshot, `recordRun`, `resetProgress` and `unlockOptions` with every screen.
- Unlock state is **derived** from progress + catalogue (`getLevelStatus`, `getSystemStatus`, `canPlay` in shared), never stored. The dev "unlock everything" switch is a separate dev-only localStorage flag passed as `unlockOptions`; it never touches the save.
- Results are not saved for the dev test level or when the dev gravity override is active.

---

## 4. Server architecture

- `buildApp()` constructs the Fastify instance and registers route plugins under `/api`. `index.ts` only adds config and `listen()`. Tests call `buildApp()` and use `app.inject()` (no network port).
- **(planned)** Plugins: `prisma` (decorates `app.prisma`), `auth` (cookie parsing, `request.user`), `rate-limit`, `helmet`/security headers, CORS (only if the client is served from a different origin).
- **(planned)** Request/response validation with JSON Schema (Fastify native), with types shared from `packages/shared`.
- Configuration comes from environment variables (`apps/server/.env`, see `.env.example`). The skeleton needs no database to start.

---

## 5. Data model (planned)

Defined in [`apps/server/prisma/schema.prisma`](../apps/server/prisma/schema.prisma). No migrations have been run yet.

Content (levels, systems, upgrades) is **not** stored in the database for now. Tables reference content by **string ids** from the shared catalogue (e.g. `"sol-earth"`). This lets content change without migrations. If content moves to the database later, these columns become foreign keys.

| Table                 | Purpose                                                                | Key columns                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `users`               | Accounts                                                               | `id` (uuid), `email` (unique), `display_name` (unique, public), `password_hash` (Argon2id)                                               |
| `sessions`            | Server-side sessions behind the auth cookie (allows logout/revocation) | `user_id`, `token_hash` (unique, SHA-256 of opaque token), `expires_at`, `revoked_at`                                                    |
| `level_progress`      | Best results per user per level                                        | unique (`user_id`, `level_id`); `stars` (0–3), `best_time_ms`, `best_score`, `best_coins`, `attempts`, `completed_at`                    |
| `wallets`             | Coin balance (1:1 with user)                                           | `user_id` (PK), `coins`                                                                                                                  |
| `wallet_transactions` | Append-only ledger of coin changes (audit + anti-cheat)                | `user_id`, `amount` (±), `reason` (`LEVEL_REWARD`, `GUEST_MERGE`, `UPGRADE_PURCHASE`, `ADMIN_ADJUSTMENT`), `reference`                   |
| `user_upgrades`       | Owned ship upgrades (post-MVP shop)                                    | unique (`user_id`, `upgrade_id`), `tier`                                                                                                 |
| `leaderboard_entries` | Validated completed runs                                               | `user_id`, `level_id`, `time_ms`, `score`, `coins`, `stars`, `damage`; indexes on (`level_id`, `time_ms`) and (`level_id`, `score desc`) |

Notes:

- **Unlocked systems** are derived (sum of stars + completion), so there is no table for them.
- **Global total-stars leaderboard** = `SUM(stars) GROUP BY user_id` over `level_progress` (cache/materialise later if needed).
- Per-level leaderboards show each user's **best** entry (`DISTINCT ON (user_id)` or a window function). Storing every validated run keeps history for anti-cheat analysis.
- The wallet balance should always equal the sum of its ledger entries. Balance changes happen in the same DB transaction as the ledger insert.

---

## 6. Authentication (planned)

- **Password hashing:** Argon2id (`@node-rs/argon2` or `argon2`) with sensible memory/time cost. Passwords must be at least 8 characters; check against a common-password list.
- **Sessions:** short-lived **access JWT** (~15 min) + long-lived opaque **refresh token** (~30 days), both in **httpOnly, Secure, SameSite=Lax** cookies. Only the refresh token's SHA-256 hash is stored in `sessions`; it is rotated on use. Logout revokes the session.
- **CSRF:** SameSite=Lax cookies + JSON-only endpoints + an `Origin` header check on state-changing requests.
- **Rate limiting** on auth endpoints (`@fastify/rate-limit`).
- The JWT secret comes from `JWT_SECRET` (never committed).

---

## 7. REST API (planned)

All routes are under `/api`. JSON in and out. 🔒 = requires authentication.

| Method | Path                                                        | Purpose                                                                                                     |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`                                               | Liveness: `{ status, timestamp, uptimeSeconds }` **(implemented)**                                          |
| POST   | `/api/auth/register`                                        | Create account `{ email, displayName, password, guestSave? }` → sets cookies; merges guest save if provided |
| POST   | `/api/auth/login`                                           | `{ email, password, guestSave? }` → sets cookies; merges guest save if provided                             |
| POST   | `/api/auth/logout` 🔒                                       | Revoke session, clear cookies                                                                               |
| POST   | `/api/auth/refresh`                                         | Rotate refresh token, issue new access token                                                                |
| GET    | `/api/me` 🔒                                                | Current user profile                                                                                        |
| GET    | `/api/progress` 🔒                                          | Full cloud save: level progress, wallet, upgrades                                                           |
| POST   | `/api/progress/merge` 🔒                                    | Merge a guest save into the account (idempotent)                                                            |
| POST   | `/api/runs` 🔒                                              | Submit a completed run → validated → updates progress, wallet, leaderboard; returns new bests + rank        |
| GET    | `/api/leaderboards/levels/:levelId?type=time\|score&limit=` | Per-level leaderboard                                                                                       |
| GET    | `/api/leaderboards/global?limit=`                           | Global total-stars leaderboard                                                                              |
| GET    | `/api/leaderboards/levels/:levelId/me` 🔒                   | Current user's rank on a level                                                                              |
| GET    | `/api/catalogue`                                            | (optional) Content catalogue, if content moves server-side                                                  |
| POST   | `/api/shop/purchase` 🔒                                     | (post-MVP) Buy an upgrade tier with coins                                                                   |

Request/response types live in `packages/shared/src/api.ts`.

---

## 8. Guest → account merge flow (planned)

```
Guest plays ──► progress saved to localStorage (versioned GuestSave)
                    │
        user signs up or logs in
                    │
Client sends GuestSave with register/login (or POST /api/progress/merge right after)
                    │
Server, in ONE transaction:
  for each level in GuestSave:
     validate entry against level rules (same checks as /api/runs, §9)
     upsert level_progress keeping the BEST of each field:
        stars = max, best_time_ms = min, best_score = max, best_coins = max
  wallet: credit guest coins (capped at the sum of the level coin totals
          the guest has plausibly earned); ledger reason = GUEST_MERGE
  record merge id (hash of GuestSave) to make retries idempotent
                    │
Server returns merged cloud save ──► client replaces local state,
                                     clears guest save (keeps a backup copy until confirmed)
```

Rules:

- **Best-of merge, never overwrite downwards.** A guest save can only improve an account.
- Guest runs are **not** inserted into leaderboards (they were not validated as they happened); only their progress is kept. Leaderboards fill from future authenticated runs.
- If the guest save fails validation for one level, that level is skipped; the rest still merge.
- Logging into an account on a device with guest progress always offers the merge. If the user declines, the guest save stays local.

---

## 9. Result validation (planned)

The client is untrusted. Every `POST /api/runs` is checked against the level definition in `packages/shared`:

| Check        | Rule                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Level exists | `levelId` is in the catalogue and is not a demo for leaderboard purposes                                       |
| Unlocked     | The user had the level unlocked (derived from their progress)                                                  |
| Coins        | `0 ≤ coins ≤ level.totalCoins`                                                                                 |
| Time         | `timeMs ≥ level.minPlausibleTimeMs` (world length ÷ max ship speed, with a margin) and `≤` a sane maximum      |
| Stars        | Recomputed **server-side** from coins/time/damage using the shared star rules. Client-sent stars are ignored.  |
| Score        | Recomputed server-side with the shared score formula, or checked to be `≤` the level's max possible score      |
| Damage       | `0 ≤ damage ≤ maxHealth` (combat levels)                                                                       |
| Rate         | Per-user submission rate limit, and no more than one run per level per `minPlausibleTimeMs` of wall-clock time |

Hardening options for later:

- **Run tokens:** `POST /api/runs/start` returns a signed `runId` with a server timestamp. The finish submission must reference it, and the elapsed wall-clock time must be at least the claimed `timeMs`.
- **Input replay:** record compact input logs and re-simulate the deterministic physics server-side for top-N leaderboard entries.
- Flag statistically unlikely results for review instead of rejecting them outright.

The validation functions are pure and live in `packages/shared` (e.g. `validateRunResult(level, result)`), so they are unit-tested once and the client can pre-check results before sending them.

---

## 10. Environments and configuration

| Variable            | Where       | Purpose                                                |
| ------------------- | ----------- | ------------------------------------------------------ |
| `HOST`, `PORT`      | server      | Listen address (default `127.0.0.1:3000`)              |
| `DATABASE_URL`      | server      | PostgreSQL connection (Phase 3)                        |
| `JWT_SECRET`        | server      | Access token signing (Phase 3)                         |
| `VITE_API_BASE_URL` | client      | API base path (default `/api`; proxied by Vite in dev) |
| `POSTGRES_*`        | root `.env` | docker-compose overrides                               |

`.env` files are gitignored; only `.env.example` templates are committed.

**Local database:** `docker compose up -d` starts PostgreSQL 17 on host port **5433** (avoids clashing with a locally installed PostgreSQL on 5432).

**Deployment (Phase 7, to be decided):** the client builds to static files (any static host/CDN, or served by Fastify via `@fastify/static` for a single origin). The server runs as a Node process/container with managed PostgreSQL. Run `prisma migrate deploy` on release.

---

## 11. Testing strategy

| Layer        | Tooling                 | Examples                                                              |
| ------------ | ----------------------- | --------------------------------------------------------------------- |
| Shared logic | Vitest                  | Catalogue integrity, star rules, score formula, validation            |
| Server       | Vitest + `app.inject()` | Health; later auth, runs, merge, leaderboards against a test database |
| Client logic | Vitest                  | Pure helpers, physics integration, progress store                     |
| End-to-end   | (Phase 7) Playwright    | Guest plays a level → sign up → progress merged → leaderboard         |
