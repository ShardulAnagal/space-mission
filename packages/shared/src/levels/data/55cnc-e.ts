import { checkpoint, coins, geyser, patrol, prompt, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri e (2.27 g): a lava world. Lava geysers erupt from the ground, and every eruption is
 * announced first: the vent bubbles and glows, and a warning sound plays. Wait for the column
 * to sink, or fly over it (heavy gravity makes high flying hard work). Taught in three steps:
 *   1. Single geysers with long warnings and plenty of calm between eruptions.
 *   2. Timed pairs: two neighbouring geysers take turns, so there is always one calm vent.
 *   3. Geysers combined with slow moving rocks.
 * Two suns in the sky: the orange main star and its distant red-dwarf companion.
 * No weapons, no enemies.
 */
export const cancri55e: LevelDefinition = {
  id: '55cnc-e',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [500, 720],
    [800, 640],
    [1350, 560],
    [1700, 460],
    [2000, 560],
    [2300, 420],
    [2650, 700],
    [3325, 720],
    [3700, 480],
    [4125, 720],
    [4600, 600],
    [5100, 380],
    [5525, 480],
    [6300, 700],
    [6650, 420],
    [7050, 600],
  ]),
  asteroids: [
    rock('r1', 1000, 775, 45, 10),
    rock('r2', 2000, 300, 60, -12),
    rock('r3', 3700, 250, 70, 8),
    patrol(
      'm1',
      40,
      [
        [5350, 330],
        [5700, 330],
      ],
      70,
      { spin: 20 },
    ),
    patrol(
      'm2',
      40,
      [
        [6300, 250],
        [6300, 550],
      ],
      70,
      { spin: -20 },
    ),
    rock('r4', 6950, 775, 40, -10),
  ],
  hazards: [
    // 1. Single geysers, long warnings.
    geyser('g1', 1700, 300, { period: 6, warn: 2.2, erupt: 1.4 }),
    geyser('g2', 2300, 340, { period: 6, warn: 2, erupt: 1.4, offset: 3 }),
    // 2. Timed pairs: neighbours take turns.
    geyser('g3', 3200, 380, { period: 5.5, warn: 2, erupt: 1.4 }),
    geyser('g4', 3450, 380, { period: 5.5, warn: 2, erupt: 1.4, offset: 2.75 }),
    geyser('g5', 4000, 420, { period: 5.5, warn: 2, erupt: 1.4 }),
    geyser('g6', 4250, 420, { period: 5.5, warn: 2, erupt: 1.4, offset: 2.75 }),
    // 3. Geysers with moving rocks.
    geyser('g7', 5100, 400, { period: 5.5, warn: 1.8, erupt: 1.4 }),
    geyser('g8', 5900, 380, { period: 5.5, warn: 1.8, erupt: 1.4, offset: 2.7 }),
    geyser('g9', 6650, 350, { period: 5.5, warn: 1.8, erupt: 1.4, offset: 3.5 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1350, 650),
    checkpoint('cp2', 2800, 650),
    checkpoint('cp3', 4750, 650),
  ],
  tutorialPrompts: [
    prompt('geyser1', 1400, 2000, 'Lava geyser! When the vent bubbles and glows, wait or fly over'),
    prompt('geyser2', 2850, 3500, 'Pairs take turns: go past each vent while it is calm'),
    prompt('geyser3', 4800, 5400, 'Now with moving rocks: watch both, then go'),
  ],
  parTimeSeconds: 38,
  minPlausibleTimeSeconds: 11.5,
};
