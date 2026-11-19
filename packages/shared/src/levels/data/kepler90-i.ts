import {
  asKind,
  checkpoint,
  coins,
  drift,
  dust,
  flare,
  patrol,
  prompt,
  rock,
  stream,
} from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 i (1.32 g, estimated): a sizzling hot, rocky world (NASA: hotter than 800 °F, on par
 * with Mercury) found by machine learning. Heat close to the star: flares and dust storms.
 *   1. Flares with metal shelters.
 *   2. A thick dust storm with diagonal movers.
 *   3. Flares inside a thinner dust storm: short warnings, small shelters, drifting rocks.
 * No weapons, no enemies.
 */
export const kepler90i: LevelDefinition = {
  id: 'kepler90-i',
  width: 8400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8150, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 560],
    [2250, 600],
    [2600, 560],
    [3100, 560],
    [3575, 560],
    [3950, 450],
    [4400, 600],
    [4850, 380],
    [5475, 520],
    [5800, 560],
    [6450, 560],
    [6800, 620],
    [7100, 560],
    [7850, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. Flares with metal shelters.
    ...asKind(
      'metal',
      rock('s1', 1900, 230, 78, 4),
      rock('s2', 2600, 230, 76, -4),
      rock('s3', 3150, 240, 74, 5),
    ),
    drift('d1', 2250, 480, 38, 0, 240, 70, 15),
    // 2. A thick dust storm with diagonal movers.
    patrol(
      'm1',
      36,
      [
        [3900, 180],
        [4500, 620],
      ],
      80,
      { spin: 12 },
    ),
    patrol(
      'm2',
      36,
      [
        [4300, 720],
        [4900, 250],
      ],
      80,
      { spin: -12 },
    ),
    rock('l1', 4150, 785, 40, 8),
    ...stream('ds', [4000, 120], [5000, 120], 4, { radius: 26, dx: 110, speed: 45 }),
    rock('g1', 4700, 260, 60, 6),
    rock('g2', 4700, 690, 55, -6),
    // 3. Flares in thin dust: small shelters, drifting rocks.
    ...asKind(
      'metal',
      rock('s4', 5800, 240, 66, -5),
      rock('s5', 6450, 240, 64, 4),
      rock('s6', 7100, 250, 62, -4),
    ),
    drift('d2', 6120, 470, 36, 0, 260, 85, 20),
    drift('d3', 6780, 730, 36, 0, -260, 85, -20),
  ],
  hazards: [
    flare('f1', 1700, 3300, { period: 9, warn: 2.6, duration: 1.4 }),
    dust('dust2', 3850, 5200, 0.75),
    flare('f2', 5750, 7400, { period: 8, warn: 2.1, duration: 1.5, offset: 3 }),
    dust('dust3', 5750, 7400, 0.45),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3575, 560),
    checkpoint('cp3', 5475, 520),
  ],
  tutorialPrompts: [
    prompt('heat', 1400, 1950, 'A hot world close to its star: flares, then dust storms'),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 12.7,
};
