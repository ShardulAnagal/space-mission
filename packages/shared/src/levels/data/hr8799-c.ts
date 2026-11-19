import { checkpoint, coins, drift, patrol, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * HR 8799 c (1.5 g, gameplay value): the quiet gap between the inner and outer debris belts.
 * Hardly any streams; instead a few huge, slow chunks drift through wide open space, and the
 * planet's heavy pull is the real challenge: plan climbs early and time each chunk.
 *   1. Three giant chunks drifting up and down: pass while each is out of the way.
 *   2. Two wide gates of big rocks, with a slow chunk sliding along the lane between them.
 *   3. Diagonal chunks under a thin, fast stream near the top of the sky.
 * A gas giant: the floor is a cloud deck. No weapons, no enemies.
 */
export const hr8799c: LevelDefinition = {
  id: 'hr8799-c',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [550, 690],
    [850, 560],
    [1200, 600],
    [1450, 520],
    [1700, 450],
    [1950, 770],
    [2250, 450],
    [2850, 450],
    [3350, 500],
    [3800, 500],
    [4100, 455],
    [4650, 300],
    [5200, 465],
    [5700, 470],
    [6050, 300],
    [6500, 650],
    [6800, 500],
    [7300, 450],
  ]),
  asteroids: [
    rock('L1', 1050, 780, 42, 10),
    // 1. Giant chunks drifting up and down.
    drift('c1', 1950, 250, 100, 0, 300, 30, 6),
    drift('c2', 2550, 650, 110, 0, -300, 35, -5),
    drift('c3', 3100, 200, 90, 0, 250, 30, 7),
    // 2. Two wide gates, a slow chunk sliding between them.
    rock('g1', 4100, 170, 110, 5),
    rock('g2', 4100, 730, 100, -6),
    patrol(
      's1',
      70,
      [
        [4400, 450],
        [4900, 450],
      ],
      40,
      { spin: 10 },
    ),
    rock('g3', 5200, 220, 100, -5),
    rock('g4', 5200, 700, 90, 6),
    // 3. Diagonal chunks under a thin, fast stream.
    drift('d1', 6200, 600, 90, 300, -250, 35, 6),
    drift('d2', 6900, 250, 85, 200, 300, 40, -6),
    ...stream('t', [6100, 150], [7100, 150], 4, { radius: 28, dx: 120, speed: 80 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 600),
    checkpoint('cp2', 3550, 650),
    checkpoint('cp3', 5700, 470),
  ],
  tutorialPrompts: [
    prompt('gap', 1450, 2050, 'The calm between two belts: giant chunks drift slowly. Time them'),
  ],
  parTimeSeconds: 36,
  minPlausibleTimeSeconds: 11.8,
};
