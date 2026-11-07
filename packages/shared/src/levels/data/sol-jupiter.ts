import { coins, patrol, rock, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Jupiter (level 3): storm gusts plus heavy gravity (2.36 g: climbs are slow, falls are fast).
 * Three wind zones, each with visible streaks: a gusty tailwind, a headwind, then a fierce wind
 * only in the upper sky, so the safe route stays low. The Great Red Spot sits on the horizon.
 */
export const jupiter: LevelDefinition = {
  id: 'sol-jupiter',
  width: 6200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5950, width: 60 },
  coins: coins([
    [500, 760],
    [800, 700],
    [1100, 600],
    [1400, 720],
    [1900, 620],
    [2100, 750],
    [2300, 560],
    [2700, 700],
    [3300, 560],
    [3650, 740],
    [4100, 600],
    [4500, 300],
    [4800, 520],
    [5200, 700],
    [5800, 600],
  ]),
  asteroids: [
    rock('a1', 1100, 760, 60, 6),
    rock('a2', 1900, 330, 100, -5),
    rock('a3', 2300, 740, 75, 8),
    rock('a4', 3300, 300, 110, -6),
    patrol(
      'a5',
      45,
      [
        [3500, 600],
        [3800, 600],
      ],
      80,
      { spin: 20 },
    ),
    rock('a6', 4800, 720, 85, 5),
    patrol(
      'a7',
      45,
      [
        [5600, 350],
        [5600, 700],
      ],
      80,
      { spin: -20 },
    ),
  ],
  hazards: [
    wind('tailwind', 1500, 2400, 450, 0, { gust: { periodSeconds: 6, minFactor: 0.4 } }),
    wind('headwind', 3000, 3900, -500, 0, { gust: { periodSeconds: 5, minFactor: 0.2 } }),
    wind('jetstream', 4400, 5400, 600, 0, {
      top: 0,
      bottom: 430,
      gust: { periodSeconds: 4, minFactor: 0 },
    }),
  ],
  parTimeSeconds: 28,
  minPlausibleTimeSeconds: 8.2,
};
