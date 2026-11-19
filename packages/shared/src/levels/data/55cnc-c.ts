import { checkpoint, coins, patrol, prompt, rock, stream, well } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri c, Brahe (1.0 g, gameplay value): wells that pull you towards debris streams. Each
 * well sits on a stream, so its pull drags the ship towards the rocks: keep steering against the
 * swirl while you pass.
 *   1. A stream runs straight through a well high in the sky: fly the lane underneath.
 *   2. Two streams, high and low, each with a well on it: weave through the middle.
 *   3. A diagonal stream through a big well, with moving rocks on both sides.
 * A gas giant: cloud-deck floor. No weapons, no enemies.
 */
export const cancri55c: LevelDefinition = {
  id: '55cnc-c',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [550, 690],
    [900, 600],
    [1250, 620],
    [1800, 700],
    [2200, 720],
    [2600, 700],
    [3000, 560],
    [3500, 450],
    [3800, 470],
    [4100, 450],
    [4400, 430],
    [4800, 450],
    [5300, 450],
    [5800, 300],
    [6000, 720],
    [6450, 740],
    [6900, 450],
    [7300, 500],
  ]),
  asteroids: [
    rock('L1', 1050, 785, 40, 10),
    ...stream('s', [850, 250], [1250, 250], 3, { radius: 28, dx: 60, speed: 35 }),
    // 1. A stream running through a high well.
    ...stream('a', [1800, 330], [2900, 330], 5, { radius: 30, dx: 70, speed: 40 }),
    // 2. Two streams, high and low, each with a well on it.
    ...stream('h', [3450, 190], [4550, 190], 5, { radius: 30, dx: 110, speed: 40 }),
    ...stream('l', [3550, 720], [4650, 720], 5, { radius: 30, dx: 110, speed: 40 }),
    // 3. A diagonal stream through a big well, moving rocks on both sides.
    ...stream('d', [5850, 180], [6650, 680], 5, { radius: 30, dx: 100, speed: 50 }),
    patrol(
      'm1',
      36,
      [
        [5900, 520],
        [5900, 780],
      ],
      70,
      { spin: 12 },
    ),
    patrol(
      'm2',
      36,
      [
        [6650, 120],
        [6650, 380],
      ],
      70,
      { spin: -12 },
    ),
    patrol(
      'm3',
      34,
      [
        [7000, 250],
        [7000, 700],
      ],
      60,
      { spin: 12 },
    ),
  ],
  hazards: [
    well('well1', 2350, 330, 280, 360),
    well('well2', 3800, 190, 240, 400),
    well('well3', 4400, 720, 240, 400),
    well('well4', 6250, 430, 300, 380),
  ],
  checkpoints: [
    checkpoint('cp1', 1450, 650),
    checkpoint('cp2', 3150, 520),
    checkpoint('cp3', 5300, 450),
  ],
  tutorialPrompts: [
    prompt('streams', 1450, 2000, 'These wells sit on debris streams: steer against the pull'),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 11.3,
};
