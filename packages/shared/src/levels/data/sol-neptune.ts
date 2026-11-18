import { checkpoint, coins, patrol, rock, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Neptune (level 6, medium-hard: the Solar System finale): the strongest winds in the Solar
 * System, combined with everything learned so far. A gusty tailwind through two elevators, a
 * headwind around a square loop (it eases off in gusts), and a lifting crosswind
 * through a final gap. Wind streaks only appear inside the wind zones. Neptune has no surface:
 * the floor is a glowing cloud deck.
 *
 * Sections: a gap → checkpoint → tailwind elevators → checkpoint → gap, mover, headwind loop →
 * checkpoint → big rock, crosswind elevator, last gap and mover → the gate.
 */
export const neptune: LevelDefinition = {
  id: 'sol-neptune',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [500, 650],
    [750, 520],
    [1000, 505],
    [1350, 380],
    [1750, 450],
    [2075, 450],
    [2450, 450],
    [2800, 500],
    [3050, 430],
    [3500, 300],
    [4100, 430],
    [4500, 600],
    [5150, 700],
    [5150, 180],
    [5950, 400],
    [6250, 495],
    [6750, 300],
    [7100, 520],
  ]),
  asteroids: [
    rock('a1', 1000, 250, 80, 10),
    rock('a2', 1000, 740, 70, -12),
    patrol(
      'a3',
      50,
      [
        [1900, 150],
        [1900, 700],
      ],
      120,
      { spin: 30 },
    ),
    patrol(
      'a4',
      50,
      [
        [2250, 700],
        [2250, 150],
      ],
      120,
      { spin: -30 },
    ),
    rock('a5', 3050, 170, 90, 6),
    rock('a6', 3050, 700, 90, -6),
    patrol(
      'a7',
      45,
      [
        [3300, 430],
        [3700, 430],
      ],
      120,
      { spin: 40 },
    ),
    patrol(
      'a8',
      50,
      [
        [3900, 220],
        [4300, 220],
        [4300, 640],
        [3900, 640],
      ],
      130,
      { spin: -40, mode: 'loop' },
    ),
    rock('a9', 5150, 440, 100, 5),
    patrol(
      'a10',
      50,
      [
        [5700, 150],
        [5700, 700],
      ],
      140,
      { spin: 45 },
    ),
    rock('a11', 6250, 240, 85, -8),
    rock('a12', 6250, 740, 75, 8),
    patrol(
      'a13',
      40,
      [
        [6600, 490],
        [6900, 490],
      ],
      120,
      { spin: -50 },
    ),
  ],
  hazards: [
    wind('gale1', 1650, 2500, 500, 0, { gust: { periodSeconds: 5, minFactor: 0.4 } }),
    wind('gale2', 3450, 4450, -450, 0, { gust: { periodSeconds: 4.5, minFactor: 0 } }),
    wind('gale3', 5400, 6300, 350, -150, { gust: { periodSeconds: 4.5, minFactor: 0 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1350, 500),
    checkpoint('cp2', 2800, 650),
    checkpoint('cp3', 4800, 650),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 10.3,
};
