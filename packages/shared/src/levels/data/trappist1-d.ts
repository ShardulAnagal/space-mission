import { asKind, checkpoint, coins, flare, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 d (0.62 g, estimated): flares and debris streams in light gravity. The ship floats
 * high easily, but the shade is down low under the shelters, where the streams drift: wait under
 * a shelter while a gap in the stream comes round.
 *   1. A slow stream low down under three shelters.
 *   2. Two streams crossing in an X between the shelters.
 *   3. Short warnings, small shelters and a faster stream through the middle.
 * The neighbouring planets hang huge in the sky. No weapons, no enemies.
 */
export const trappist1d: LevelDefinition = {
  id: 'trappist1-d',
  width: 8150,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7900, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 540],
    [1900, 480],
    [2250, 520],
    [2600, 480],
    [3000, 520],
    [3650, 520],
    [4200, 480],
    [4550, 450],
    [4900, 480],
    [5250, 450],
    [5950, 540],
    [6500, 520],
    [6850, 330],
    [7200, 520],
    [7650, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. A slow stream low down under three shelters.
    ...asKind(
      'metal',
      rock('s1', 1900, 220, 80, 4),
      rock('s2', 2600, 220, 80, -4),
      rock('s3', 3200, 230, 78, 5),
    ),
    ...stream('a', [1800, 680], [3200, 680], 6, { radius: 30, dx: 70, speed: 40 }),
    // 2. Two streams crossing in an X.
    ...asKind(
      'metal',
      rock('s4', 4200, 220, 72, -5),
      rock('s5', 4900, 220, 70, 4),
      rock('s6', 5500, 230, 70, -4),
    ),
    ...stream('x', [4000, 360], [5500, 760], 5, { radius: 28, dx: 70, speed: 40 }),
    ...stream('y', [4000, 760], [5500, 360], 5, { radius: 28, dx: 70, speed: 40 }),
    // 3. Small shelters, a faster stream through the middle.
    ...asKind('metal', rock('s7', 6500, 230, 64, 5), rock('s8', 7200, 230, 62, -5)),
    ...stream('m', [6350, 470], [7400, 470], 5, { radius: 28, dx: 120, speed: 45 }),
  ],
  hazards: [
    flare('f1', 1700, 3350, { period: 10, warn: 3, duration: 1.3 }),
    flare('f2', 4000, 5650, { period: 9, warn: 2.4, duration: 1.4, offset: 3 }),
    flare('f3', 6300, 7450, { period: 8, warn: 2.1, duration: 1.5, offset: 4 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3700, 600),
    checkpoint('cp3', 6000, 600),
  ],
  tutorialPrompts: [
    prompt('low', 1400, 2000, 'Light gravity: easy to float, but the shade is low, by the stream'),
  ],
  parTimeSeconds: 35,
  minPlausibleTimeSeconds: 12.3,
};
