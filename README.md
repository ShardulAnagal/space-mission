# Space Mission

<!-- Working title. The in-game name comes from GAME_BRAND in packages/shared/src/brand.ts; this heading has to be renamed by hand (see docs/ARCHITECTURE.md, "Renaming the game"). -->

A 2D physics space game for the browser: fly across the Milky Way, one planet at a time. ("Space Mission" is a working title.)

You pilot a small ship from planet to planet using each world's real gravity, dodging planet-specific hazards, collecting coins and earning 1–3 stars per level to unlock the next star system. It is a full-stack TypeScript project: a React + Phaser web client, a Fastify + PostgreSQL API and a shared rules package that both sides run. The game has 32 levels across 5 real star systems (our Solar System, HR 8799, 55 Cancri, TRAPPIST-1 and Kepler-90), an endless mode called Deep Space Run, accounts with cloud save, leaderboards, and runs that the server re-checks before accepting them. It is fully playable offline as a guest.

## Screenshots

|                                                                                                   |                                                                                                             |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Mercury training: step-by-step prompts under a huge Sun](docs/screenshots/mercury-tutorial.jpg) | ![Earth orbit: satellites, debris, Earth and the Moon](docs/screenshots/earth-orbit.jpg)                    |
| ![Mars: a dust storm closing in](docs/screenshots/mars-dust.jpg)                                  | ![Jupiter: wind zones shown by streaks and chevrons; the Great Red Spot](docs/screenshots/jupiter-wind.jpg) |
| ![Saturn: icy ring debris with the rings across the sky](docs/screenshots/saturn-rings.jpg)       | ![The Solar System map: the Sun, orbits and painted planets](docs/screenshots/system-map.jpg)               |
| ![Deep Space Run: the endless mode passing into a new zone](docs/screenshots/deep-space-run.jpg)  | ![TRAPPIST-1: flying over a dark night side by the ship's light](docs/screenshots/trappist-darkness.jpg)    |
| ![Results: stars, time, coins and what the next star needs](docs/screenshots/results.jpg)         |                                                                                                             |

All art and sound is generated in code. See [CREDITS.md](CREDITS.md).

## Tech stack

| Part                               | Stack                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Client (`apps/client`)             | TypeScript, React, Phaser 4, Vite                                                                      |
| Server (`apps/server`)             | Node.js, TypeScript, Fastify, Prisma                                                                   |
| Database                           | PostgreSQL 17 (Docker for local development)                                                           |
| Shared package (`packages/shared`) | TypeScript: game rules, level data, validation, endless-mode generator, API contracts                  |
| Testing                            | Vitest (unit and API tests against a real PostgreSQL), Playwright-driven Chrome smoke and stress tests |
| Tooling                            | npm workspaces, strict TypeScript, ESLint, Prettier, build checks for size and dev tools               |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React screens] <--> Game[Phaser scenes]
  end
  Shared[packages/shared<br/>rules, levels, validation]
  API[Fastify API]
  DB[(PostgreSQL)]
  Browser -- "JSON over HTTP<br/>session cookie" --> API
  API -- Prisma --> DB
  Shared -.-> Browser
  Shared -.-> API
```

The client is a React app for menus, maps and results, with Phaser running the flight scenes; the two talk through a small bridge (a launch config in, a run report out). Everything that defines the game, such as the levels, star rules, unlock rules, run validation and the endless-mode course generator, lives in one shared TypeScript package that both the client and the server import, so the two can never disagree about the rules. The Fastify API handles accounts (httpOnly session cookies, CSRF origin check, rate limits), cloud save, leaderboards and run submission, storing everything in PostgreSQL through Prisma. Progress goes through a repository interface with a local-storage and an API implementation, which is what makes guest play, offline play and the later move to an account work the same way. More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Engineering highlights

- **One set of rules for client and server:** [`packages/shared`](packages/shared/src/) holds the level data, [star](packages/shared/src/progression/stars.ts) and [unlock](packages/shared/src/progression/locks.ts) rules and [run validation](packages/shared/src/progression/validation.ts); the server imports the same code it would otherwise have to trust the client about.
- **Server-side run validation:** every submitted level run is checked against the level itself (a minimum plausible time, coin ids that exist and are not repeated, crash and hit counts, whether the level is unlocked) and rejected with a specific code before anything is stored ([`routes/progress.ts`](apps/server/src/routes/progress.ts), [`services/progress.ts`](apps/server/src/services/progress.ts)).
- **Seeded-course anti-cheat for the endless mode:** Deep Space Run courses come from a [pure seeded generator](packages/shared/src/endless/generator.ts) with a [safe-path fairness check](packages/shared/src/endless/fairness.ts); the server regenerates the course from the seed and rejects impossible distances, coins or scores ([`endless/validation.ts`](packages/shared/src/endless/validation.ts), [`services/endless.ts`](apps/server/src/services/endless.ts)). Rules and numbers: [docs/DEEP-SPACE-RUN.md](docs/DEEP-SPACE-RUN.md).
- **Offline-first play:** runs finished while the server is unreachable go into a [pending-run queue](apps/client/src/progress/PendingRunQueue.ts) and are sent later; a guest's progress is merged into a new or existing account once, idempotently ([`ProgressProvider.tsx`](apps/client/src/progress/ProgressProvider.tsx)); static builds make no network requests at all.
- **Data-driven levels:** each level is one typed data file in [`levels/data/`](packages/shared/src/levels/data/), checked by [`validateLevel`](packages/shared/src/levels/validateLevel.ts) (gaps, coin placement, hazard limits) and measured by a [difficulty report](packages/shared/src/levels/difficulty.ts) whose curve is unit-tested.
- **Testing:** 713 unit and API tests (shared 291, server 161 against a real PostgreSQL, client 261); browser smoke tests that play every level, the endless mode and the offline builds and fail on any console error ([`scripts/`](scripts/)); stress tests for memory leaks and WebGL context build-up ([`stress.mjs`](scripts/stress.mjs)); and a build check that fails if any dev tool reaches a player build ([`check-no-dev.mjs`](scripts/check-no-dev.mjs)). Latest results: [docs/BUGS.md](docs/BUGS.md#automated-checks).
- **Accessibility and performance:** a Reduced motion setting (no screen shake, fewer particles), auto-pause when the tab is hidden or the window loses focus, full keyboard control of menus, separate music and effects volumes, and a 1.85 MB production build (0.50 MB gzipped) against an 8 MB budget checked on every build.

## Running it locally

Prerequisites: Node.js 26 (`.nvmrc`), npm 11+, Docker Desktop.

```bash
npm install
cp apps/server/.env.example apps/server/.env
npm run db:up
npm run db:migrate -w @space-mission/server
npm run dev
```

Then open <http://localhost:5173>. Guest play works without the database. Scripts, environment variables, tests, dev tools and the controls: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Project status and roadmap

The whole Milky Way (32 levels) and Deep Space Run are built and tested. Next: a playtest with 5–10 people, then polish (touch controls, more accessibility options), deployment and a public launch. The next galaxy, Andromeda, adds combat in fictional star systems. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Documentation

- [Development guide](docs/DEVELOPMENT.md): running, testing, scripts, dev tools, controls
- [Game Design Document](docs/GDD.md): what the game is
- [Architecture](docs/ARCHITECTURE.md): how it's built (monorepo, data model, API, auth, validation)
- [Roadmap](docs/ROADMAP.md): MVP scope and phases
- [Deep Space Run](docs/DEEP-SPACE-RUN.md): the endless mode's rules, numbers, fairness and anti-cheat
- [Bugs and checks](docs/BUGS.md): bug sweep results and the latest automated check run
- [Playtest guide](docs/PLAYTEST.md): building the itch.io playtest zip and collecting feedback
- [Facts](docs/FACTS.md): sources for the planet and exoplanet facts

## How it was built

I designed and directed this project and developed it with AI coding assistance (Claude Code); the design record is in [docs/GDD.md](docs/GDD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Licence

All rights reserved, see [LICENSE](LICENSE). Third-party libraries and assets keep their own licences ([CREDITS.md](CREDITS.md)).

## Author

Shardul Anagal, GitHub [@ShardulAnagal](https://github.com/ShardulAnagal)
