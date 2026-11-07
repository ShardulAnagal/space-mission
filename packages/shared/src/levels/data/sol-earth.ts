import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Earth (level 1, easy): a relaxed first scored level. Rocks alternate high and low with wide
 * gaps; one slow vertical patrol and one slow sideways patrol near the end.
 */
export const earth: LevelDefinition = {
  id: 'sol-earth',
  width: 5600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5350, width: 60 },
  coins: coins([
    [550, 690],
    [800, 580],
    [1050, 500],
    [1300, 520],
    [1600, 380],
    [1900, 380],
    [2250, 520],
    [2600, 560],
    [3000, 420],
    [3700, 420],
    [4200, 330],
    [4850, 520],
    [5150, 400],
  ]),
  asteroids: [
    rock('a1', 1300, 250, 80, 12),
    rock('a2', 1900, 650, 85, -10),
    rock('a3', 2600, 300, 70, 15),
    patrol(
      'a4',
      55,
      [
        [3400, 200],
        [3400, 640],
      ],
      110,
      { spin: 20 },
    ),
    rock('a5', 4200, 560, 90, -8),
    patrol(
      'a6',
      50,
      [
        [4700, 250],
        [5000, 250],
      ],
      100,
      { spin: 30 },
    ),
  ],
  parTimeSeconds: 20,
  minPlausibleTimeSeconds: 8.8,
};
