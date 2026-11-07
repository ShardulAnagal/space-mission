import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 b (1.1 g): star flares. Fast rocks sweep sideways along fixed lanes; the gaps
 * between lanes are always safe, and the riskier coins sit on the lanes. Then a rock gate, a
 * square loop, a second flare field, a static field and three fast vertical sweepers.
 */
export const trappist1b: LevelDefinition = {
  id: 'trappist1-b',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [500, 650],
    [800, 500],
    [1100, 325],
    [1300, 575],
    [1500, 325],
    [1650, 575],
    [2200, 480],
    [2950, 425],
    [3400, 700],
    [3800, 450],
    [4100, 450],
    [4400, 450],
    [5000, 450],
    [5300, 330],
    [5600, 540],
    [5900, 380],
    [6575, 420],
    [6925, 420],
    [7350, 500],
  ]),
  asteroids: [
    // Flare lanes (safe gaps at y ≈ 325 and y ≈ 575).
    patrol(
      'f1',
      45,
      [
        [900, 200],
        [1700, 200],
      ],
      320,
      { spin: 40 },
    ),
    patrol(
      'f2',
      45,
      [
        [1700, 450],
        [900, 450],
      ],
      300,
      { spin: -40 },
    ),
    patrol(
      'f3',
      45,
      [
        [900, 700],
        [1700, 700],
      ],
      280,
      { spin: 40 },
    ),
    rock('g1', 2200, 250, 100, 6),
    rock('g2', 2200, 700, 90, -6),
    patrol(
      'sq',
      50,
      [
        [2700, 200],
        [3200, 200],
        [3200, 650],
        [2700, 650],
      ],
      300,
      {
        spin: 45,
        mode: 'loop',
      },
    ),
    // Second flare field (safe lane at y ≈ 450).
    patrol(
      'f4',
      50,
      [
        [3600, 300],
        [4600, 300],
      ],
      360,
      { spin: -45 },
    ),
    patrol(
      'f5',
      50,
      [
        [4600, 600],
        [3600, 600],
      ],
      360,
      { spin: 45 },
    ),
    // Static field.
    rock('s1', 5000, 200, 90, 8),
    rock('s2', 5300, 600, 100, -8),
    rock('s3', 5600, 280, 90, 10),
    rock('s4', 5900, 650, 90, -10),
    // Vertical sweepers.
    patrol(
      'v1',
      50,
      [
        [6400, 120],
        [6400, 720],
      ],
      360,
      { spin: 50 },
    ),
    patrol(
      'v2',
      50,
      [
        [6750, 720],
        [6750, 120],
      ],
      360,
      { spin: -50 },
    ),
    patrol(
      'v3',
      45,
      [
        [7100, 120],
        [7100, 720],
      ],
      400,
      { spin: 55 },
    ),
  ],
  parTimeSeconds: 36,
  minPlausibleTimeSeconds: 13.0,
};
