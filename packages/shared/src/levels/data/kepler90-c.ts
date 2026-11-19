import { checkpoint, coins, dust, patrol, prompt, rock, stream, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 c (1.28 g, estimated): the mirror of our Solar System begins with a remix of it.
 * A small rocky world close to a Sun-like star: dust storms like Mars, winds like Neptune and
 * diagonal movers like Uranus, now together.
 *   1. A dust storm with two rocks crossing diagonally.
 *   2. A gusty headwind over a diagonal debris stream.
 *   3. A windy dust storm with diagonal movers and low rocks.
 * No weapons, no enemies.
 */
export const kepler90c: LevelDefinition = {
  id: 'kepler90-c',
  width: 8400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8150, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1900, 450],
    [2350, 300],
    [2800, 520],
    [3350, 560],
    [3800, 600],
    [4250, 380],
    [4700, 600],
    [5300, 520],
    [5800, 450],
    [6250, 600],
    [6700, 400],
    [7150, 520],
    [7600, 520],
    [7950, 520],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. A dust storm with two rocks crossing diagonally.
    patrol(
      'm1',
      36,
      [
        [2000, 200],
        [2650, 650],
      ],
      70,
      { spin: 12 },
    ),
    patrol(
      'm2',
      36,
      [
        [2500, 720],
        [3000, 250],
      ],
      70,
      { spin: -12 },
    ),
    rock('l1', 2250, 785, 40, 8),
    patrol(
      'm5',
      32,
      [
        [1900, 600],
        [2300, 300],
      ],
      80,
      { spin: 10 },
    ),
    patrol(
      'm6',
      32,
      [
        [2700, 160],
        [3000, 520],
      ],
      80,
      { spin: -10 },
    ),
    // 2. A gusty headwind over a diagonal stream.
    ...stream('d', [3700, 180], [4900, 720], 6, { radius: 30, dx: 110, speed: 65 }),
    // 3. A windy dust storm, diagonal movers, low rocks.
    patrol(
      'm3',
      36,
      [
        [5800, 150],
        [6400, 600],
      ],
      85,
      { spin: 12 },
    ),
    patrol(
      'm4',
      36,
      [
        [6500, 720],
        [7100, 250],
      ],
      85,
      { spin: -12 },
    ),
    rock('l2', 6000, 785, 40, -8),
    rock('g1', 6650, 250, 70, 6),
    rock('g2', 6650, 700, 60, -6),

    rock('l3', 6900, 785, 40, 8),
    ...stream('hi', [3750, 760], [4850, 760], 4, { radius: 26, dx: 100, speed: 60 }),
    ...stream('e', [7450, 180], [7450, 760], 3, { radius: 28, dy: 60, dx: 0, speed: 30 }),
  ],
  hazards: [
    dust('dust1', 1700, 3100, 0.65),
    wind('wind2', 3600, 5000, -260, 0, { gust: { periodSeconds: 5, minFactor: 0.3 } }),
    dust('dust3', 5600, 7300, 0.7, { push: { x: -200, y: 0 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3350, 560),
    checkpoint('cp3', 5300, 520),
  ],
  tutorialPrompts: [
    prompt('mirror', 1400, 1950, 'A mirror of our Solar System: dust, wind and diagonal rocks'),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 12.7,
};
