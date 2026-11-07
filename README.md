# Space Mission

A full-stack 2D space game. Fly a spaceship across the Milky Way, one planet at a time, using each planet's real gravity. Earn 1–3 stars per level, unlock the next planet, and gather enough stars to jump to the next star system. Our Solar System teaches you to fly; real exoplanet systems beyond it bring combat.

> **Status:** Phase 1: core flight prototype (one test level with placeholder shapes).

## Documentation

- [Game Design Document](docs/GDD.md): what the game is
- [Architecture](docs/ARCHITECTURE.md): how it's built (monorepo, data model, API, auth, validation)
- [Roadmap](docs/ROADMAP.md): MVP scope and phases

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

Press **Play** on the title screen, pick a star system on the galaxy map, then a planet on the system map, read its fact card and press **Launch** (or Enter). After the 3-2-1-GO countdown, fly to the finish gate, collecting coins and avoiding asteroids.

| Key                  | Action                                     |
| -------------------- | ------------------------------------------ |
| ↑ / W / Space (hold) | Thrust upwards                             |
| ← → / A D            | Steer (acceleration, drag, capped speed)   |
| P / Esc              | Pause / resume                             |
| R                    | Restart (also Retry on the results screen) |
| Enter / Esc on menus | Confirm / go back                          |

- **Stars:** ★ finish, ★★ at least 70% of the coins, ★★★ every coin at or under the par time. The Mercury and Venus training levels give no stars but unlock Earth.
- **Unlocking:** finishing a level opens the next one. A new star system needs a total number of stars (shown on the galaxy map) and every level of the previous system completed.
- **Saving:** progress is saved automatically in your browser (guest mode). Settings → Reset progress wipes it.

### Dev tools (development builds only)

- **Title → Dev tools** (`/dev`): unlock everything (a switch that doesn't touch your save), reset progress, and a level jump list for all 12 levels plus the Phase 1 flight test level.
- Inside a level: **1–8** replays the level with a Solar System planet's gravity (results aren't saved); **0** restores the level's own gravity. **\`** (backtick) toggles the debug overlay, and **◂ Tuning (dev)** (top right) changes the flight feel live. All tuning values live in [`apps/client/src/game/tuning.ts`](apps/client/src/game/tuning.ts).
- Levels live in [`packages/shared/src/levels/data/`](packages/shared/src/levels/data/), one file each, and are validated by the tests.

## Scripts (from the repo root)

| Script                      | What it does                                                                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Start the server (tsx watch) and the client (Vite) together                                                                                                                 |
| `npm run build`             | Build shared → server → client                                                                                                                                              |
| `npm run typecheck`         | Type-check every workspace                                                                                                                                                  |
| `npm run lint`              | ESLint over the whole repo                                                                                                                                                  |
| `npm run test`              | Run Vitest in every workspace                                                                                                                                               |
| `npm run format`            | Format with Prettier (`format:check` to verify only)                                                                                                                        |
| `npm run check`             | typecheck + lint + format check + tests                                                                                                                                     |
| `npm run smoke`             | Browser smoke test against a running `npm run dev` (uses your installed Google Chrome; `-- --play` clicks through title → Mercury demo → results → map, then the dev tools) |
| `npm run db:up` / `db:down` | Start / stop the local PostgreSQL container                                                                                                                                 |

Server-only database scripts (run with `-w @space-mission/server`): `db:validate`, `db:generate`, `db:migrate`, `db:studio`.

## Local database (from Phase 3)

```bash
cp .env.example .env                              # optional: override the docker-compose defaults
cp apps/server/.env.example apps/server/.env
npm run db:up                                     # PostgreSQL 17 on localhost:5433
npm run db:migrate -w @space-mission/server       # create the tables
```

Host port **5433** is used so it doesn't clash with a locally installed PostgreSQL on 5432.

## Project layout

```
apps/client      React + Phaser web client
apps/server      Fastify API + Prisma schema
packages/shared  Types, Milky Way catalogue, levels, star/unlock rules, API contracts
docs/            Design documents
```

## Assets

This project uses no copyrighted assets. Future art and audio will be original, CC0/free-licensed, or public-domain (e.g. NASA imagery), with sources and licences credited.
