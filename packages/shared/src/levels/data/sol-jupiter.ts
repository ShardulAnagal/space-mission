import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Jupiter (level 3): 2.53 g, so climbing is slow and falling is fast. The route stays low:
 * short hops over ground rocks, ceilings of rock that cap your height, slow patrols, and one
 * high "reward" coin that needs a long, committed climb.
 */
export const jupiter: LevelDefinition = {
  id: 'sol-jupiter',
  width: 5800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5550, width: 60 },
  coins: coins([
    [500, 760],
    [800, 700],
    [1100, 600],
    [1400, 720],
    [1700, 620],
    [2000, 760],
    [2300, 560],
    [2600, 700],
    [2900, 560],
    [3250, 300],
    [3700, 740],
    [4150, 600],
    [4500, 470],
    [4850, 740],
    [5350, 600],
  ]),
  asteroids: [
    rock('a1', 1100, 760, 60, 6),
    rock('a2', 1700, 330, 100, -5),
    rock('a3', 2300, 740, 75, 8),
    rock('a4', 2900, 300, 110, -6),
    patrol(
      'a5',
      50,
      [
        [3500, 560],
        [3900, 560],
      ],
      90,
      { spin: 20 },
    ),
    rock('a6', 4500, 720, 90, 5),
    rock('a7', 4500, 220, 90, -5),
    patrol(
      'a8',
      45,
      [
        [5100, 300],
        [5100, 700],
      ],
      80,
      { spin: -20 },
    ),
  ],
  parTimeSeconds: 25,
  minPlausibleTimeSeconds: 9.2,
};
