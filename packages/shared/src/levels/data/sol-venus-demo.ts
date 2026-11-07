import { coins, patrol, prompt, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Venus (training 2): teaches dodging. Two big static rocks with wide routes around them,
 * then one slow vertical and one slow horizontal patrol.
 */
export const venusDemo: LevelDefinition = {
  id: 'sol-venus-demo',
  width: 3800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 3550, width: 60 },
  coins: coins([
    [550, 680],
    [800, 560],
    [1000, 250],
    [1000, 700],
    [1300, 420],
    [1600, 450],
    [1950, 520],
    [2550, 420],
    [2975, 680],
    [3350, 500],
  ]),
  asteroids: [
    rock('a1', 1000, 470, 70, 10),
    rock('a2', 1600, 690, 75, -12),
    patrol(
      'a3',
      55,
      [
        [2250, 180],
        [2250, 600],
      ],
      90,
      { spin: 20 },
    ),
    patrol(
      'a4',
      50,
      [
        [2800, 420],
        [3150, 420],
      ],
      80,
      { spin: -25 },
    ),
  ],
  parTimeSeconds: 18,
  minPlausibleTimeSeconds: 5.4,
  tutorialPrompts: [
    prompt('danger', 0, 1350, 'Asteroids destroy your ship – steer around them'),
    prompt('moving', 1900, 2750, 'Some asteroids move. Watch their path, then go'),
    prompt('finish', 2750, 3800, 'Grab the coins, then fly through the gate'),
  ],
};
