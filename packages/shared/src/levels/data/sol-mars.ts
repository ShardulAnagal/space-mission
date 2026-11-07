import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Mars (level 2): a canyon of rocks hanging from above and rising from below. Coins zig-zag
 * between high and low, and Mars's low gravity (0.38 g) makes every descent slow, so the
 * challenge is planning ahead rather than reacting.
 */
export const mars: LevelDefinition = {
  id: 'sol-mars',
  width: 6000,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5750, width: 60 },
  coins: coins([
    [500, 650],
    [800, 450],
    [1200, 330],
    [1450, 700],
    [1700, 470],
    [2000, 200],
    [2300, 350],
    [2600, 720],
    [2900, 450],
    [3200, 700],
    [3600, 250],
    [3950, 600],
    [4400, 415],
    [4800, 250],
    [5400, 600],
  ]),
  asteroids: [
    rock('a1', 1200, 560, 90, 8),
    rock('a2', 1700, 230, 85, -10),
    rock('a3', 2300, 600, 100, 6),
    rock('a4', 2900, 200, 95, -6),
    patrol(
      'a5',
      55,
      [
        [3400, 450],
        [3800, 450],
      ],
      120,
      { spin: 25 },
    ),
    rock('a6', 4400, 680, 90, 10),
    rock('a7', 4400, 160, 80, -12),
    patrol(
      'a8',
      50,
      [
        [5100, 150],
        [5100, 650],
      ],
      130,
      { spin: -30 },
    ),
  ],
  parTimeSeconds: 35,
  minPlausibleTimeSeconds: 9.5,
};
