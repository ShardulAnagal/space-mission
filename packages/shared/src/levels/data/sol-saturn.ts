import { asKind, coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Saturn (level 4): ring debris. Bands of small icy fragments cross the level with clear lanes
 * through them: a still band with one gap, two slowly drifting bands either side of a safe
 * middle lane, a tilted band, and finally two fast drifting chunks. Saturn and its rings hang
 * in the sky.
 */
export const saturn: LevelDefinition = {
  id: 'sol-saturn',
  width: 6600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6350, width: 60 },
  coins: coins([
    [600, 650],
    [900, 500],
    [1380, 250],
    [1380, 640],
    [1800, 440],
    [2220, 250],
    [2220, 640],
    [2550, 380],
    [3000, 440],
    [3300, 440],
    [3600, 440],
    [4500, 580],
    [4700, 280],
    [5600, 430],
    [6000, 300],
  ]),
  asteroids: [
    // Still band (gap at x ≈ 1800).
    ...asKind(
      'ice',
      rock('b1', 1300, 440, 34, 40),
      rock('b2', 1460, 440, 32, -35),
      rock('b3', 1620, 440, 34, 30),
      rock('b4', 1980, 440, 32, -45),
      rock('b5', 2140, 440, 34, 35),
      rock('b6', 2300, 440, 32, -30),
    ),
    rock('m1', 2550, 620, 100, -6),
    // Drifting bands above and below a safe middle lane (y ≈ 440).
    ...asKind(
      'ice',
      patrol(
        'u1',
        32,
        [
          [2800, 300],
          [3100, 300],
        ],
        45,
        { spin: 30 },
      ),
      patrol(
        'u2',
        32,
        [
          [3050, 300],
          [3350, 300],
        ],
        45,
        { spin: -30 },
      ),
      patrol(
        'u3',
        32,
        [
          [3300, 300],
          [3600, 300],
        ],
        45,
        { spin: 25 },
      ),
      patrol(
        'l1',
        32,
        [
          [2900, 580],
          [3200, 580],
        ],
        50,
        { spin: -25 },
      ),
      patrol(
        'l2',
        32,
        [
          [3150, 580],
          [3450, 580],
        ],
        50,
        { spin: 30 },
      ),
      patrol(
        'l3',
        32,
        [
          [3400, 580],
          [3700, 580],
        ],
        50,
        { spin: -30 },
      ),
    ),
    // Tilted band.
    ...asKind(
      'ice',
      rock('t1', 4200, 250, 38, 25),
      rock('t2', 4400, 350, 38, -30),
      rock('t3', 4600, 450, 38, 35),
      rock('t4', 4800, 550, 38, -25),
      rock('t5', 5000, 650, 38, 30),
    ),
    // Fast drifting chunks.
    ...asKind(
      'ice',
      patrol(
        'd1',
        40,
        [
          [5400, 260],
          [5800, 260],
        ],
        120,
        { spin: 30 },
      ),
      patrol(
        'd2',
        40,
        [
          [5800, 600],
          [5400, 600],
        ],
        120,
        { spin: -30 },
      ),
    ),
  ],
  parTimeSeconds: 34,
  minPlausibleTimeSeconds: 9.8,
};
