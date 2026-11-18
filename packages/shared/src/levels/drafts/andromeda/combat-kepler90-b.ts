import { asKind, boss, coins, flare, geyser, powerUp, rock, wave, wind } from '../../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../../levelTypes.js';

/**
 * ANDROMEDA DRAFT (combat, dev menu only, never saved). Originally the Phase 5 Milky Way level;
 * see ./index.ts.
 *
 * Kepler-90 b (1.3 g, gameplay value; hardest MVP level): everything at once. A headwind with
 * shooters, kamikazes that lock on and dash, geysers, swarms, a flare zone with metal shelters,
 * and finally the mini-boss guarding the locked warp gate. A warm, Sun-like star: the "mirror of
 * our Solar System".
 */
export const draftCombatKepler90b: LevelDefinition = {
  id: 'draft-combat-kepler90-b',
  width: 9200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8950, width: 60 },
  coins: coins([
    [500, 650],
    [850, 500],
    [1200, 350],
    [1500, 650],
    [1800, 600],
    [2200, 450],
    [2700, 400],
    [3200, 480],
    [3800, 320],
    [4200, 600],
    [4600, 650],
    [5200, 220],
    [5800, 540],
    [6150, 420],
    [6500, 520],
    [7100, 560],
    [7600, 250],
    [7900, 500],
  ]),
  asteroids: [
    rock('r1', 1200, 550, 55, 14),
    rock('b1', 1800, 350, 95, -6),
    ...asKind('metal', rock('m1', 2700, 600, 80, 6)),
    rock('r2', 3200, 280, 60, -12),
    rock('r3', 3800, 520, 70, 10),
    ...asKind(
      'metal',
      rock('m2', 5200, 420, 75, -5),
      rock('s1', 5800, 300, 80, 4),
      rock('s2', 6500, 280, 85, -4),
      rock('s3', 7100, 320, 80, 5),
    ),
    rock('r4', 7600, 450, 60, 16),
  ],
  hazards: [
    wind('headwind', 2400, 3400, -450, 0, { gust: { periodSeconds: 5, minFactor: 0.2 } }),
    geyser('g1', 4400, 450),
    geyser('g2', 4800, 500, { offset: 2.5 }),
    flare('f1', 5600, 7200, { period: 9, warn: 3, duration: 1.2 }),
  ],
  enemyWaves: [
    wave('c1', 2200, 'scout', 3, 300, { path: 'sine', formation: 'line' }),
    wave('h1', 3000, 'shooter', 1, 220),
    wave('k1', 3900, 'kamikaze', 2, 400, { formation: 'column' }),
    wave('w1', 4600, 'swarm', 6, 300, { formation: 'v' }),
    wave('h2', 5400, 'shooter', 2, 250, { formation: 'line', drop: 'repair' }),
    wave('k2', 6200, 'kamikaze', 3, 500, { formation: 'column' }),
    wave('w2', 6900, 'swarm', 8, 400, { formation: 'line', drop: 'shield' }),
    wave('c2', 7500, 'scout', 4, 600, { path: 'swoop', formation: 'v', drop: 'rapid' }),
  ],
  powerUps: [powerUp('p1', 'repair', 5000, 650), powerUp('p2', 'rapid', 7900, 300)],
  boss: boss('boss', 8650, 420),
  parTimeSeconds: 65,
  minPlausibleTimeSeconds: 21.5,
};
