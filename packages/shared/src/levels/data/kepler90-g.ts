import { checkpoint, coins, dust, patrol, prompt, rock, stream, well } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 g (0.38 g, gameplay value: NASA's page gives two different masses): a big, floaty
 * giant. Very light gravity makes every push and pull count: huge wells, dust and debris
 * streams. Four checkpoints.
 *   1. A dust storm over a drifting stream.
 *   2. One huge well with streams crossing its ring.
 *   3. A windy dust storm with drifting streams.
 *   4. Two big wells, high and low, with moving rocks between them.
 * No weapons, no enemies.
 */
export const kepler90g: LevelDefinition = {
  id: 'kepler90-g',
  width: 9200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8950, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 450],
    [2350, 450],
    [2800, 450],
    [3200, 520],
    [3650, 720],
    [4100, 760],
    [4650, 520],
    [5100, 450],
    [5550, 450],
    [6000, 450],
    [6550, 470],
    [7000, 470],
    [7700, 450],
    [8400, 470],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Dust over a drifting stream.
    ...stream('a', [1800, 650], [2900, 650], 5, { radius: 30, dx: 110, speed: 70 }),
    ...stream('a2', [1850, 220], [2850, 220], 4, { radius: 28, dx: 100, speed: 70 }),
    // 2. One huge well, streams crossing its ring.
    rock('w1', 3900, 380, 60, 8),
    ...stream('h', [3500, 130], [4300, 130], 4, { radius: 28, dx: 110, speed: 70 }),
    // 3. A windy dust storm with drifting streams.
    ...stream('t', [4900, 250], [6200, 250], 5, { radius: 30, dx: 110, speed: 70 }),
    ...stream('b', [4950, 720], [6250, 720], 5, { radius: 30, dx: 110, speed: 70 }),
    // 4. Two big wells with moving rocks between them.
    rock('w2', 7300, 230, 50, 8),
    rock('w3', 8150, 640, 50, -8),
    patrol(
      'm1',
      34,
      [
        [7700, 300],
        [7700, 600],
      ],
      90,
      { spin: 12 },
    ),
    patrol(
      'm2',
      34,
      [
        [8550, 200],
        [8550, 420],
      ],
      90,
      { spin: -12 },
    ),
  ],
  hazards: [
    dust('dust1', 1700, 2950, 0.6),
    well('well1', 3900, 380, 400, 500),
    dust('dust3', 4800, 6350, 0.65, { push: { x: -170, y: 0 } }),
    well('well2', 7300, 230, 360, 500),
    well('well3', 8150, 640, 340, 500),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3225, 520),
    checkpoint('cp3', 4550, 520),
    checkpoint('cp4', 6650, 470),
  ],
  tutorialPrompts: [
    prompt('float', 1400, 1950, 'A floaty giant: light gravity, so every pull counts'),
  ],
  parTimeSeconds: 42,
  minPlausibleTimeSeconds: 13.4,
};
