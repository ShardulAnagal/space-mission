import { checkpoint, coins, dark, patrol, prompt, rock, stream, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 e (1.07 g, estimated): a Neptune-like giant flown in the dark, with wind. Darkness
 * from TRAPPIST-1 returns, now with moving rocks and pushes. Four checkpoints.
 *   1. Dark, with slow moving rocks.
 *   2. Dark in a gusty headwind, a drifting stream overhead.
 *   3. Dark with a downdraft pressing towards low rocks.
 *   4. The darkest stretch: streams and moving rocks in a crosswind.
 * No weapons, no enemies.
 */
export const kepler90e: LevelDefinition = {
  id: 'kepler90-e',
  width: 9200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8950, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1950, 450],
    [2400, 450],
    [2800, 450],
    [3150, 520],
    [3700, 520],
    [4200, 560],
    [4600, 520],
    [5050, 450],
    [5500, 350],
    [6000, 300],
    [6450, 350],
    [6950, 450],
    [7500, 450],
    [8000, 450],
    [8500, 450],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Dark, slow moving rocks.
    patrol(
      'm1',
      36,
      [
        [2100, 150],
        [2100, 400],
      ],
      65,
      { spin: 12 },
    ),
    patrol(
      'm2',
      36,
      [
        [2600, 500],
        [2600, 780],
      ],
      65,
      { spin: -12 },
    ),
    // 2. Dark headwind, a drifting stream overhead.
    ...stream('h', [3500, 200], [4700, 200], 5, { radius: 30, dx: 110, speed: 55 }),
    patrol(
      'm3',
      34,
      [
        [4100, 650],
        [4400, 650],
      ],
      65,
      { spin: 12 },
    ),
    ...stream('mid', [1900, 600], [2900, 600], 4, { radius: 26, dx: 100, speed: 55 }),
    rock('g1', 3100, 250, 60, 6),
    // 3. Dark downdraft towards low rocks.
    ...stream('lo', [5400, 760], [6600, 760], 5, { radius: 30, dx: 110, speed: 55 }),
    patrol(
      'm4',
      34,
      [
        [5800, 120],
        [6200, 120],
      ],
      65,
      { spin: -12 },
    ),
    // 4. The darkest stretch: streams and moving rocks in a crosswind.
    ...stream('t', [7300, 170], [8500, 170], 5, { radius: 28, dx: 110, speed: 55 }),
    ...stream('b', [7350, 740], [8550, 740], 5, { radius: 28, dx: 110, speed: 55 }),
    patrol(
      'm5',
      34,
      [
        [7800, 330],
        [7800, 580],
      ],
      70,
      { spin: 12 },
    ),
    patrol(
      'm6',
      34,
      [
        [8250, 580],
        [8250, 330],
      ],
      70,
      { spin: -12 },
    ),
  ],
  hazards: [
    dark('dark1', 1700, 2900, 0.7),
    dark('dark2', 3400, 4800, 0.8),
    wind('wind2', 3400, 4800, -240, 0, { gust: { periodSeconds: 5, minFactor: 0.3 } }),
    dark('dark3', 5300, 6700, 0.85),
    wind('wind3', 5300, 6700, 0, 180),
    dark('dark4', 7200, 8700, 0.9),
    wind('wind4', 7200, 8700, 0, -160, { gust: { periodSeconds: 6, minFactor: -0.5 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3150, 520),
    checkpoint('cp3', 5050, 450),
    checkpoint('cp4', 6950, 450),
  ],
  tutorialPrompts: [prompt('night', 1400, 1950, 'Night on a giant: darkness again, now with wind')],
  parTimeSeconds: 47,
  minPlausibleTimeSeconds: 14,
};
