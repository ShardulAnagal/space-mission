import { checkpoint, coins, dark, hint, patrol, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 e (0.82 g, estimated): into the night side. Darkness is new: outside the ship's
 * soft light the sky goes dark, and every rock and coin shows a faint outline long before it is
 * close (they fade in from 900 px away). One dark zone at a time, each a little darker:
 *   1. A light dusk over a few slow rocks, with a wide lane (one-time hint).
 *   2. Deeper dark over two drifting debris streams.
 *   3. The darkest stretch, with streams and slow moving rocks.
 * No weapons, no enemies.
 */
export const trappist1e: LevelDefinition = {
  id: 'trappist1-e',
  width: 8300,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8050, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 450],
    [2300, 450],
    [2700, 450],
    [3100, 450],
    [3700, 520],
    [4200, 450],
    [4650, 450],
    [5100, 450],
    [5550, 450],
    [6150, 520],
    [6650, 450],
    [7050, 300],
    [7450, 600],
    [7800, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. A light dusk over a few slow rocks.
    rock('a1', 2100, 200, 60, 8),
    rock('a2', 2900, 720, 55, -8),
    patrol(
      'm1',
      36,
      [
        [2500, 220],
        [2500, 330],
      ],
      45,
      { spin: 12 },
    ),
    ...stream('lo', [1900, 760], [3100, 760], 4, { radius: 26, dx: 70, speed: 35 }),
    // 2. Deeper dark over two drifting streams, a lane between them.
    ...stream('h', [3950, 230], [5650, 230], 6, { radius: 30, dx: 110, speed: 45 }),
    ...stream('l', [4050, 680], [5750, 680], 6, { radius: 30, dx: 110, speed: 45 }),
    // 3. The darkest stretch: streams and slow moving rocks.
    ...stream('t', [6400, 160], [7600, 160], 5, { radius: 28, dx: 100, speed: 45 }),
    ...stream('b', [6450, 750], [7650, 750], 5, { radius: 28, dx: 100, speed: 45 }),
    patrol(
      'm2',
      36,
      [
        [6850, 380],
        [6850, 600],
      ],
      55,
      { spin: -12 },
    ),
    patrol(
      'm3',
      36,
      [
        [7250, 300],
        [7250, 520],
      ],
      55,
      { spin: 12 },
    ),
  ],
  hazards: [
    dark('dark1', 1750, 3300, 0.55),
    dark('dark2', 3900, 5750, 0.75),
    dark('dark3', 6300, 7800, 0.85),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3600, 520),
    checkpoint('cp3', 6025, 520),
  ],
  tutorialPrompts: [
    hint(
      'dark',
      1400,
      2050,
      'The night side: your light shows what is near, outlines show what is coming',
    ),
    prompt('dark2', 3650, 4150, 'Darker now: follow the lane between the outlined streams'),
  ],
  parTimeSeconds: 37,
  minPlausibleTimeSeconds: 12.5,
};
