import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Saturn (level 4): ring debris. A flat belt of small rocks splits the sky into an upper and a
 * lower lane, then a tilted belt forces a diagonal choice, then two "ring drift" patrols slide
 * past each other.
 */
export const saturn: LevelDefinition = {
  id: 'sol-saturn',
  width: 6400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6150, width: 60 },
  coins: coins([
    [600, 650],
    [900, 500],
    [1390, 250],
    [1390, 650],
    [1750, 280],
    [1840, 640],
    [2110, 250],
    [2110, 650],
    [2800, 380],
    [3500, 600],
    [3800, 250],
    [4100, 400],
    [4850, 460],
    [5500, 300],
    [5800, 650],
  ]),
  asteroids: [
    // Flat belt (gap at x ≈ 1840 to switch lanes).
    rock('b1', 1300, 440, 38, 40),
    rock('b2', 1480, 440, 36, -35),
    rock('b3', 1660, 440, 38, 30),
    rock('b4', 2020, 440, 36, -45),
    rock('b5', 2200, 440, 38, 35),
    // A big moon rock.
    rock('m1', 2800, 600, 110, -6),
    // Tilted belt.
    rock('t1', 3300, 250, 40, 25),
    rock('t2', 3500, 350, 40, -30),
    rock('t3', 3700, 450, 40, 35),
    rock('t4', 3900, 550, 40, -25),
    rock('t5', 4100, 650, 40, 30),
    // Ring drift.
    patrol(
      'd1',
      45,
      [
        [4600, 300],
        [5100, 300],
      ],
      140,
      { spin: 30 },
    ),
    patrol(
      'd2',
      45,
      [
        [5100, 620],
        [4600, 620],
      ],
      140,
      { spin: -30 },
    ),
  ],
  parTimeSeconds: 32,
  minPlausibleTimeSeconds: 10.4,
};
