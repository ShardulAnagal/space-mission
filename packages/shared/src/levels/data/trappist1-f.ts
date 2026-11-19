import { checkpoint, coins, dark, patrol, prompt, rock, stream, well } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 f (0.95 g, estimated): the TRAPPIST-1 breather. A wide, open night sky with a few
 * gentle gravity wells (the neighbouring planets are close enough to tug): their rings glow
 * through the dark, so the pull is never a surprise.
 *   1. One gentle well in a light dusk.
 *   2. Two wells, high and low, in deeper dark.
 *   3. A slowly gliding well in the dark, then open sky to the gate.
 * No weapons, no enemies.
 */
export const trappist1f: LevelDefinition = {
  id: 'trappist1-f',
  width: 8100,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7850, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1100, 640],
    [1500, 560],
    [1950, 680],
    [2350, 700],
    [2750, 680],
    [3300, 540],
    [3800, 450],
    [4200, 440],
    [4650, 450],
    [5200, 520],
    [5800, 700],
    [6300, 720],
    [6800, 450],
    [7250, 450],
    [7600, 500],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 42, 12),
    // 1. One gentle well around a rock, a calm lane underneath.
    rock('w1', 2350, 300, 50, 8),
    ...stream('s', [1900, 90], [2800, 90], 3, { radius: 26, dx: 60, speed: 30 }),
    // 2. Two wells, high and low, with slow rocks in the middle lane.
    rock('w2', 3900, 220, 48, -8),
    rock('w3', 4550, 660, 48, 8),
    patrol(
      'm1',
      32,
      [
        [4220, 300],
        [4220, 560],
      ],
      55,
      { spin: 12 },
    ),
    // 3. A gliding well between two drifting debris bands, slow rocks, then open sky.
    ...stream('t', [5550, 120], [6850, 120], 6, { radius: 26, dx: 100, speed: 45 }),
    ...stream('u', [5600, 790], [6900, 790], 6, { radius: 26, dx: 100, speed: 45 }),
    patrol(
      'm2',
      34,
      [
        [5650, 150],
        [5650, 420],
      ],
      55,
      { spin: -12 },
    ),
    patrol(
      'm3',
      34,
      [
        [6650, 520],
        [6650, 780],
      ],
      55,
      { spin: 12 },
    ),
    ...stream('e', [7050, 200], [7050, 760], 3, { radius: 28, dy: 60, dx: 0, speed: 30 }),
  ],
  hazards: [
    dark('dark1', 1750, 3000, 0.6),
    well('well1', 2350, 300, 240, 320),
    dark('dark2', 3600, 5000, 0.8),
    well('well2', 3900, 220, 220, 340),
    well('well3', 4550, 660, 220, 340),
    dark('dark3', 5500, 6900, 0.85),
    well('well4', 6050, 360, 230, 320, { move: { dx: 0, dy: 240, periodSeconds: 12 } }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 650),
    checkpoint('cp2', 3300, 540),
    checkpoint('cp3', 5250, 520),
  ],
  tutorialPrompts: [
    prompt('wells', 1400, 1950, 'Gravity wells in the dark: their rings glow, so steer early'),
  ],
  parTimeSeconds: 41,
  minPlausibleTimeSeconds: 11.9,
};
