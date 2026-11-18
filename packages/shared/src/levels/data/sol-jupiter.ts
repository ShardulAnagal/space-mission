import { checkpoint, coins, patrol, rock, wind } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Jupiter (level 3, medium): heavy gravity (2.36 g: climbs are slow, falls are fast) is the
 * challenge here, so the layout stays simple: big gaps, slow movers and coins that mostly sit
 * low. Three storm bands push the ship sideways, each marked by faint streaks: a gentle
 * tailwind, a headwind, then a jet stream that only blows in the upper sky (stay low and it
 * can't touch you). Jupiter has no surface: the floor is a glowing cloud deck. The Great Red
 * Spot sits on the horizon.
 *
 * Sections: warm-up (one low rock) → checkpoint → tailwind → checkpoint → headwind →
 * checkpoint → jet stream → the gate.
 */
export const jupiter: LevelDefinition = {
  id: 'sol-jupiter',
  width: 6200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5950, width: 60 },
  coins: coins([
    [500, 740],
    [800, 680],
    [1000, 640],
    [1250, 700],
    [1700, 600],
    [1900, 520],
    [2250, 620],
    [2700, 560],
    [3100, 620],
    [3300, 520],
    [3650, 480],
    [4600, 560],
    [4800, 560],
    [5300, 600],
    [5800, 560],
  ]),
  asteroids: [
    rock('a1', 1000, 770, 55, 6),
    rock('a2', 1900, 300, 90, -5),
    rock('a3', 2250, 760, 60, 8),
    rock('a4', 3300, 280, 95, -6),
    patrol(
      'a5',
      45,
      [
        [3500, 620],
        [3750, 620],
      ],
      60,
      { spin: 20 },
    ),
    rock('a6', 4800, 740, 70, 5),
    patrol(
      'a7',
      45,
      [
        [5600, 380],
        [5600, 680],
      ],
      60,
      { spin: -20 },
    ),
  ],
  hazards: [
    wind('tailwind', 1550, 2400, 350, 0, { gust: { periodSeconds: 6, minFactor: 0.5 } }),
    wind('headwind', 2950, 3800, -350, 0, { gust: { periodSeconds: 5, minFactor: 0.4 } }),
    wind('jetstream', 4350, 5300, 450, 0, {
      top: 0,
      bottom: 380,
      gust: { periodSeconds: 5, minFactor: 0.2 },
    }),
  ],
  checkpoints: [
    checkpoint('cp1', 1300, 650),
    checkpoint('cp2', 2700, 650),
    checkpoint('cp3', 4100, 650),
  ],
  parTimeSeconds: 30,
  minPlausibleTimeSeconds: 8.2,
};
