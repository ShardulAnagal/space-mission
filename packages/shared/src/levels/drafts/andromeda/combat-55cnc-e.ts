import { asKind, coins, geyser, powerUp, rock, wave } from '../../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../../levelTypes.js';

/**
 * ANDROMEDA DRAFT (combat, dev menu only, never saved). Originally the Phase 5 Milky Way level;
 * see ./index.ts.
 *
 * 55 Cancri e (2.27 g): a lava world. Lava geysers erupt from below, each announced by a
 * glowing bubble, while the first shooters hover and fire slow, aimed shots after a visible
 * charge-up. Heavy gravity keeps the route low, between eruptions. Two suns in the sky: the
 * orange main star and its distant red-dwarf companion.
 */
export const draftCombat55cnce: LevelDefinition = {
  id: 'draft-combat-55cnc-e',
  width: 8000,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7750, width: 60 },
  coins: coins([
    [500, 760],
    [900, 650],
    [1250, 600],
    [1900, 520],
    [2100, 700],
    [2700, 500],
    [2900, 700],
    [3500, 420],
    [3900, 480],
    [4300, 450],
    [4800, 700],
    [5500, 500],
    [5800, 420],
    [6500, 700],
    [7100, 500],
    [7450, 650],
  ]),
  asteroids: [
    rock('r1', 1900, 320, 60, 12),
    ...asKind('metal', rock('m1', 2700, 250, 90, -6)),
    rock('r2', 3500, 600, 55, 15),
    rock('r3', 3900, 280, 70, -10),
    ...asKind('metal', rock('m2', 4300, 650, 70, 8)),
    rock('r4', 5500, 300, 65, 14),
    ...asKind('metal', rock('m3', 5800, 620, 75, -7)),
    rock('r5', 7100, 300, 60, 16),
  ],
  hazards: [
    geyser('g1', 1500, 380),
    geyser('g2', 2300, 450, { offset: 2.5 }),
    geyser('g3', 3100, 500),
    geyser('g4', 4600, 420, { offset: 1.5 }),
    geyser('g5', 5000, 520, { offset: 3.5 }),
    geyser('g6', 6300, 480, { offset: 1 }),
    geyser('g7', 6700, 400, { offset: 3 }),
  ],
  enemyWaves: [
    wave('s1', 2800, 'shooter', 1, 250),
    wave('c1', 3600, 'scout', 3, 450, { path: 'sine', formation: 'line' }),
    wave('s2', 4400, 'shooter', 2, 300, { formation: 'line', drop: 'repair' }),
    wave('c2', 5600, 'scout', 4, 350, { path: 'swoop', formation: 'v' }),
    wave('s3', 6400, 'shooter', 2, 220, { formation: 'line', drop: 'rapid' }),
  ],
  powerUps: [powerUp('p1', 'shield', 3300, 380)],
  parTimeSeconds: 42,
  minPlausibleTimeSeconds: 12.1,
};
