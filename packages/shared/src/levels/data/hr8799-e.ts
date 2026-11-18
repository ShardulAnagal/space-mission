import { asKind, checkpoint, coins, prompt, rock, stream } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * HR 8799 e (1.6 g, gameplay value): debris belts. The first world outside the Solar System, so
 * it starts gentler than Neptune. HR 8799 really has an inner and an outer debris belt, and the
 * level flies through both: streams of small rocks drifting slowly in bands, always with a clear
 * lane through them. The hazard is taught in three steps, one new idea at a time:
 *   1. Inner belt, sparse: one thin stream with wide gaps you can fly straight through.
 *   2. Inner belt, dense: a stream above and a stream below an obvious open lane.
 *   3. Outer belt: two streams crossing in an X; the clear lane runs through the middle.
 * A bright young star and its glowing giant planets fill the sky. No weapons, no enemies.
 */
export const hr8799e: LevelDefinition = {
  id: 'hr8799-e',
  width: 7400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7150, width: 60 },
  coins: coins([
    [550, 680],
    [850, 580],
    [1100, 620],
    [1450, 520],
    [1800, 500],
    [2010, 560],
    [2270, 300],
    [2490, 560],
    [2950, 500],
    [3400, 460],
    [3700, 480],
    [4000, 460],
    [4600, 480],
    [5000, 450],
    [5250, 450],
    [5600, 450],
    [5950, 450],
    [6600, 500],
  ]),
  asteroids: [
    rock('r1', 1100, 775, 45, 12),
    // 1. Inner belt, sparse: one thin stream with wide gaps.
    ...stream('s', [1900, 420], [2600, 420], 4, { radius: 30, dx: 0, dy: 40, speed: 25 }),
    // 2. Inner belt, dense: streams above and below an obvious lane (y ≈ 470).
    ...stream('u', [3250, 230], [4150, 230], 5, { radius: 32, dx: 60, speed: 35 }),
    ...stream('l', [3350, 730], [4250, 730], 5, { radius: 32, dx: 60, speed: 35 }),
    // 3. Outer belt: two streams crossing in an X, clear in the middle.
    ...stream('x', [4750, 140], [5250, 320], 3, { radius: 30, dx: 30, dy: 12, speed: 25 }),
    ...stream('y', [4750, 760], [5250, 580], 3, { radius: 30, dx: 30, dy: -12, speed: 25 }),
    ...stream('z', [5950, 320], [6450, 140], 3, { radius: 30, dx: 30, dy: -12, speed: 25 }),
    ...stream('w', [5950, 580], [6450, 760], 3, { radius: 30, dx: 30, dy: 12, speed: 25 }),
    rock('g1', 5600, 785, 40, 15),
    rock('g2', 5600, 110, 45, -15),
    ...asKind('debris', rock('r2', 6850, 770, 45, 20)),
  ],
  checkpoints: [
    checkpoint('cp1', 1450, 650),
    checkpoint('cp2', 2950, 650),
    checkpoint('cp3', 4600, 600),
  ],
  tutorialPrompts: [
    prompt('belt1', 1500, 2200, 'Debris belt! The rocks drift slowly: fly through the wide gaps'),
    prompt('belt2', 3000, 3600, 'A denser stream: follow the open lane between the bands'),
    prompt('belt3', 4650, 5300, 'Two streams cross: the clear lane runs through the middle'),
  ],
  parTimeSeconds: 33,
  minPlausibleTimeSeconds: 11.4,
};
