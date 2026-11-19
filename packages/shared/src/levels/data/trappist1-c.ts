import { asKind, checkpoint, coins, drift, flare, patrol, prompt, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 c (1.09 g, estimated): flares again, now with shorter warnings and smaller
 * shelters, and some shelters that slide slowly along: follow the moving shade. Shelters are
 * metal rocks hanging high; touching one still crashes the ship, as on b.
 *   1. Warnings of 3 s; two fixed shelters with a slow sliding one between them.
 *   2. Warnings of 2.5 s; smaller shelters, a sliding one and a drifting rock below.
 *   3. Warnings of 2.2 s; small shelters, a sliding one and two drifting rocks.
 * The neighbouring planets hang huge in the sky. No weapons, no enemies.
 */
export const trappist1c: LevelDefinition = {
  id: 'trappist1-c',
  width: 8050,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7800, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 540],
    [1900, 560],
    [2250, 620],
    [2600, 560],
    [3000, 600],
    [3600, 540],
    [4150, 560],
    [4500, 640],
    [4900, 560],
    [5300, 600],
    [5900, 540],
    [6400, 560],
    [6750, 640],
    [7050, 560],
    [7550, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Two fixed shelters and a sliding one.
    ...asKind(
      'metal',
      rock('s1', 1900, 230, 85, 4),
      rock('s2', 2600, 230, 85, -4),
      rock('s3', 3150, 240, 80, 5),
      patrol(
        'ms1',
        70,
        [
          [2150, 250],
          [2450, 250],
        ],
        40,
      ),
    ),
    // 2. Smaller shelters, a sliding one, a drifting rock below.
    ...asKind(
      'metal',
      rock('s4', 4150, 240, 72, -5),
      rock('s5', 4900, 240, 70, 4),
      rock('s6', 5450, 250, 68, -4),
      patrol(
        'ms2',
        62,
        [
          [4400, 250],
          [4700, 250],
        ],
        45,
      ),
    ),
    drift('d1', 4520, 480, 40, 0, 250, 75, 15),
    // 3. Small shelters, a sliding one, two drifting rocks.
    ...asKind(
      'metal',
      rock('s7', 6400, 250, 64, 5),
      rock('s8', 7050, 250, 62, -5),
      patrol(
        'ms3',
        58,
        [
          [6600, 260],
          [6880, 260],
        ],
        50,
      ),
    ),
    drift('d2', 6550, 470, 38, 0, 260, 85, 20),
    drift('d3', 6920, 720, 38, 0, -260, 85, -20),
    rock('r2', 3550, 780, 40, -10),
  ],
  hazards: [
    flare('f1', 1700, 3300, { period: 10, warn: 3, duration: 1.3 }),
    flare('f2', 3950, 5650, { period: 9, warn: 2.5, duration: 1.4, offset: 3 }),
    flare('f3', 6250, 7350, { period: 8, warn: 2.2, duration: 1.5, offset: 4 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3650, 600),
    checkpoint('cp3', 5950, 600),
  ],
  tutorialPrompts: [
    prompt('slide', 1400, 2000, 'Shorter warnings, and some shelters slide: follow the shade'),
  ],
  parTimeSeconds: 36,
  minPlausibleTimeSeconds: 12.1,
};
