import { asKind, checkpoint, coins, drift, patrol, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * HR 8799 b (1.4 g, gameplay value): the outermost giant, next to the outer debris belt; the
 * HR 8799 finale. Big, slow icy chunks mixed with fast streams: the slow ones block lanes, the
 * fast ones punish waiting too long.
 *   1. A fast stream overhead while a huge ice chunk rolls along the bottom.
 *   2. Two ice chunks sweeping up and down, with a fast diagonal stream between them.
 *   3. Fast streams crossing around a giant ice block: go over it or under it.
 * A gas giant: the floor is a cloud deck. No weapons, no enemies.
 */
export const hr8799b: LevelDefinition = {
  id: 'hr8799-b',
  width: 8400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 8150, width: 60 },
  coins: coins([
    [550, 690],
    [850, 600],
    [1150, 620],
    [1450, 520],
    [1800, 470],
    [2100, 470],
    [2400, 470],
    [2700, 470],
    [3000, 470],
    [3500, 470],
    [3850, 450],
    [4250, 600],
    [4650, 250],
    [5200, 450],
    [5700, 470],
    [6200, 450],
    [6800, 230],
    [6800, 680],
    [7400, 450],
    [7900, 500],
  ]),
  asteroids: [
    rock('L1', 1000, 780, 40, 12),
    // 1. Fast stream overhead, a huge ice chunk rolling along the bottom.
    ...stream('s', [1700, 300], [3200, 300], 6, { radius: 30, dx: 160, speed: 125 }),
    ...asKind(
      'ice',
      patrol(
        'i1',
        90,
        [
          [2300, 680],
          [2800, 680],
        ],
        35,
        { spin: 8 },
      ),
      // 2. Two ice chunks sweeping up and down…
      drift('i2', 4100, 200, 100, 0, 400, 40, 6),
      drift('i3', 4900, 650, 100, 0, -400, 45, -6),
      // 3. …and a giant ice block in the middle of the crossing streams.
      rock('i4', 6800, 450, 100, 4),
    ),
    // 2. A fast diagonal stream between the sweeping chunks.
    ...stream('d', [4300, 150], [4700, 750], 4, { radius: 30, dx: 130, speed: 115 }),
    // 3. Fast streams crossing around the ice block (clear over and under it), and one fast
    //    rock sweeping high over the block.
    drift('f1', 6650, 120, 30, 300, 0, 110, 20),
    ...stream('xa', [6000, 180], [6500, 330], 2, { radius: 30, dx: 80, speed: 100 }),
    ...stream('ya', [6000, 720], [6500, 570], 2, { radius: 30, dx: 80, speed: 100 }),
    ...stream('xb', [7100, 570], [7600, 720], 2, { radius: 30, dx: 80, speed: 100 }),
    ...stream('yb', [7100, 330], [7600, 180], 2, { radius: 30, dx: 80, speed: 100 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1400, 600),
    checkpoint('cp2', 3500, 470),
    checkpoint('cp3', 5700, 470),
  ],
  tutorialPrompts: [
    prompt('outer', 1450, 2050, 'The outer belt: slow ice chunks and fast streams together'),
  ],
  parTimeSeconds: 39,
  minPlausibleTimeSeconds: 12.7,
};
