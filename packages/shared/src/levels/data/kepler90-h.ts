import {
  asKind,
  checkpoint,
  coins,
  dark,
  drift,
  dust,
  flare,
  patrol,
  prompt,
  rock,
  stream,
  well,
  wind,
} from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 h (1.6 g, estimated): the Milky Way grand finale and the hardest level of the galaxy.
 * A Jupiter-sized giant at Earth's distance from a Sun-like star: everything the journey taught,
 * hard but fair, with a checkpoint before each section and a calm last stretch to the warp gate.
 *   1. The Solar System: a windy dust storm with diagonal movers.
 *   2. TRAPPIST-1's day side: flares with shelters over a drifting stream.
 *   3. The night side and 55 Cancri: pulsing wells on streams in the dark.
 *   4. HR 8799 and everything: a downdraft, a gliding well and crossing streams.
 *   Then a calm run to the gate.
 * No weapons, no enemies.
 */
export const kepler90h: LevelDefinition = {
  id: 'kepler90-h',
  width: 9500,
  start: DEFAULT_LEVEL_START,
  finish: { x: 9250, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 450],
    [2350, 330],
    [2800, 560],
    [3150, 540],
    [3650, 560],
    [4050, 600],
    [4450, 560],
    [4950, 500],
    [5600, 470],
    [6100, 470],
    [6850, 470],
    [7500, 450],
    [8000, 450],
    [8500, 500],
    [8900, 520],
    [9100, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. A windy dust storm with diagonal movers.
    patrol(
      'm1',
      36,
      [
        [1950, 180],
        [2550, 620],
      ],
      75,
      { spin: 12 },
    ),
    patrol(
      'm2',
      36,
      [
        [2400, 740],
        [2900, 260],
      ],
      75,
      { spin: -12 },
    ),
    // 2. Flares with shelters over a drifting stream.
    ...asKind(
      'metal',
      rock('s1', 3650, 230, 74, 4),
      rock('s2', 4250, 230, 70, -4),
      rock('s3', 4700, 240, 66, 5),
    ),
    ...stream('fs', [3550, 740], [4750, 740], 5, { radius: 28, dx: 110, speed: 55 }),
    drift('d1', 3950, 470, 36, 0, 220, 80, 15),
    // 3. Pulsing wells on streams in the dark.
    ...stream('h', [5450, 220], [6550, 220], 5, { radius: 28, dx: 110, speed: 55 }),
    ...stream('l', [5500, 720], [6600, 720], 5, { radius: 28, dx: 110, speed: 55 }),
    // 4. A downdraft, a gliding well, crossing streams.
    ...stream('x', [7250, 180], [8350, 700], 5, { radius: 28, dx: 100, speed: 55 }),
    ...stream('y', [7250, 700], [8350, 180], 5, { radius: 28, dx: 100, speed: 55 }),
    patrol(
      'm3',
      34,
      [
        [7800, 120],
        [7800, 330],
      ],
      75,
      { spin: 12 },
    ),
  ],
  hazards: [
    dust('dust1', 1700, 2900, 0.6, { push: { x: -170, y: 0 } }),
    flare('f1', 3400, 4800, { period: 8, warn: 2.2, duration: 1.5 }),
    dark('dark3', 5350, 6700, 0.85),
    well('well1', 5800, 220, 230, 420, { gust: { periodSeconds: 4, minFactor: 0.3 } }),
    well('well2', 6300, 720, 230, 420, {
      gust: { periodSeconds: 4, minFactor: 0.3, phase: 0.5 },
    }),
    wind('wind4', 7200, 8500, 0, 200),
    well('well3', 7800, 440, 230, 400, { move: { dx: 0, dy: 160, periodSeconds: 12 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3150, 560),
    checkpoint('cp3', 5075, 500),
    checkpoint('cp4', 6950, 470),
  ],
  tutorialPrompts: [
    prompt(
      'finale',
      1400,
      1950,
      'The Milky Way finale: everything you have learned, one at a time',
    ),
    prompt('calm', 8550, 9100, 'Well flown, pilot. The warp gate is ahead'),
  ],
  parTimeSeconds: 47,
  minPlausibleTimeSeconds: 14.2,
};
