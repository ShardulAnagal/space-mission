import { coins, prompt } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Mercury (training 1): no hazards. Teaches thrust, steering and collecting coins along a
 * gentle rising-then-falling arc. Low gravity (0.38 g) makes the ship forgiving.
 */
export const mercuryDemo: LevelDefinition = {
  id: 'sol-mercury-demo',
  width: 3200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 2950, width: 60 },
  coins: coins([
    [520, 700],
    [720, 610],
    [920, 530],
    [1120, 470],
    [1400, 420],
    [1700, 400],
    [2000, 460],
    [2300, 560],
    [2600, 680],
  ]),
  asteroids: [],
  parTimeSeconds: 12,
  minPlausibleTimeSeconds: 4.4,
  tutorialPrompts: [
    prompt('thrust', 0, 1000, 'Hold Up (↑, W or Space) to thrust'),
    prompt('coins', 1000, 2100, 'Fly into coins to collect them · steer with ← → or A / D'),
    prompt('finish', 2100, 3200, 'Fly through the glowing gate to finish'),
  ],
};
