import { checkpoint, coins, patrol, prompt, rock, stream, well, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri d, Lipperhey (2.0 g, gameplay value: the real estimate is far too heavy to fly):
 * the 55 Cancri finale. New: pulsing wells, whose pull swells and fades (the ring and swirl
 * brighten as it swells). Everything else the system taught comes back under heavy gravity.
 *   1. One pulsing well around a rock: pass underneath while it fades.
 *   2. Two pulsing wells taking turns, high and low, in a gusty headwind.
 *   3. A gliding well between moving rocks and a debris stream.
 *   4. The finale: a downdraft, two pulsing wells and moving rocks together.
 * Four checkpoints. A gas giant: cloud-deck floor. No weapons, no enemies.
 */
export const cancri55d: LevelDefinition = {
  id: '55cnc-d',
  width: 8800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8550, width: 60 },
  coins: coins([
    [550, 690],
    [900, 600],
    [1200, 620],
    [1700, 700],
    [2050, 720],
    [2400, 700],
    [2700, 560],
    [3300, 560],
    [3650, 430],
    [3950, 330],
    [4350, 440],
    [4800, 450],
    [5150, 700],
    [5650, 200],
    [6000, 450],
    [6500, 520],
    [6900, 480],
    [7400, 300],
    [7900, 450],
    [8300, 500],
  ]),
  asteroids: [
    rock('L1', 1000, 785, 40, 10),
    // 1. One pulsing well around a rock, with a calm lane underneath.
    rock('w1', 1900, 330, 55, 8),
    // 2. Two pulsing wells taking turns, in a gusty headwind.
    rock('w2', 3300, 220, 50, -8),
    rock('w3', 3950, 650, 50, 8),
    patrol(
      'm2',
      32,
      [
        [3650, 120],
        [3650, 320],
      ],
      60,
      { spin: -12 },
    ),
    patrol(
      'm3',
      32,
      [
        [4300, 600],
        [4300, 790],
      ],
      60,
      { spin: 12 },
    ),
    // 3. A gliding well between moving rocks and a debris stream.
    ...stream('s', [5100, 120], [5700, 120], 3, { radius: 28, dx: 70, speed: 45 }),
    patrol(
      'm4',
      34,
      [
        [5150, 380],
        [5150, 600],
      ],
      60,
      { spin: 12 },
    ),
    patrol(
      'm5',
      34,
      [
        [5700, 380],
        [5700, 650],
      ],
      60,
      { spin: -12 },
    ),
    // 4. The finale: downdraft, two pulsing wells, moving rocks.
    rock('w4', 6700, 250, 50, 8),
    rock('w5', 7400, 620, 50, -8),
    patrol(
      'm6',
      32,
      [
        [7050, 120],
        [7050, 380],
      ],
      60,
      { spin: 12 },
    ),
    patrol(
      'm7',
      32,
      [
        [7750, 560],
        [7750, 790],
      ],
      60,
      { spin: -12 },
    ),
    ...stream('e', [8100, 180], [8100, 760], 3, { radius: 28, dy: 60, dx: 0, speed: 35 }),
  ],
  hazards: [
    // Pulsing: the pull swings between minFactor and full strength.
    well('well1', 1900, 330, 260, 400, { gust: { periodSeconds: 4, minFactor: 0.3 } }),
    wind('wind2', 3000, 4400, -260, 0, { gust: { periodSeconds: 5, minFactor: 0.3 } }),
    well('well2', 3300, 220, 220, 400, { gust: { periodSeconds: 4, minFactor: 0.3 } }),
    well('well3', 3950, 650, 220, 400, {
      gust: { periodSeconds: 4, minFactor: 0.3, phase: 0.5 },
    }),
    well('well4', 5400, 300, 240, 420, { move: { dx: 0, dy: 260, periodSeconds: 12 } }),
    wind('wind4', 6300, 7900, 0, 200),
    well('well5', 6700, 250, 230, 420, { gust: { periodSeconds: 4.5, minFactor: 0.3 } }),
    well('well6', 7400, 620, 230, 420, {
      gust: { periodSeconds: 4.5, minFactor: 0.3, phase: 0.5 },
    }),
  ],
  checkpoints: [
    checkpoint('cp1', 1350, 650),
    checkpoint('cp2', 2600, 560),
    checkpoint('cp3', 4800, 450),
    checkpoint('cp4', 5950, 450),
  ],
  tutorialPrompts: [
    prompt('pulse', 1350, 1700, 'Pulsing wells swell and fade: pass while the swirl dims'),
  ],
  parTimeSeconds: 47,
  minPlausibleTimeSeconds: 12.7,
};
