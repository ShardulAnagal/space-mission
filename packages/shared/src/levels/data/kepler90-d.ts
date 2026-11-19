import { checkpoint, coins, patrol, prompt, rock, stream, well } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 d (1.04 g, estimated): the first of the giants (Neptune-like, cloud-deck floor).
 * Gravity wells and debris streams, as in 55 Cancri c, at a higher pace.
 *   1. A well on a drifting stream, a second stream low down.
 *   2. Two wells, high and low, each on a stream.
 *   3. A gliding well between crossing streams and moving rocks.
 * No weapons, no enemies.
 */
export const kepler90d: LevelDefinition = {
  id: 'kepler90-d',
  width: 8600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8350, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 520],
    [2300, 530],
    [2700, 520],
    [3000, 500],
    [3500, 450],
    [3900, 470],
    [4300, 450],
    [4700, 440],
    [5200, 500],
    [5800, 450],
    [6300, 480],
    [6800, 450],
    [7300, 500],
    [8100, 500],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. A well on a drifting stream, a second stream low.
    ...stream('a', [1800, 300], [2700, 300], 4, { radius: 30, dx: 100, speed: 50 }),
    ...stream('b', [1850, 760], [2750, 760], 4, { radius: 28, dx: 100, speed: 50 }),
    // 2. Two wells, each on a stream.
    ...stream('h', [3450, 200], [4350, 200], 4, { radius: 30, dx: 110, speed: 55 }),
    ...stream('l', [3550, 700], [4450, 700], 4, { radius: 30, dx: 110, speed: 55 }),
    // 3. A gliding well between crossing streams and moving rocks.
    ...stream('x', [5600, 200], [6900, 700], 5, { radius: 28, dx: 100, speed: 55 }),
    ...stream('y', [5600, 700], [6900, 200], 5, { radius: 28, dx: 100, speed: 55 }),
    patrol(
      'm1',
      34,
      [
        [7300, 150],
        [7300, 380],
      ],
      70,
      { spin: 12 },
    ),
    patrol(
      'm2',
      34,
      [
        [7700, 560],
        [7700, 790],
      ],
      70,
      { spin: -12 },
    ),
  ],
  hazards: [
    well('well1', 2250, 300, 260, 440),
    well('well2', 3900, 200, 240, 460),
    well('well3', 4000, 700, 220, 460),
    well('well4', 6250, 330, 250, 440, { move: { dx: 0, dy: 260, periodSeconds: 12 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3050, 500),
    checkpoint('cp3', 5150, 500),
  ],
  tutorialPrompts: [
    prompt('giants', 1400, 1950, 'The giants begin: wells on debris streams, at a faster pace'),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 12.6,
};
