import { checkpoint, coins, patrol, rock, stream, well, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri f, Harriot (1.0 g, gameplay value): the 55 Cancri breather. A wide open sky with
 * hardly any rocks: wind and wells take turns pushing and pulling.
 *   1. A steady tailwind blows towards one big well: go over it or under it.
 *   2. A gusty headwind between two wells, high and low: hold the middle lane.
 *   3. A gentle downdraft while a well glides slowly sideways: pass behind it or ahead of it.
 * A gas giant: cloud-deck floor. No weapons, no enemies.
 */
export const cancri55f: LevelDefinition = {
  id: '55cnc-f',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [550, 690],
    [900, 600],
    [1250, 560],
    [1800, 700],
    [2200, 740],
    [2550, 760],
    [2900, 420],
    [3400, 500],
    [3900, 450],
    [4300, 440],
    [4800, 450],
    [5400, 450],
    [5900, 680],
    [6400, 200],
    [6900, 450],
    [7300, 500],
  ]),
  asteroids: [
    rock('L1', 1050, 785, 40, 10),
    ...stream('s', [1000, 250], [1400, 250], 3, { radius: 28, dx: 60, speed: 35 }),
    // 1. Slow rocks drifting through the tailwind, above and below the well.
    patrol(
      'm1',
      34,
      [
        [2050, 60],
        [2950, 60],
      ],
      70,
      { spin: 12 },
    ),
    // 2. Slow rocks crossing the middle lane in the headwind.
    patrol(
      'm2',
      32,
      [
        [4200, 340],
        [4200, 560],
      ],
      60,
      { spin: -12 },
    ),
    patrol(
      'm3',
      32,
      [
        [4800, 300],
        [4800, 560],
      ],
      60,
      { spin: 12 },
    ),
    patrol(
      'm4',
      30,
      [
        [3950, 420],
        [3950, 600],
      ],
      55,
      { spin: 12 },
    ),
    // 3. A couple of rocks for the downdraft to push towards, and slow rocks crossing it.
    patrol(
      'm5',
      32,
      [
        [6500, 420],
        [6500, 700],
      ],
      60,
      { spin: -12 },
    ),
    patrol(
      'm6',
      32,
      [
        [6000, 100],
        [6000, 300],
      ],
      55,
      { spin: 12 },
    ),
    rock('r1', 6250, 780, 45, 8),
    rock('r2', 6750, 330, 55, -8),
    rock('r3', 6750, 740, 45, 6),
    ...stream('e', [7000, 150], [7000, 750], 3, { radius: 28, dy: 60, dx: 0, speed: 30 }),
  ],
  hazards: [
    // 1. A steady tailwind towards one big well.
    wind('wind1', 1800, 3100, 320),
    well('well1', 2350, 380, 300, 360),
    well('well1b', 2900, 680, 200, 360),
    // 2. A gusty headwind between two wells, high and low.
    wind('wind2', 3800, 5100, -340, 0, { gust: { periodSeconds: 5, minFactor: 0.2 } }),
    well('well2', 3900, 160, 220, 420),
    well('well3', 4500, 720, 220, 420),
    // 3. A gentle downdraft while a well glides sideways.
    wind('wind3', 5700, 6900, 0, 240),
    well('well4', 5900, 380, 240, 340, { move: { dx: 400, dy: 0, periodSeconds: 16 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3400, 500),
    checkpoint('cp3', 5400, 450),
  ],
  parTimeSeconds: 44,
  minPlausibleTimeSeconds: 10.7,
};
