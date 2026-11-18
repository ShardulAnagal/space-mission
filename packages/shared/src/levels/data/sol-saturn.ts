import { asKind, checkpoint, coins, drift, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Saturn (level 4, a breather after Jupiter): ring debris. Bands of small icy fragments cross
 * the level with wide, obvious lanes: a still band with a big gap, two slowly drifting bands
 * either side of a safe middle lane, a tilted band, and two slow chunks to finish. A few low
 * chunks stop the floor from being a free route. Saturn has no surface: the floor is a glowing
 * cloud deck. Saturn and its rings hang in the sky.
 *
 * Sections: warm-up → checkpoint → still band, big rock → checkpoint → drifting bands, tilted
 * band → checkpoint → two slow chunks → the gate.
 */
export const saturn: LevelDefinition = {
  id: 'sol-saturn',
  width: 6600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6350, width: 60 },
  coins: coins([
    [600, 650],
    [900, 520],
    [1200, 450],
    [1800, 440],
    [2050, 600],
    [2650, 420],
    [3000, 500],
    [3375, 450],
    [3725, 450],
    [4100, 450],
    [4500, 550],
    [4700, 330],
    [5300, 500],
    [5625, 460],
    [6000, 450],
  ]),
  asteroids: [
    // Still band, with a wide gap at x ≈ 1800.
    ...asKind(
      'ice',
      rock('b1', 1350, 440, 34, 40),
      rock('b2', 1550, 440, 34, -35),
      rock('b4', 2050, 440, 34, -45),
      rock('b5', 2250, 440, 34, 35),
      rock('L1', 1700, 785, 38, 20),
    ),
    rock('m1', 2650, 640, 90, -6),
    // Slowly drifting bands above and below a safe middle lane (y ≈ 450).
    ...asKind(
      'ice',
      drift('u1', 3200, 280, 32, 250, 0, 35, 30),
      drift('u2', 3550, 280, 32, 250, 0, 35, -30),
      drift('l1', 3300, 620, 32, 250, 0, 35, -25),
      drift('l2', 3650, 620, 32, 250, 0, 35, 30),
    ),
    // Tilted band.
    ...asKind(
      'ice',
      rock('t1', 4300, 250, 38, 25),
      rock('t2', 4500, 370, 38, -30),
      rock('t3', 4700, 490, 38, 35),
      rock('t4', 4900, 610, 38, -25),
    ),
    // Two slow chunks either side of the middle lane.
    ...asKind(
      'ice',
      drift('d1', 5450, 300, 40, 350, 0, 55, 30),
      drift('d2', 5800, 620, 40, -350, 0, 55, -30),
      rock('L2', 6000, 785, 38, -20),
    ),
  ],
  checkpoints: [
    checkpoint('cp1', 1000, 650),
    checkpoint('cp2', 3000, 650),
    checkpoint('cp3', 5150, 650),
  ],
  parTimeSeconds: 30,
  minPlausibleTimeSeconds: 9.8,
};
