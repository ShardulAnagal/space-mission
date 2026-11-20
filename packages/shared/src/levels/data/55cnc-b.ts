import { checkpoint, coins, hint, patrol, prompt, rock, stream, well } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri b, Galileo (1.3 g, gameplay value): the first gravity wells. A well is a ring with a
 * swirl inside that pulls the ship towards its centre (never hard enough to hold it). Each well
 * here is wrapped around a rock, so the pull matters: drift too close and it drags you in.
 * Taught one step at a time, in open space:
 *   1. One well high in the sky, with a wide, calm lane underneath it.
 *   2. Two wells, one high and one low: slip through the gap between their rings.
 *   3. One well that glides slowly up and down between two rocks: watch it, then pass.
 * A one-time hint explains wells the first time one appears. A gas giant: cloud-deck floor.
 * No weapons, no enemies.
 */
export const cancri55b: LevelDefinition = {
  id: '55cnc-b',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [550, 690],
    [900, 600],
    [1250, 620],
    [1800, 700],
    [2150, 700],
    [2500, 700],
    [2900, 560],
    [3350, 620],
    [3800, 430],
    [4250, 300],
    [4700, 450],
    [5150, 450],
    [5650, 700],
    [6100, 450],
    [6500, 450],
    [6900, 520],
    [7200, 500],
  ]),
  asteroids: [
    rock('L1', 1050, 785, 40, 10),
    ...stream('s', [900, 250], [1300, 250], 3, { radius: 28, dx: 60, speed: 35 }),
    // 1. One well around a rock, high in the sky; the lane underneath is wide and calm.
    rock('w1', 2150, 300, 55, 8),
    ...stream('a', [1750, 90], [2550, 90], 3, { radius: 26, dx: 60, speed: 30 }),
    // 2. Two wells, one high and one low, with a gap between their rings.
    rock('w2', 3500, 250, 50, -8),
    rock('w3', 4150, 640, 50, 8),
    patrol(
      'm1',
      34,
      [
        [3800, 120],
        [3800, 320],
      ],
      70,
      { spin: 15 },
    ),
    patrol(
      'm5',
      34,
      [
        [3820, 600],
        [3820, 780],
      ],
      70,
      { spin: -15 },
    ),
    // Before the wells: a slow rock sweeping the middle of the sky.
    patrol(
      'm3',
      36,
      [
        [3150, 380],
        [3150, 720],
      ],
      70,
      { spin: 12 },
    ),
    ...stream('b', [4600, 150], [4600, 700], 3, { radius: 30, dy: 60, dx: 0, speed: 30 }),
    // 3. A gliding well between two rocks.
    rock('g1', 5650, 110, 60, -6),
    rock('g2', 5650, 790, 40, 6),
    patrol(
      'm2',
      34,
      [
        [6250, 250],
        [6250, 650],
      ],
      75,
      { spin: -15 },
    ),
    patrol(
      'm4',
      32,
      [
        [5950, 160],
        [5950, 420],
      ],
      65,
      { spin: 12 },
    ),
    ...stream('e', [6600, 200], [7000, 700], 3, { radius: 28, dx: 50, speed: 35 }),
  ],
  hazards: [
    well('well1', 2150, 300, 250, 340),
    well('well2', 3500, 250, 260, 380),
    well('well3', 4150, 640, 260, 380),
    well('well4', 5650, 300, 250, 380, { move: { dx: 0, dy: 280, periodSeconds: 12 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1450, 650),
    checkpoint('cp2', 2950, 560),
    checkpoint('cp3', 5000, 450),
  ],
  tutorialPrompts: [
    hint('wells', 1450, 2000, 'Gravity wells pull you towards their centre: steer away from it'),
    prompt('wells2', 2950, 3350, 'Two wells: slip through the gap between their rings'),
    prompt('wells3', 5000, 5450, 'This well drifts up and down: watch it, then pass'),
  ],
  parTimeSeconds: 37,
  minPlausibleTimeSeconds: 11,
};
