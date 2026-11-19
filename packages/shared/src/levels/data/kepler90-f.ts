import { checkpoint, coins, patrol, prompt, rock, stream, well, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 f (1.04 g, estimated): the Kepler-90 breather. Wide, open sky with big gravity wells
 * and wind, and few rocks.
 *   1. A tailwind towards one big well: over it or under it.
 *   2. A gusty headwind between two wells, high and low.
 *   3. A downdraft while a well glides sideways, then a wide gate.
 * No weapons, no enemies.
 */
export const kepler90f: LevelDefinition = {
  id: 'kepler90-f',
  width: 8600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8350, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1950, 720],
    [2350, 760],
    [2750, 720],
    [3250, 520],
    [3800, 450],
    [4200, 450],
    [4650, 450],
    [5150, 520],
    [5700, 700],
    [6300, 220],
    [6900, 450],
    [7400, 450],
    [7900, 500],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    patrol(
      'm1',
      34,
      [
        [1950, 60],
        [2850, 60],
      ],
      75,
      { spin: 12 },
    ),
    patrol(
      'm2',
      32,
      [
        [4220, 330],
        [4220, 580],
      ],
      65,
      { spin: -12 },
    ),
    patrol(
      'm3',
      32,
      [
        [4650, 330],
        [4650, 580],
      ],
      65,
      { spin: 12 },
    ),
    patrol(
      'm4',
      32,
      [
        [6500, 420],
        [6500, 720],
      ],
      65,
      { spin: -12 },
    ),
    ...stream('t1', [1800, 790], [2900, 790], 5, { radius: 26, dx: 110, speed: 40 }),
    ...stream('t3', [5450, 110], [6850, 110], 6, { radius: 26, dx: 110, speed: 40 }),
    ...stream('b3', [5500, 790], [6900, 790], 6, { radius: 26, dx: 110, speed: 40 }),
    rock('g1', 7050, 320, 55, -8),
    rock('g2', 7050, 740, 45, 6),
    ...stream('e', [7600, 160], [7600, 760], 3, { radius: 28, dy: 60, dx: 0, speed: 30 }),
  ],
  hazards: [
    wind('wind1', 1700, 3000, 380),
    well('well1', 2350, 380, 320, 380),
    wind('wind2', 3500, 4900, -340, 0, { gust: { periodSeconds: 5, minFactor: 0.2 } }),
    well('well2', 3800, 160, 230, 420),
    well('well3', 4500, 720, 220, 420),
    wind('wind3', 5400, 6900, 0, 260),
    well('well4', 5650, 380, 240, 360, { move: { dx: 420, dy: 0, periodSeconds: 17 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3250, 520),
    checkpoint('cp3', 5150, 520),
  ],
  tutorialPrompts: [prompt('open', 1400, 1950, 'Open sky: big wells and wind, few rocks. Breathe')],
  parTimeSeconds: 43,
  minPlausibleTimeSeconds: 12,
};
