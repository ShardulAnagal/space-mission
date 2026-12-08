# Space Mission

<!-- Working title. The in-game name comes from GAME_BRAND in packages/shared/src/brand.ts; this heading has to be renamed by hand (see docs/ARCHITECTURE.md, "Renaming the game"). -->

A full-stack 2D space game. Fly a spaceship across the Milky Way, one planet at a time, using each planet's real gravity. Earn 1–3 stars per level, unlock the next planet, and gather enough stars to jump to the next star system.

**The plan:** the **Milky Way** (this game) has no combat: flying, coins, dodging and planet hazards, with checkpoints and a gentle difficulty curve, from our Solar System out to four real exoplanet systems. Combat (weapons, enemies, bosses) is saved for the next galaxy, **Andromeda**, whose star systems will be fictional. The Phase 5 combat levels are kept as dev-only "Andromeda drafts".

> **Status:** the whole Milky Way is built (32 non-combat stages). Next: Phase 6 polish, Phase 7 launch, then Andromeda. See the [roadmap](docs/ROADMAP.md).

## Screenshots

|                                                                                                   |                                                                                                             |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Mercury training: step-by-step prompts under a huge Sun](docs/screenshots/mercury-tutorial.jpg) | ![Earth orbit: satellites, debris, Earth and the Moon](docs/screenshots/earth-orbit.jpg)                    |
| ![Mars: a dust storm closing in](docs/screenshots/mars-dust.jpg)                                  | ![Jupiter: wind zones shown by streaks and chevrons; the Great Red Spot](docs/screenshots/jupiter-wind.jpg) |
| ![Saturn: icy ring debris with the rings across the sky](docs/screenshots/saturn-rings.jpg)       | ![The Solar System map: the Sun, orbits and painted planets](docs/screenshots/system-map.jpg)               |

All art and sound is generated in code. See [CREDITS.md](CREDITS.md).

## Documentation

- [Game Design Document](docs/GDD.md): what the game is
- [Architecture](docs/ARCHITECTURE.md): how it's built (monorepo, data model, API, auth, validation)
- [Roadmap](docs/ROADMAP.md): MVP scope and phases
- [Deep Space Run](docs/DEEP-SPACE-RUN.md): the endless mode's rules, numbers, fairness and anti-cheat
- [Playtest guide](docs/PLAYTEST.md): building the itch.io playtest zip and collecting feedback

## Tech stack

| Part              | Stack                                                       |
| ----------------- | ----------------------------------------------------------- |
| `apps/client`     | Vite, React, TypeScript, Phaser 4                           |
| `apps/server`     | Node.js, Fastify, TypeScript, Prisma, PostgreSQL            |
| `packages/shared` | Shared TypeScript types and content data                    |
| Tooling           | npm workspaces, ESLint, Prettier, Vitest, strict TypeScript |

## Requirements

- Node.js 26 LTS (see `.nvmrc`; `nvm use`)
- npm 11+
- Optional for now: Docker (for the local PostgreSQL database, needed from Phase 3)

## Getting started

```bash
npm install
npm run dev
```

- Client: <http://localhost:5173>
- API: <http://localhost:3000/api/health> (also reachable through the Vite proxy at <http://localhost:5173/api/health>)

The skeleton runs without a database.

## How to play

Press **Play** on the title screen, pick a star system on the galaxy map, then a planet on the system map, read its fact card and press **Launch** (or Enter). After the 3-2-1-GO countdown, fly to the finish gate, collecting coins and avoiding obstacles and hazards. Crashing isn't game over: you respawn at the last checkpoint beacon you passed.

| Key                  | Action                                          |
| -------------------- | ----------------------------------------------- |
| ↑ / W / Space (hold) | Thrust upwards                                  |
| ← → / A D            | Steer (acceleration, drag, capped speed)        |
| P / Esc              | Pause / resume (also the Resume button)         |
| R                    | Restart the whole level (also Retry on results) |
| M                    | Mute / unmute (also the 🔊 button during play)  |
| X / J (hold)         | Fire (Andromeda drafts only, dev builds)        |
| Enter / Esc on menus | Confirm / go back                               |

- **Deep Space Run** (title screen, opens after Earth): an endless flight outward from Mercury to Kepler-90 and on into a faster second lap.
  - The screen scrolls by itself and gets faster; the flight and the gravity (Earth's) are the same as in the levels.
  - One hit ends the run; a rare shield absorbs one.
  - Score = metres + coins × 10 × a multiplier that grows each zone.
  - Your best (score, distance, furthest zone) is kept, and a "Your best" line marks it during the run.
  - Run coins go into the wallet, up to 200 a day.
  - See [docs/DEEP-SPACE-RUN.md](docs/DEEP-SPACE-RUN.md).
- **Auto-pause:** the game pauses by itself (countdown included) when the tab is hidden or the window loses focus, and waits for P / Esc or Resume.
- **Checkpoints:** every level has 2–3 checkpoint beacons. If you crash, the ship respawns at the last one you passed (or the start) about a second later, blinking and safe for 2 seconds. Coins you already collected stay collected, and the timer keeps running. The HUD counts your crashes.
- **Stars:** ★ finish, ★★ at least 70% of the coins, ★★★ every coin, at or under the par time, **without crashing**. The results screen says what's missing for the next star. The Mercury and Venus training levels give no stars but unlock Earth.
- **Coin magnet:** coins very close to the ship drift into it, so near-misses still count.
- **Unlocking:** finishing a level opens the next one. A new star system needs every level of the previous system completed and a total number of stars, computed as 1.25 × the number of playable star levels before that system (rounded down): with the whole Milky Way built that is **7** for HR 8799, **12** for 55 Cancri, **18** for TRAPPIST-1 and **27** for Kepler-90 (set for casual players; to be revisited with playtest data). The galaxy map shows the current numbers.
- **Milky Way complete:** finishing Kepler-90 h for the first time shows a short celebration (total stars, the journey from Earth to Kepler-90 and the Andromeda teaser). It shows once per save, for guests and accounts, online or offline.
- **No server needed:** the game is fully playable offline as a guest. Accounts and leaderboards need the server; without it they show "Online features are unavailable right now".
- **Saving:** as a guest, progress is saved in your browser (Settings → Reset progress wipes it). **Create account** on the title screen to save it to the cloud and appear on leaderboards: your guest progress is added to the account. Accounts need only a username and password; there is no password reset yet. Settings → Delete account removes the account and all its data (password required).
- **Planets:** each planet has its own hazard. Earth has satellites and debris, Mars has dust storms, Jupiter and Neptune have wind zones (shown by faint streaks, with a warning before each), Saturn has icy ring bands, and Uranus has diagonal hazards. The four HR 8799 giants have drifting debris belts, 55 Cancri e has lava geysers (the vent bubbles and glows before each eruption), 55 Cancri b, c, f and d have gravity wells (a ring with a swirl that pulls the ship towards its centre: steer away from it), TRAPPIST-1 b, c and d have star flares (hide in the shadow of a metal shelter when the countdown ends), and TRAPPIST-1 e–h fly over dark night sides (your ship's light shows what is near, and outlines show what is coming). Kepler-90, "the mirror of our Solar System", remixes everything from the whole galaxy, and Kepler-90 h is the Milky Way finale. Mercury and Venus are training levels: prompts appear one step at a time.
- **Settings** has **Reduced motion** (no screen shake, fewer particles) and Auto-fire (used by the combat drafts).
- **Sound:** music and effects are generated live and start after your first click or key press. Volumes and mute are in Settings.
- **Coins:** you bank coins when you beat your best coin count on a level (only the extra coins), so replays can't farm them. The shop comes later.
- **Score:** coins × 100 + 50 per second under par. Leaderboards rank fastest time and best score per level, and total stars overall.

### Dev tools (development builds only)

- **Title → Dev tools** (`/dev`): unlock everything (a switch that doesn't touch your save), reset progress, a level jump list for all 32 levels plus the Phase 1 flight test level, and **Andromeda drafts (combat, dev only, not saved)**: the four Phase 5 combat levels (weapons, enemies, hull, power-ups, the mini-boss), kept for the future Andromeda galaxy. Draft runs are never saved or sent to the server.
- Inside a level: **1–8** replays the level with a Solar System planet's gravity (results aren't saved); **0** restores the level's own gravity. **\`** (backtick) toggles the debug overlay (hitboxes, stats, plus the gravity list and key help, which are hidden otherwise), and **◂ Tuning (dev)** (top right) changes the flight feel live. All tuning values live in [`apps/client/src/game/tuning.ts`](apps/client/src/game/tuning.ts).
- Levels live in [`packages/shared/src/levels/data/`](packages/shared/src/levels/data/), one file each (including their hazards and checkpoints), and are validated by the tests.
- Add `&clean` to a level URL to hide the dev HUD (for screenshots).
- **G** god mode in **every** level (development builds only): the ship can't crash, and in combat levels it takes no damage. It stays on across restarts of the level until you press G again, and the HUD shows "(god mode)". Runs with god mode on at any point are **not saved**, and the results screen says so.
- Andromeda drafts only: **H** refill hull and shield, **K** skip to the boss, and the debug panel's `+scout` / `+shooter` / `+kamikaze` / `+swarm` buttons spawn enemies. These keys do nothing in Milky Way levels.
- **Deep Space Run:** `/endless?zone=5&speed=4&god=1&seed=123` (all optional) starts in a later zone, runs several simulation steps per frame, turns on god mode and fixes the course. G toggles god mode, and the HUD shows the seed, zone and speed. Runs that used any of these are never saved.
- `npm run report:difficulty` prints each level's difficulty numbers (obstacles, moving obstacles, narrowest gap, hazards, checkpoints, par, a composite score); a unit test checks the difficulty curve.

### Review mode (all levels unlocked)

During development every built level can be opened without earning stars. One setting controls it, read by both the server and the client:

| File               | Variable                         | Locked (normal play) | Review mode |
| ------------------ | -------------------------------- | -------------------- | ----------- |
| `apps/server/.env` | `PROGRESSION_LOCKS_ENABLED`      | `true`               | `false`     |
| `apps/client/.env` | `VITE_PROGRESSION_LOCKS_ENABLED` | `true`               | `false`     |

- With locks off, all 32 Milky Way levels and every star system are open for guests and accounts, the galaxy map shows **"Review mode: all levels unlocked"**, planets without a level stay "Coming soon", and the results screen shows no "unlocked" messages. Stars, bests, coins and leaderboards still work, and the server still runs every validation rule except "is this level unlocked".
- **To turn locks back on:** set both variables to `true` and restart `npm run dev`. If the two disagree, the server's value wins, and a warning appears on the galaxy map in development.
- A missing value means `true`. The `.env.example` templates say `true`, and production builds (`npm run build`) ignore `apps/client/.env` for this setting and default to `true`.
- ⚠️ **`PROGRESSION_LOCKS_ENABLED` must be `true` (or unset) before any deployment.** A server running with `false` logs a warning at startup (an error with `NODE_ENV=production`).

## Scripts (from the repo root)

| Script                      | What it does                                                                                                                                                                                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Start the server (tsx watch) and the client (Vite) together                                                                                                                                                                                                                                                                           |
| `npm run build`             | Build shared → server → client                                                                                                                                                                                                                                                                                                        |
| `npm run typecheck`         | Type-check every workspace                                                                                                                                                                                                                                                                                                            |
| `npm run lint`              | ESLint over the whole repo                                                                                                                                                                                                                                                                                                            |
| `npm run test`              | Run Vitest in every workspace                                                                                                                                                                                                                                                                                                         |
| `npm run format`            | Format with Prettier (`format:check` to verify only)                                                                                                                                                                                                                                                                                  |
| `npm run check:credits`     | Fail if a file in `apps/client/public/assets/` has no CREDITS.md entry                                                                                                                                                                                                                                                                |
| `npm run check:size`        | Fail if the initial download of the production build is over 8 MB (run after `npm run build`; part of `npm run check`)                                                                                                                                                                                                                |
| `npm run check:no-dev`      | Fail if a build contains any dev tool: dev text, the Dev tools button, live dev method bodies or any level key other than R, P and Esc (run after `npm run build`; part of `npm run check` and `build:playtest`)                                                                                                                      |
| `npm run build:playtest`    | Build the offline playtest zip for a private itch.io page (`build/playtest/`); see [docs/PLAYTEST.md](docs/PLAYTEST.md)                                                                                                                                                                                                               |
| `npm run smoke:offline`     | Play the production build with the API down and the playtest zip in an iframe, with no server (needs `npm run build` and `npm run build:playtest` first); includes a real Deep Space Run until the first crash                                                                                                                        |
| `npm run report:endless`    | Print the Deep Space Run zone table (speed, gap, obstacle density and types, zone length, time to reach each zone)                                                                                                                                                                                                                    |
| `npm run report:difficulty` | Print the difficulty report table for every Milky Way level                                                                                                                                                                                                                                                                           |
| `npm run check`             | typecheck + lint + format check + credits check + tests + build + size check + no-dev check                                                                                                                                                                                                                                           |
| `npm run smoke`             | Browser smoke test against a running `npm run dev` (uses your installed Google Chrome; `-- --play` plays as a guest, creates an account, checks the leaderboard, logs out and in, plays every level, checks checkpoint respawns and the Andromeda drafts, then the dev tools; needs the database)                                     |
| `npm run smoke:endless`     | Against a running `npm run dev`: Deep Space Run as a fresh guest (how-to card, 4+ zone changes with god mode and time scale: banners, backdrops, score; a crash into a rock, results, Run again, Esc to the title), failing on any console error or warning or failed request                                                         |
| `npm run smoke:levels`      | Against a running `npm run dev`: opens all 32 Milky Way stages and the 4 Andromeda drafts, flies each for 4 s, and fails on any console error or warning, failed request or HTTP error; in the drafts it checks shots fly the way the ship faces (no account or database needed)                                                      |
| `npm run stress`            | Against a running `npm run dev`: 50 R restarts, 20 quit / re-enter, 10 minutes of flying; fails if WebGL contexts pile up, the heap or object counts grow, the frame time degrades or anything is logged (`-- --minutes 1` for a quick run). `-- --endless`: a 15-minute Deep Space Run with god mode instead, then back to the title |
| `npm run db:up` / `db:down` | Start / stop the local PostgreSQL container                                                                                                                                                                                                                                                                                           |

Server-only database scripts (run with `-w @space-mission/server`): `db:validate`, `db:generate`, `db:migrate`, `db:studio`.

## Database and accounts (Phase 3)

Accounts, cloud save and leaderboards need PostgreSQL. Guest play works without it.

**From scratch** (needs Docker Desktop running):

```bash
npm install
cp apps/server/.env.example apps/server/.env      # defaults match docker-compose.yml
npm run db:up                                     # PostgreSQL 17 on localhost:5433
npm run db:migrate -w @space-mission/server       # apply migrations (dev)
npm run dev                                       # API on :3000, client on :5173
```

Optionally `cp .env.example .env` to change the container's user, password, database or port. Host port **5433** avoids clashing with a locally installed PostgreSQL on 5432. `npm run db:down` stops the container; the data stays in the `pgdata` volume.

### Environment variables (`apps/server/.env`)

| Variable                                    | Default                          | Purpose                                                                                         |
| ------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                              | local container, schema `public` | PostgreSQL connection                                                                           |
| `CLIENT_ORIGIN`                             | `http://localhost:5173`          | Browser origin(s) allowed to call the API (CORS and CSRF check)                                 |
| `SESSION_TTL_DAYS`                          | `30`                             | Sliding session lifetime                                                                        |
| `NODE_ENV`                                  | `development`                    | `production` turns on Secure cookies                                                            |
| `COOKIE_SECURE`, `TRUST_PROXY`              | `false`                          | Secure cookies outside production; trust a reverse proxy                                        |
| `AUTH_RATE_LIMIT_MAX`, `RUN_RATE_LIMIT_MAX` | `10`, `30`                       | Per-minute limits                                                                               |
| `HOST`, `PORT`                              | `127.0.0.1`, `3000`              | API listen address                                                                              |
| `TEST_DATABASE_URL`                         | `DATABASE_URL`                   | Optional database for API tests                                                                 |
| `PROGRESSION_LOCKS_ENABLED`                 | `true`                           | `false` = review mode, every MVP level unlocked (see Review mode). Must be `true` in production |

Real `.env` files are gitignored; only the `.env.example` templates are committed.

### Running the API tests

```bash
npm run db:up
npm test -w @space-mission/server
```

Each run creates its own schema (`test_<time>_<random>`), migrates it, and drops it at the end, so your dev data is never touched. If the database isn't running, the tests stop with a message saying so. `npm run check` runs every workspace's tests, including these.

## Project layout

```
apps/client      React + Phaser web client
apps/server      Fastify API + Prisma schema
packages/shared  Types, Milky Way catalogue, levels, star/unlock rules, API contracts
docs/            Design documents
```

## Assets

This project uses no copyrighted assets. Future art and audio will be original, CC0/free-licensed, or public-domain (e.g. NASA imagery), with sources and licences credited.

## Licence

All rights reserved, see [LICENSE](LICENSE). Third-party libraries and assets keep their own licences ([CREDITS.md](CREDITS.md)).
