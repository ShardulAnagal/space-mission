# Space Mission: Roadmap

> **Status:** Living document. Update the checkboxes as work lands.
> What the game is: [GDD.md](GDD.md). How it's built: [ARCHITECTURE.md](ARCHITECTURE.md).

---

## MVP scope

### In the MVP

**Content: 12 stages** (flagged `inMvp: true` in [`catalogue.ts`](../packages/shared/src/catalogue.ts)):

| System           | MVP stages                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| Our Solar System | Mercury demo, Venus demo, Earth, Mars, Jupiter, Saturn, Uranus, Neptune (all built, with signature hazards) |
| HR 8799          | HR 8799 e (asteroid shooting tutorial, alien scouts)                                                        |
| 55 Cancri        | 55 Cancri e (Janssen) (lava eruptions, shooter aliens)                                                      |
| TRAPPIST-1       | TRAPPIST-1 b (star flares, swarms)                                                                          |
| Kepler-90        | Kepler-90 b (mixed enemies incl. kamikaze)                                                                  |

That way the **whole galaxy map works end to end**: every system can be unlocked and entered, and **basic combat** is playable.

**Features:**

- Thrust-based flight, side-scrolling camera, coins, asteroids, hazards, finish gate.
- Basic combat: shooting, destructible asteroids, health/shields, scouts/shooters/swarms/kamikaze (simplified), 1–2 power-ups.
- 1–3 star rating, level/system unlocking, results screen.
- Galaxy map, system map, level intro + fact card, countdown, pause, settings.
- **Guest play** with local save.
- **Accounts** (secure hashing, httpOnly cookie sessions), **cloud save**, **guest → account merge**.
- **Leaderboards:** per level (time, score) and global (total stars).
- **Server-side result validation.**

### Not in the MVP (post-MVP)

- Remaining exoplanet levels (HR 8799 d/c/b, 55 Cancri b/c/f/d, TRAPPIST-1 c–h, Kepler-90 c–h), including the system **bosses** and the Milky Way final boss.
- **Hangar / Shop** and ship upgrades (the data model is ready for them).
- Bonus **Pluto** level.
- **Andromeda** and other galaxies.
- Gamepad support, achievements, daily challenges, ghost replays.

---

## Phases

Each phase ends with: typecheck, lint, tests green; docs updated; a local git commit.

### Phase 0: Design docs + skeleton ✅

- [x] GDD, ARCHITECTURE, ROADMAP
- [x] npm workspaces monorepo: `apps/client`, `apps/server`, `packages/shared`
- [x] Shared content types + full Milky Way catalogue with MVP flags + tests
- [x] Client: React placeholder title screen listing the catalogue; Phaser placeholder scene (1600×900, FIT + autoCenter)
- [x] Server: Fastify `GET /api/health` + test; Prisma schema with planned tables (no migrations)
- [x] ESLint, Prettier, Vitest, EditorConfig, `.nvmrc`, `.env.example`, docker-compose for PostgreSQL

### Phase 1: Core flight prototype (placeholder shapes) ✅

- [x] Upgrade to Phaser 4
- [x] Data-driven test level (4.5 screens wide) with smooth dead-zone camera follow clamped to bounds, 3-layer parallax starfield
- [x] Frame-rate independent thrust/gravity/drag flight model; gravity multiplier from the catalogue; one tuning config
- [x] Coins (15, pop effect + counter), asteroids (8: static, patrolling, spinning; fair circular hitboxes), crash with explosion and shake
- [x] Finish gate, timer, results overlay, pause, restart
- [x] Pure logic modules with unit tests (flight model, camera, patrol, coin tracker, level validation)
- [x] Dev tools: planet gravity selector, debug overlay, live tuning panel, browser smoke test
- [ ] Hands-on tuning pass by the designer (Earth gentle, Jupiter heavy, Mars light). Defaults are a first pass

### Phase 2: Game structure ✅

- [x] Level data format in `shared` (`LevelDefinition`: width, start, finish gate, coins, asteroids (static / patrol / spin), `parTimeSeconds`, `minPlausibleTimeSeconds`, tutorial prompts) + runtime validator + registry
- [x] 12 placeholder MVP levels (one file each in `packages/shared/src/levels/data/`)
- [x] Level loader (data → Phaser scene), system palettes for ground, horizon glow and background
- [x] Shared star rules (+ tests). Score formula moved to Phase 3 with leaderboards
- [x] Unlock logic (training chain, levels, system star thresholds + previous system complete, coming soon) in `shared` (+ tests)
- [x] Galaxy map + system map (React), level intro + fact card, countdown, pause, results, unlock message, settings (reset progress)
- [x] React ↔ Phaser bridge (`FlightLaunch` in the registry → `onRunFinished(RunReport)`; React restarts the scene for Retry)
- [x] Routing with React Router (URLs per screen, browser back works)
- [x] Local guest save: `ProgressRepository` interface + `LocalStorageProgressRepository` (versioned, migration hook, corruption-safe, guest UUID)
- [x] Dev tools: unlock everything, reset progress, level jump menu (12 levels + test level)
- [ ] Playtesting pass on level layouts and par times (designer)
- [ ] Coin wallet reward rule (first clear vs replays). Coins are counted per run but not banked yet

### Phase 3: Backend ✅

- [x] PostgreSQL running locally (Docker); first Prisma migration (`init`)
- [x] Accounts: username + password (no email), Argon2id, revocable DB sessions in an httpOnly SameSite=Lax cookie with sliding expiry
- [x] Security: rate limits (auth per IP, runs and merges per user), generic login errors, CORS to the client origin, helmet headers, JSON Schema validation on every endpoint, Origin check (CSRF)
- [x] Cloud save (`GET /api/progress`) with derived unlocks, run submission (`POST /api/runs`)
- [x] Result validation using the shared rules; the server computes stars and score; accepted runs stored, rejections logged
- [x] Coin wallet: bank best-coin improvements only, ledger-backed balance, also shown for guests
- [x] Guest → account merge (re-validated, best-of, idempotent, merged guest ids recorded)
- [x] Leaderboards: per level (time and score), global (stars, tie-break by total best time), own rank
- [x] Client: `ApiProgressRepository`, offline pending-run queue, log in / create account / account area, leaderboard tabs and global screen
- [x] API tests against an auto-created, auto-dropped test schema; smoke test covers the account journey
- [ ] **Password reset** (out of scope for the MVP: there's no email). Options for later: optional recovery email, or one-time recovery codes shown at sign-up
- [ ] Shared rate-limit store (e.g. Redis) if the server runs as more than one instance (Phase 7)

### Phase 4: Solar System content ✅

- [x] One art style, all drawn in code (procedural Canvas 2D): ship + flame animation, spinning coin + sparkle, varied rocks/ice/satellites/debris, warp gate, checkpoint beacons; small sprites in one runtime texture atlas
- [x] Layered planet backgrounds (stars, Sun, moons, planet, haze, near layer) for the 8 Solar System stages; matching map art (planet icons, Sun and orbits on the system map, stars on the galaxy map)
- [x] Mercury + Venus training: step-by-step prompts triggered by actions; checkpoint respawns
- [x] Data-driven hazards (wind zones, dust storms, obstacle kinds) with validation and pure, tested maths; Earth–Neptune rebuilt around their hazards; par and minimum times re-checked (the fastest-possible time now includes tailwinds)
- [x] Fact cards rewritten and checked against NASA; gravity and distances verified and corrected ([FACTS.md](FACTS.md))
- [x] Audio: synthesised music (menu, gameplay) and effects; audio manager (volumes, mute, autoplay unlock, music continuous across screens); Settings controls + quick mute
- [x] Account deletion (`DELETE /api/auth/account`, password-confirmed) + Settings UI
- [x] CREDITS.md + `check:credits` (fails on uncredited asset files)
- [ ] Playtesting pass on hazard strengths, layouts and par times (designer)
- [ ] Optional: swap in public-domain NASA planet imagery if a photographic look is wanted later (would need a style decision)

### Phase 5: Combat + first exoplanet levels ✅

- [x] Combat only where the catalogue says so (Solar System unchanged: no weapon, one-hit crash)
- [x] Shooting with heat and overheat, pooled bullets/enemy bullets/fragments/particles, Auto-fire and Reduced motion settings
- [x] Hull (3) + recharging shield + invulnerability; asteroid contact = damage in combat levels
- [x] Destructible rocks (health by size, splitting, cracks, flashes), indestructible metal rocks
- [x] Data-driven enemy waves (scout, shooter, kamikaze, swarm) with telegraphs; validated; enemy ids in level data
- [x] Kepler-90 b mini-boss (2 phases, 4 telegraphed attacks), locked warp gate; boss fight in minimum-time maths
- [x] Power-ups (repair, shield, rapid fire), placed or dropped
- [x] HR 8799 e (combat tutorial), 55 Cancri e (lava geysers), TRAPPIST-1 b (star flares + shadows), Kepler-90 b (everything + boss), with their backgrounds and map art
- [x] Combat star rule (≤ 1 hit for 3 stars), enemy points + boss bonus in the score, server and merge validation of enemy ids, boss and hits
- [x] Exoplanet fact cards checked against NASA; gameplay gravity values labelled
- [x] Combat sounds, combat and boss music; dev tools (god mode, refill, skip to boss, spawn enemies)
- [ ] Playtesting pass on combat balance, waves and par times (designer)
- [ ] **Stronger result verification:** hits taken (and to some extent which enemies were destroyed) are self-reported by the client; the server can only sanity-check them. Future options: record compact input logs and **replay them server-side** on the deterministic simulation for leaderboard-relevant runs; signed run tokens with server timestamps; statistical outlier review

### Phase 6: Polish

- [ ] Particles, screen shake (respecting reduced motion), juice
- [ ] Touch controls, key remapping
- [ ] Settings (audio, controls, accessibility)
- [ ] Performance pass (object pooling, texture atlases, bundle size)

### Phase 7: Testing + release

- [ ] End-to-end tests (Playwright)
- [ ] Deployment (client static hosting, server + managed PostgreSQL)
- [ ] Confirm PROGRESSION_LOCKS_ENABLED=true in production
- [ ] README polish, screenshots, demo video

### Phase 8: Post-MVP

- [ ] Remaining exoplanet levels + bosses
- [ ] Hangar / Shop and upgrades
- [ ] Bonus Pluto level
- [ ] More galaxies (Andromeda, ...)
