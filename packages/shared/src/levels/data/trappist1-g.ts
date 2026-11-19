import {
  asKind,
  checkpoint,
  coins,
  dark,
  drift,
  flare,
  patrol,
  prompt,
  rock,
  stream,
  well,
} from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 g (1.04 g, estimated): flares and darkness take turns. g is the largest of the
 * seven worlds; its day side flares, its night side is dark, and its neighbours' pull makes
 * wells. Four checkpoints, one before each section.
 *   1. A flare zone with metal shelters and a drifting rock.
 *   2. A dark stretch: a well on a debris stream, another stream below.
 *   3. Flares again, shorter warnings, a drifting rock under the shelters.
 *   4. The darkest stretch: two wells, moving rocks and debris.
 * No weapons, no enemies.
 */
export const trappist1g: LevelDefinition = {
  id: 'trappist1-g',
  width: 9300,
  start: DEFAULT_LEVEL_START,
  finish: { x: 9050, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1950, 560],
    [2600, 560],
    [3200, 520],
    [3750, 520],
    [4200, 530],
    [4650, 520],
    [5250, 560],
    [5600, 560],
    [6250, 560],
    [6950, 520],
    [7550, 470],
    [7900, 470],
    [8250, 420],
    [8800, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Flares with metal shelters.
    ...asKind('metal', rock('s1', 1950, 230, 80, 4), rock('s2', 2600, 230, 78, -4)),
    drift('d1', 2280, 480, 38, 0, 240, 70, 15),
    // 2. Dark: a well on a debris stream, another stream below.
    ...stream('a', [3600, 300], [4800, 300], 5, { radius: 30, dx: 100, speed: 55 }),
    ...stream('b', [3650, 760], [4850, 760], 5, { radius: 28, dx: 100, speed: 45 }),
    // 3. Flares again, shorter warnings.
    ...asKind('metal', rock('s3', 5600, 240, 70, 5), rock('s4', 6250, 240, 68, -5)),
    drift('d2', 5920, 470, 38, 0, 260, 80, -15),
    // 4. The darkest stretch: two wells, moving rocks and debris.
    rock('w2', 7550, 220, 48, 8),
    rock('w3', 8250, 650, 48, -8),
    patrol(
      'm1',
      34,
      [
        [7900, 330],
        [7900, 600],
      ],
      75,
      { spin: 12 },
    ),
    ...stream('t', [7400, 790], [8100, 790], 4, { radius: 26, dx: 100, speed: 55 }),
    ...stream('e', [8650, 160], [8650, 760], 3, { radius: 28, dy: 60, dx: 0, speed: 30 }),
  ],
  hazards: [
    flare('f1', 1700, 2900, { period: 9, warn: 2.6, duration: 1.4 }),
    dark('dark1', 3450, 4950, 0.8),
    well('well1', 4200, 300, 260, 380),
    flare('f2', 5500, 6600, { period: 8, warn: 2.2, duration: 1.5, offset: 3 }),
    dark('dark2', 7300, 8800, 0.85),
    well('well2', 7550, 220, 230, 400),
    well('well3', 8250, 650, 230, 400),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3175, 520),
    checkpoint('cp3', 5225, 560),
    checkpoint('cp4', 6950, 520),
  ],
  tutorialPrompts: [
    prompt('turns', 1400, 1950, 'Day side, night side: flares and darkness take turns'),
  ],
  parTimeSeconds: 45,
  minPlausibleTimeSeconds: 13.9,
};
