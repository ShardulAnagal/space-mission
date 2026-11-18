import { checkpoint, coins, dust, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Mars (level 2, easy): dust storms. Two storms hide the sky (never the rocks or coins, which
 * are drawn above the dust) and push the ship back in gusts. The first storm is light, with one
 * hanging and one low rock; the second is thicker and pushes a little downwards, with a wide gap
 * and one slow elevator. Low gravity (0.38 g) makes descents slow, so plan ahead. Phobos crosses
 * the sky.
 *
 * Sections: warm-up → checkpoint → light storm → checkpoint → a slow mover → thick storm →
 * checkpoint → one last rock before the gate.
 */
export const mars: LevelDefinition = {
  id: 'sol-mars',
  width: 6400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6150, width: 60 },
  coins: coins([
    [500, 650],
    [800, 520],
    [1150, 420],
    [1450, 520],
    [1800, 480],
    [2050, 450],
    [2300, 500],
    [2500, 520],
    [2900, 450],
    [3300, 600],
    [3700, 420],
    [4100, 450],
    [4400, 430],
    [5150, 450],
    [5600, 520],
    [5900, 250],
  ]),
  asteroids: [
    rock('a1', 1150, 600, 70, 8),
    rock('a2', 2050, 250, 75, -10),
    rock('a3', 2500, 720, 70, 6),
    patrol(
      'a5',
      45,
      [
        [3400, 450],
        [3650, 450],
      ],
      80,
      { spin: 25 },
    ),
    rock('a4', 3700, 200, 75, -6),
    rock('a6', 4400, 700, 75, 10),
    rock('a7', 4400, 170, 70, -12),
    patrol(
      'a8',
      45,
      [
        [4900, 200],
        [4900, 600],
      ],
      80,
      { spin: -30 },
    ),
    rock('a9', 5900, 420, 70, 7),
  ],
  hazards: [
    dust('storm1', 1700, 2750, 0.45, {
      push: { x: -180, y: 0 },
      gust: { periodSeconds: 5, minFactor: 0.3 },
    }),
    dust('storm2', 4100, 5300, 0.6, {
      push: { x: -240, y: 40 },
      gust: { periodSeconds: 4.5, minFactor: 0 },
    }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3050, 600),
    checkpoint('cp3', 5600, 650),
  ],
  parTimeSeconds: 34,
  minPlausibleTimeSeconds: 9.5,
};
