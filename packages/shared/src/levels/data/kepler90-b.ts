import {
  asKind,
  checkpoint,
  coins,
  drift,
  flare,
  geyser,
  patrol,
  prompt,
  rock,
  stream,
  wind,
} from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 b (1.3 g, gameplay value): the Milky Way finale, the hardest level. It combines
 * everything the player has learned in short, readable sections, each starting from a
 * checkpoint (the level start for the first):
 *   1. Debris streams above and below a lane, with a slow elevator in it.
 *   2. Timed geyser pairs and a moving rock.
 *   3. A flare zone with metal shelters and drifting rocks.
 *   4. A headwind through a sparse debris stream.
 * Then a calm final stretch to the warp gate. A warm, Sun-like star: the "mirror of our Solar
 * System". No weapons, no enemies.
 */
export const kepler90b: LevelDefinition = {
  id: 'kepler90-b',
  width: 8600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8350, width: 60 },
  coins: coins([
    [550, 680],
    [900, 560],
    [1270, 470],
    [1510, 470],
    [1990, 470],
    [2230, 470],
    [2800, 500],
    [3275, 720],
    [3750, 480],
    [4225, 720],
    [4900, 500],
    [5450, 560],
    [5725, 280],
    [6000, 560],
    [6550, 560],
    [7000, 500],
    [7550, 430],
    [8050, 500],
  ]),
  asteroids: [
    // 1. Streams above and below a lane, with a slow elevator.
    ...stream('u', [1150, 240], [2350, 240], 6, { radius: 32, dx: 60, speed: 45 }),
    ...stream('l', [1270, 745], [2230, 745], 5, { radius: 32, dx: 60, speed: 45 }),
    drift('v1', 1750, 340, 40, 0, 240, 90, 20),
    // 2. Geysers and a moving rock.
    patrol(
      'm1',
      40,
      [
        [3600, 300],
        [3900, 300],
      ],
      110,
      { spin: 20 },
    ),
    // 3. Shelters and drifting rocks.
    ...asKind(
      'metal',
      rock('s1', 5450, 240, 75, 4),
      rock('s2', 6000, 250, 70, -4),
      rock('s3', 6550, 240, 70, 5),
    ),
    drift('d1', 5725, 420, 40, 0, 220, 90, 15),
    drift('d2', 6275, 640, 40, 0, -220, 90, -15),
    // 4. A sparse stream in the headwind.
    drift('w1', 7450, 260, 32, 0, 140, 70, 20),
    drift('w2', 7650, 620, 32, 0, -140, 70, -20),
    drift('w3', 7850, 300, 32, 0, 140, 70, 20),
    rock('L1', 7650, 785, 40, 12),
    rock('t1', 7550, 130, 70, -6),
  ],
  hazards: [
    geyser('g1', 3150, 380, { period: 4.6, warn: 1.4, erupt: 1.4 }),
    geyser('g2', 3400, 380, { period: 4.6, warn: 1.4, erupt: 1.4, offset: 2.3 }),
    geyser('g3', 4100, 460, { period: 4.6, warn: 1.4, erupt: 1.4 }),
    geyser('g4', 4350, 460, { period: 4.6, warn: 1.4, erupt: 1.4, offset: 2.3 }),
    flare('f1', 5200, 6700, { period: 8, warn: 2.2, duration: 1.5 }),
    wind('headwind', 7250, 7950, -450, 0, { gust: { periodSeconds: 4.5, minFactor: 0.1 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 2800, 600),
    checkpoint('cp2', 4900, 600),
    checkpoint('cp3', 7000, 600),
  ],
  tutorialPrompts: [
    prompt(
      'finale',
      400,
      1100,
      'The Milky Way finale: everything you have learned, one step at a time',
    ),
  ],
  parTimeSeconds: 44,
  minPlausibleTimeSeconds: 13,
};
