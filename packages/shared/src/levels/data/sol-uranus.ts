import { asKind, checkpoint, coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Uranus (level 5, medium): a tilted world. Icy chunks move on slow diagonal paths, echoing the
 * planet's 98° axial tilt: one diagonal sweeper, a crossing "X" of two patrols, a looping
 * triangle and a final diagonal, with static rocks and low chunks in between. Every mover is
 * slow enough to watch once and then slip past. Uranus has no surface: the floor is a glowing
 * cloud deck, under a cold blue-green haze.
 *
 * Sections: warm-up → checkpoint → sweeper, rock → checkpoint → the X and a gap → checkpoint →
 * loop, big rock, final diagonal → the gate.
 */
export const uranus: LevelDefinition = {
  id: 'sol-uranus',
  width: 6800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6550, width: 60 },
  coins: coins([
    [550, 650],
    [850, 480],
    [1150, 450],
    [1450, 720],
    [1950, 500],
    [2200, 620],
    [2650, 500],
    [3450, 420],
    [3700, 390],
    [4150, 500],
    [4300, 350],
    [5150, 250],
    [5450, 620],
    [5900, 700],
    [6300, 450],
  ]),
  asteroids: [
    ...asKind(
      'ice',
      patrol(
        'a1',
        50,
        [
          [1250, 150],
          [1550, 550],
        ],
        100,
        { spin: 25 },
      ),
    ),
    rock('a2', 1950, 280, 85, -8),
    ...asKind('ice', rock('L1', 2200, 780, 45, 15)),
    ...asKind(
      'ice',
      patrol(
        'a3',
        50,
        [
          [2950, 700],
          [3250, 250],
        ],
        100,
        { spin: -30 },
      ),
      patrol(
        'a4',
        45,
        [
          [3100, 250],
          [3400, 700],
        ],
        90,
        { spin: 35 },
      ),
    ),
    rock('a5', 3700, 640, 90, 6),
    rock('a6', 3700, 160, 65, -10),
    ...asKind(
      'ice',
      patrol(
        'a7',
        45,
        [
          [4550, 250],
          [4850, 550],
          [4400, 620],
        ],
        110,
        { spin: 40, mode: 'loop' },
      ),
    ),
    rock('a8', 5150, 450, 100, -5),
    ...asKind('ice', rock('L2', 5450, 785, 40, -15)),
    ...asKind(
      'ice',
      patrol(
        'a9',
        50,
        [
          [5750, 150],
          [6100, 650],
        ],
        110,
        { spin: 30 },
      ),
    ),
  ],
  checkpoints: [
    checkpoint('cp1', 900, 650),
    checkpoint('cp2', 2650, 650),
    checkpoint('cp3', 4150, 650),
  ],
  parTimeSeconds: 32,
  minPlausibleTimeSeconds: 10.1,
};
