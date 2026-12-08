# Credits

Every asset in Space Mission is listed here: where it came from, who made it, its licence, and
what was changed. `npm run check:credits` (also part of `npm run check` and the client tests)
fails if a file in `apps/client/public/assets/` has no row in the **Asset files** table.

Allowed sources (see docs/ARCHITECTURE.md, "Asset pipeline"): CC0 packs (e.g. Kenney.nl,
OpenGameArt items marked CC0), public-domain NASA imagery (credited to NASA, never the NASA
insignia), and art or sound generated in code.

The project itself is all rights reserved (see [LICENSE](LICENSE)). Everything listed here as
third-party keeps its own licence.

## Asset files

Files shipped from `apps/client/public/assets/`. One row per file; the path must match exactly.

| File | Source URL | Author | Licence | Changes |
| ---- | ---------- | ------ | ------- | ------- |

_None yet._ All art and audio in Phase 4 is generated in code (below), so no image or audio files
are downloaded or shipped.

## Generated in code

Created for this project by Shardul Anagal and covered by the project licence (all rights
reserved, see [LICENSE](LICENSE)). No third-party material is used.

| What                                                                                                                                                                                                                                                                                                                                       | Code                                                                                        | Notes                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Planets, moons, the Sun and the stars of other systems (level backgrounds and map icons)                                                                                                                                                                                                                                                   | `apps/client/src/art/planets.ts`, `apps/client/src/art/noise.ts`                            | Procedural Canvas 2D painting: seeded value noise, gradients, bands, storms, craters, rings. Colours chosen to resemble each body; not traced from any image |
| Level backdrops (sky, parallax layers, haze, dust, clouds, ring particles, ice)                                                                                                                                                                                                                                                            | `apps/client/src/art/backdrops.ts`, `apps/client/src/game/scenes/backdrop.ts`               | Data + procedural layers                                                                                                                                     |
| Ship, thrust flame (6 frames), booster, spinning coin (12 frames), sparkle, rocks (5), ice fragments (3), satellite, debris (2), warp-gate pylon, checkpoint beacon, wind streak, dust fog                                                                                                                                                 | `apps/client/src/art/sprites.ts`                                                            | Painted at runtime and packed into one texture atlas (`apps/client/src/art/atlas.ts`)                                                                        |
| Wind zones and dust storms (streaks, chevrons, dust walls, fog)                                                                                                                                                                                                                                                                            | `apps/client/src/game/scenes/hazardLayer.ts`                                                | Procedural                                                                                                                                                   |
| Combat sprites: metal rocks, crack overlays, player bolt, enemy bullets, scout, shooter, kamikaze, swarm drone, mothership hull and core, power-ups, gate barrier, lava column, lock-on reticle                                                                                                                                            | `apps/client/src/art/combatSprites.ts`                                                      | Painted at runtime into the same atlas (Phase 5)                                                                                                             |
| Exoplanet worlds and skies (HR 8799 giants, 55 Cancri e lava world and its two suns, TRAPPIST-1 planets, Kepler-90 line-up)                                                                                                                                                                                                                | `apps/client/src/art/planets.ts`, `apps/client/src/art/backdrops.ts`                        | Procedural (Phase 5)                                                                                                                                         |
| Geysers (vents, warning glow and bubbles, lava column), flare shadows with safe-shade edges (Milky Way and drafts)                                                                                                                                                                                                                         | `apps/client/src/game/scenes/timedHazards.ts`                                               | Procedural (Phase 5, moved out of combat in the Milky Way restructure)                                                                                       |
| HUD hull, shield, heat and boss bars (Andromeda drafts), flare warning, crash counter                                                                                                                                                                                                                                                      | `apps/client/src/game/scenes/HudScene.ts`                                                   | Procedural                                                                                                                                                   |
| Gas-giant cloud deck floor (Jupiter, Saturn, Uranus, Neptune, HR 8799 e)                                                                                                                                                                                                                                                                   | `apps/client/src/game/scenes/FlightScene.ts` (`createCloudDeck`)                            | Procedural (Milky Way restructure)                                                                                                                           |
| Dark outlines on obstacles, coins and the ship; background dimming veil                                                                                                                                                                                                                                                                    | `apps/client/src/art/sprites.ts` (`withOutline`), `apps/client/src/game/scenes/backdrop.ts` | Procedural readability pass (Milky Way restructure)                                                                                                          |
| Andromeda teaser card on the galaxy map                                                                                                                                                                                                                                                                                                    | `apps/client/src/screens/GalaxyMapScreen.tsx`, `apps/client/src/styles.css`                 | CSS only                                                                                                                                                     |
| Music: calm menu track, gameplay track, combat track, boss track                                                                                                                                                                                                                                                                           | `apps/client/src/audio/music.ts`                                                            | Original chord loops and patterns, synthesised live (Web Audio)                                                                                              |
| Sound effects: thrust, coin, crash, level complete, stars, clicks, countdown, unlock fanfare, checkpoint, tutorial chime; combat: shot, enemy shot, overheat, bullet hit, rock break, enemy explosion, player hit, shield break, shield recharge, power-up, lock-on, geyser warning, flare warning, boss warning, boss charge, gate unlock | `apps/client/src/audio/audioManager.ts`                                                     | Synthesised live (oscillators and filtered noise)                                                                                                            |

## Documentation images

| What                     | Source                                            |
| ------------------------ | ------------------------------------------------- |
| `docs/screenshots/*.jpg` | Captured from the game itself (development build) |

## Data and facts

| What                                           | Source                                                                                                           | Licence                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Planet facts, gravity values, system distances | NASA (science.nasa.gov, NSSDCA Planetary Fact Sheet, NASA Exoplanet Archive); see [docs/FACTS.md](docs/FACTS.md) | Facts are not copyrightable; text written for this project |

## Software

Open-source libraries are listed in each `package.json` and keep their own licences
(Phaser: MIT; React: MIT; Fastify: MIT; Prisma: Apache-2.0).
