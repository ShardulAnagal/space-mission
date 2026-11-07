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

## Playing the flight prototype

Click **▶ Play test level** on the title screen.

| Key                  | Action                                   |
| -------------------- | ---------------------------------------- |
| ↑ / W / Space (hold) | Thrust upwards                           |
| ← → / A D            | Steer (acceleration, drag, capped speed) |
| P / Esc              | Pause / resume                           |
| R                    | Restart                                  |

Development builds also have: **1–8** to switch planet gravity (Mercury … Neptune), **\`** (backtick) for the debug overlay, and a **Tuning (dev)** panel (top right) for live tuning. All tuning values live in [`apps/client/src/game/tuning.ts`](apps/client/src/game/tuning.ts).

## Scripts (from the repo root)

| Script                      | What it does                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Start the server (tsx watch) and the client (Vite) together                                                                   |
| `npm run build`             | Build shared → server → client                                                                                                |
| `npm run typecheck`         | Type-check every workspace                                                                                                    |
| `npm run lint`              | ESLint over the whole repo                                                                                                    |
| `npm run test`              | Run Vitest in every workspace                                                                                                 |
| `npm run format`            | Format with Prettier (`format:check` to verify only)                                                                          |
| `npm run check`             | typecheck + lint + format check + tests                                                                                       |
| `npm run smoke`             | Browser smoke test against a running `npm run dev` (uses your installed Google Chrome; `-- --play` also flies the test level) |
| `npm run db:up` / `db:down` | Start / stop the local PostgreSQL container                                                                                   |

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
packages/shared  Types, Milky Way catalogue, API contracts
docs/            Design documents
```

## Assets

This project uses no copyrighted assets. Future art and audio will be original, CC0/free-licensed, or public-domain (e.g. NASA imagery), with sources and licences credited.
