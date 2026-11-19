import {
  asKind,
  checkpoint,
  coins,
  dark,
  flare,
  patrol,
  prompt,
  rock,
  stream,
  well,
} from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 h (0.57 g, estimated): the icy outermost world and the TRAPPIST-1 finale. Very light
 * gravity makes the ship floaty; everything the system taught comes back. Four checkpoints.
 *   1. Ice streams in the dark.
 *   2. A last flare zone with small shelters over drifting ice.
 *   3. Pulsing wells on ice streams in deep dark.
 *   4. The darkest stretch: a gliding well and moving ice, then a calm run to the gate.
 * No weapons, no enemies.
 */
export const trappist1h: LevelDefinition = {
  id: 'trappist1-h',
  width: 9400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 9150, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1950, 450],
    [2400, 450],
    [2850, 450],
    [3470, 540],
    [3950, 560],
    [4400, 620],
    [4850, 560],
    [5575, 520],
    [6150, 470],
    [6600, 470],
    [7050, 470],
    [7600, 520],
    [8200, 700],
    [8700, 470],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Ice streams in the dark.
    ...asKind(
      'ice',
      ...stream('ia', [1800, 220], [3000, 220], 5, { radius: 30, dx: 110, speed: 50 }),
      ...stream('ib', [1850, 680], [3050, 680], 5, { radius: 30, dx: 110, speed: 50 }),
    ),
    // 2. A flare zone: small shelters over drifting ice.
    ...asKind(
      'metal',
      rock('s1', 3950, 230, 66, 4),
      rock('s2', 4550, 230, 64, -4),
      rock('s3', 5100, 240, 62, 5),
    ),
    ...asKind(
      'ice',
      patrol(
        'i1',
        34,
        [
          [4250, 500],
          [4250, 760],
        ],
        85,
        { spin: 12 },
      ),
      patrol(
        'i2',
        34,
        [
          [4800, 760],
          [4800, 500],
        ],
        85,
        { spin: -12 },
      ),
    ),
    // 3. Pulsing wells on ice streams.
    ...asKind(
      'ice',
      ...stream('ic', [6000, 250], [7100, 250], 5, { radius: 28, dx: 100, speed: 50 }),
      ...stream('id', [6050, 700], [7150, 700], 5, { radius: 28, dx: 100, speed: 50 }),
    ),
    // 4. The darkest stretch: moving ice around a gliding well.
    ...asKind(
      'ice',
      patrol(
        'i3',
        34,
        [
          [7950, 150],
          [7950, 420],
        ],
        85,
        { spin: 12 },
      ),
      patrol(
        'i4',
        34,
        [
          [8450, 480],
          [8450, 770],
        ],
        85,
        { spin: -12 },
      ),
    ),
  ],
  hazards: [
    dark('dark1', 1700, 3200, 0.8),
    flare('f1', 3750, 5300, { period: 8, warn: 2.2, duration: 1.5 }),
    dark('dark2', 5850, 7300, 0.85),
    well('well1', 6300, 250, 230, 400, { gust: { periodSeconds: 4, minFactor: 0.3 } }),
    well('well2', 6850, 700, 230, 400, {
      gust: { periodSeconds: 4, minFactor: 0.3, phase: 0.5 },
    }),
    dark('dark3', 7900, 8800, 0.9),
    well('well3', 8200, 360, 230, 380, { move: { dx: 0, dy: 220, periodSeconds: 12 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3470, 560),
    checkpoint('cp3', 5575, 520),
    checkpoint('cp4', 7600, 520),
  ],
  tutorialPrompts: [
    prompt('ice', 1400, 1950, 'The icy edge of the system: very light gravity, so ease off'),
  ],
  parTimeSeconds: 46,
  minPlausibleTimeSeconds: 14,
};
