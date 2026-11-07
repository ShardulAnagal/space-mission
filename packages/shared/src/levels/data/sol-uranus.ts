import { asKind, coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Uranus (level 5): a tilted world. Most hazards (icy chunks) move on diagonal paths, echoing
 * the planet's 98° axial tilt: a diagonal sweeper, a crossing "X" of two patrols, a looping
 * triangle, and a final crossing pair at different speeds, all in a cold blue-green haze.
 */
export const uranus: LevelDefinition = {
  id: 'sol-uranus',
  width: 6800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6550, width: 60 },
  coins: coins([
    [550, 650],
    [850, 450],
    [1300, 250],
    [1500, 750],
    [1900, 560],
    [2150, 450],
    [2600, 450],
    [3100, 350],
    [3400, 370],
    [3750, 700],
    [4300, 420],
    [5000, 200],
    [5000, 720],
    [5800, 425],
    [6250, 500],
  ]),
  asteroids: [
    ...asKind(
      'ice',
      patrol(
        'a1',
        50,
        [
          [1100, 150],
          [1500, 650],
        ],
        150,
        { spin: 25 },
      ),
    ),
    rock('a2', 1900, 300, 90, -8),
    ...asKind(
      'ice',
      patrol(
        'a3',
        50,
        [
          [2300, 700],
          [2700, 200],
        ],
        160,
        { spin: -30 },
      ),
    ),
    ...asKind(
      'ice',
      patrol(
        'a4',
        45,
        [
          [2500, 200],
          [2900, 700],
        ],
        160,
        { spin: 35 },
      ),
    ),
    rock('a5', 3400, 620, 100, 6),
    rock('a6', 3400, 150, 70, -10),
    ...asKind(
      'ice',
      patrol(
        'a7',
        45,
        [
          [4100, 250],
          [4500, 550],
          [3950, 620],
        ],
        170,
        { spin: 40, mode: 'loop' },
      ),
    ),
    rock('a8', 5000, 450, 110, -5),
    ...asKind(
      'ice',
      patrol(
        'a9',
        50,
        [
          [5600, 150],
          [6000, 700],
        ],
        190,
        { spin: 30 },
      ),
    ),
    ...asKind(
      'ice',
      patrol(
        'a10',
        45,
        [
          [6000, 150],
          [5600, 700],
        ],
        150,
        { spin: -35 },
      ),
    ),
  ],
  parTimeSeconds: 32,
  minPlausibleTimeSeconds: 10.1,
};
