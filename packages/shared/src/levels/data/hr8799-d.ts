import { checkpoint, coins, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * HR 8799 d (1.6 g, gameplay value): the dense inner belt, at mixed speeds. Builds on HR 8799 e's
 * debris streams with one new idea: streams that drift at different speeds side by side, so the
 * player reads which band is fast before choosing a lane.
 *   1. A slow band above a fast band, with an open lane between them.
 *   2. Three bands (slow, medium, fast) and two lanes; the medium band has gaps to cross.
 *   3. A slow stream and a fast stream crossing: weave above or below where they meet.
 * A gas giant: the floor is a cloud deck. No weapons, no enemies.
 */
export const hr8799d: LevelDefinition = {
  id: 'hr8799-d',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [550, 690],
    [850, 600],
    [1150, 620],
    [1450, 520],
    [1800, 450],
    [2100, 450],
    [2400, 450],
    [2700, 450],
    [3200, 500],
    [3600, 320],
    [3950, 590],
    [4250, 320],
    [4600, 590],
    [5000, 450],
    [5500, 450],
    [6000, 450],
    [6400, 250],
    [6800, 450],
    [7150, 500],
  ]),
  asteroids: [
    rock('L1', 1000, 780, 40, 12),
    // 1. Slow band above, fast band below.
    ...stream('u', [1650, 250], [2850, 250], 4, { radius: 30, dx: 60, speed: 30 }),
    ...stream('f', [1750, 660], [2750, 660], 4, { radius: 30, dx: 110, speed: 60 }),
    // 2. Three bands at three speeds.
    ...stream('t', [3500, 190], [4900, 190], 4, { radius: 30, dx: 60, speed: 30 }),
    ...stream('m', [3650, 450], [4850, 450], 4, { radius: 30, dx: 80, speed: 45 }),
    ...stream('b', [3550, 730], [4950, 730], 4, { radius: 30, dx: 110, speed: 65 }),
    // 3. A slow and a fast stream crossing.
    ...stream('x', [5600, 220], [6800, 640], 4, { radius: 30, dx: 40, dy: 14, speed: 35 }),
    ...stream('y', [5600, 680], [6800, 260], 4, { radius: 30, dx: 60, dy: -21, speed: 75 }),
    rock('L2', 6200, 785, 40, -12),
  ],
  checkpoints: [
    checkpoint('cp1', 1350, 600),
    checkpoint('cp2', 3200, 470),
    checkpoint('cp3', 5300, 470),
  ],
  tutorialPrompts: [
    prompt('speeds', 1400, 2000, 'Some streams drift faster than others: watch each band first'),
  ],
  parTimeSeconds: 34,
  minPlausibleTimeSeconds: 11.4,
};
