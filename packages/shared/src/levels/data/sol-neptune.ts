import { coins, patrol, rock, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Neptune (level 6, hardest in the Solar System): supersonic winds, the strongest in the Solar
 * System, combined with everything learned so far. A gusty tailwind through fast elevators, a
 * headwind that briefly reverses around a square loop, and a lifting crosswind through the final
 * narrow gate.
 */
export const neptune: LevelDefinition = {
  id: 'sol-neptune',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [500, 650],
    [750, 500],
    [1000, 505],
    [1300, 300],
    [1775, 450],
    [2250, 650],
    [2600, 405],
    [2900, 250],
    [3250, 600],
    [3750, 300],
    [4250, 425],
    [4800, 700],
    [5200, 180],
    [5200, 700],
    [5950, 400],
    [6300, 492],
    [6900, 300],
    [7150, 520],
  ]),
  asteroids: [
    rock('a1', 1000, 300, 90, 10),
    rock('a2', 1000, 700, 80, -12),
    patrol(
      'a3',
      55,
      [
        [1600, 150],
        [1600, 700],
      ],
      240,
      { spin: 30 },
    ),
    patrol(
      'a4',
      55,
      [
        [1950, 700],
        [1950, 150],
      ],
      240,
      { spin: -30 },
    ),
    rock('a5', 2600, 180, 110, 6),
    rock('a6', 2600, 640, 120, -6),
    patrol(
      'a7',
      45,
      [
        [3000, 405],
        [3500, 405],
      ],
      220,
      { spin: 40 },
    ),
    patrol(
      'a8',
      50,
      [
        [4000, 200],
        [4500, 200],
        [4500, 650],
        [4000, 650],
      ],
      260,
      {
        spin: -40,
        mode: 'loop',
      },
    ),
    rock('a9', 5200, 420, 120, 5),
    patrol(
      'a10',
      50,
      [
        [5700, 120],
        [5700, 720],
      ],
      280,
      { spin: 45 },
    ),
    rock('a11', 6300, 260, 100, -8),
    rock('a12', 6300, 720, 95, 8),
    patrol(
      'a13',
      40,
      [
        [6600, 490],
        [6950, 490],
      ],
      200,
      { spin: -50 },
    ),
  ],
  hazards: [
    wind('gale1', 1400, 2400, 650, 0, { gust: { periodSeconds: 4.5, minFactor: 0.25 } }),
    wind('gale2', 3300, 4400, -700, 0, { gust: { periodSeconds: 4, minFactor: -0.35 } }),
    wind('gale3', 5300, 6400, 500, -250, { gust: { periodSeconds: 3.5, minFactor: -0.5 } }),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 10.3,
};
