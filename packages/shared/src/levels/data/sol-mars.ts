import { coins, dust, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Mars (level 2): dust storms. A canyon of hanging and rising rocks runs through two storms:
 * inside, the dust closes in around the ship and gusts push it back. The first storm is light
 * with no rocks at its edge; the second is thicker, gustier and also pushes down. Low gravity
 * (0.38 g) makes descents slow, so plan ahead. Phobos crosses the sky.
 */
export const mars: LevelDefinition = {
  id: 'sol-mars',
  width: 6400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 6150, width: 60 },
  coins: coins([
    [500, 650],
    [800, 450],
    [1200, 330],
    [1500, 700],
    [1900, 470],
    [2150, 250],
    [2400, 360],
    [2750, 700],
    [3100, 450],
    [3425, 250],
    [3800, 600],
    [4100, 415],
    [4450, 300],
    [4950, 600],
    [5500, 200],
    [5800, 600],
  ]),
  asteroids: [
    rock('a1', 1200, 560, 90, 8),
    rock('a2', 1900, 230, 85, -10),
    rock('a3', 2400, 600, 95, 6),
    rock('a4', 3100, 210, 90, -6),
    patrol(
      'a5',
      50,
      [
        [3300, 450],
        [3550, 450],
      ],
      110,
      { spin: 25 },
    ),
    rock('a6', 4100, 680, 90, 10),
    rock('a7', 4100, 160, 80, -12),
    patrol(
      'a8',
      50,
      [
        [4700, 150],
        [4700, 650],
      ],
      110,
      { spin: -30 },
    ),
    rock('a9', 5500, 420, 85, 7),
  ],
  hazards: [
    dust('storm1', 1500, 2700, 0.55, {
      push: { x: -260, y: 0 },
      gust: { periodSeconds: 5, minFactor: 0 },
    }),
    dust('storm2', 3700, 5200, 0.72, {
      push: { x: -340, y: 60 },
      gust: { periodSeconds: 4, minFactor: -0.2 },
    }),
  ],
  parTimeSeconds: 39,
  minPlausibleTimeSeconds: 9.5,
};
