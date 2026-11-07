import { checkpoint, coins, patrol, prompt, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Venus (training 2): teaches dodging under thick yellow clouds, in three steps: one big static
 * asteroid, then two slow movers, then a gap guarded by a moving rock that must be timed.
 * A crash restarts from the last checkpoint, so it can't go badly wrong.
 */
export const venusDemo: LevelDefinition = {
  id: 'sol-venus-demo',
  width: 4400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 4150, width: 60 },
  coins: coins([
    [600, 690],
    [850, 560],
    [1150, 320],
    [1450, 450],
    [1750, 560],
    [2200, 600],
    [2500, 650],
    [2850, 450],
    [3350, 447],
    [3800, 520],
  ]),
  asteroids: [
    // Step 1: one static rock.
    rock('a1', 1150, 560, 85, 10),
    // Step 2: slow movers.
    patrol(
      'a2',
      55,
      [
        [2050, 200],
        [2050, 650],
      ],
      80,
      { spin: 20 },
    ),
    patrol(
      'a3',
      50,
      [
        [2350, 400],
        [2650, 400],
      ],
      70,
      { spin: -25 },
    ),
    // Step 3: a gap between two rocks, with a mover sweeping just behind it.
    rock('a4', 3350, 170, 140, 6),
    rock('a5', 3350, 700, 115, -6),
    patrol(
      'a6',
      45,
      [
        [3550, 330],
        [3550, 560],
      ],
      90,
      { spin: 30 },
    ),
  ],
  parTimeSeconds: 17,
  minPlausibleTimeSeconds: 6.3,
  tutorialPrompts: [
    prompt('danger', 300, 1450, 'Asteroids destroy your ship. Fly over this one'),
    prompt('moving', 1700, 2750, 'These asteroids move. Watch their path, then slip past'),
    prompt('gap', 2900, 3650, 'Time it: let the moving rock pass, then fly through the gap'),
    prompt('finish', 3650, 4400, 'Nearly there. Head for the warp gate'),
  ],
  checkpoints: [
    checkpoint('cp1', 1600, 700),
    checkpoint('cp2', 2850, 700),
    checkpoint('cp3', 3800, 700),
  ],
};
