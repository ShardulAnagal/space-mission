import { asKind, coins, flare, powerUp, rock, wave } from '../../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../../levelTypes.js';

/**
 * ANDROMEDA DRAFT (combat, dev menu only, never saved). Originally the Phase 5 Milky Way level;
 * see ./index.ts.
 *
 * TRAPPIST-1 b (1.1 g): star flares. In two flare zones the dim red star flares on a cycle:
 * the screen tints, the HUD counts down, then the flare burns anything not in the shadow of a
 * metal rock (shadows are drawn below them) unless the shield takes it. Swarms of drones weave
 * through in formation. Other TRAPPIST-1 planets hang close by in the sky.
 */
export const draftCombatTrappist1b: LevelDefinition = {
  id: 'draft-combat-trappist1-b',
  width: 8200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7950, width: 60 },
  coins: coins([
    [500, 650],
    [900, 500],
    [1300, 400],
    [1650, 650],
    [2000, 550],
    [2400, 450],
    [2800, 600],
    [3150, 450],
    [3500, 520],
    [4000, 400],
    [4200, 350],
    [4800, 560],
    [5200, 450],
    [5600, 520],
    [6400, 600],
    [7300, 550],
    [7650, 400],
  ]),
  asteroids: [
    rock('r1', 1300, 600, 50, 15),
    // Shelters (metal, so they can't be shot away).
    ...asKind(
      'metal',
      rock('s1', 2000, 280, 85, 4),
      rock('s2', 2800, 320, 90, -4),
      rock('s3', 3500, 260, 80, 5),
      rock('s4', 4800, 300, 85, -5),
      rock('s5', 5600, 260, 90, 4),
      rock('s6', 6400, 320, 85, -4),
    ),
    rock('r2', 4200, 550, 60, -12),
    rock('r3', 7300, 350, 55, 14),
  ],
  hazards: [
    flare('f1', 1800, 3700, { period: 9, warn: 3, duration: 1.2 }),
    flare('f2', 4600, 7000, { period: 8, warn: 2.5, duration: 1.5, offset: 4 }),
  ],
  enemyWaves: [
    wave('a1', 2500, 'swarm', 6, 450, { formation: 'v' }),
    wave('b1', 3400, 'scout', 3, 600, { path: 'sine', formation: 'line' }),
    wave('a2', 4300, 'swarm', 8, 350, { formation: 'line', drop: 'shield' }),
    wave('a3', 5800, 'swarm', 8, 500, { formation: 'column' }),
    wave('b2', 6600, 'scout', 4, 300, { path: 'swoop', formation: 'v', drop: 'repair' }),
  ],
  powerUps: [powerUp('p1', 'shield', 3800, 400), powerUp('p2', 'rapid', 5000, 300)],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 12.4,
};
