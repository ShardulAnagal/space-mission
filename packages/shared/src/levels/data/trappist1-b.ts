import { asKind, checkpoint, coins, drift, flare, prompt, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * TRAPPIST-1 b (1.1 g): solar flares. In three flare zones the dim red star flares on a cycle:
 * the screen tints, the HUD shows "Flare incoming!" with a countdown, then the flare crashes the
 * ship unless it is in the shadow of a shelter. Shelters are shiny metal rocks hanging high, and
 * their shadows are drawn on the ground below them. Like every obstacle, touching a shelter
 * still crashes the ship (one simple rule); they hang high, so the shade underneath is roomy.
 *   1. Long warnings (4 s), big shelters close together, nothing else in the way.
 *   2. Shorter warnings, smaller shelters, slow drifting rocks.
 *   3. Short warnings, small shelters, drifting rocks.
 * Other TRAPPIST-1 planets hang close by in the sky. No weapons, no enemies.
 */
export const trappist1b: LevelDefinition = {
  id: 'trappist1-b',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1050, 640],
    [1400, 520],
    [1950, 560],
    [2250, 600],
    [2550, 560],
    [3100, 560],
    [3500, 500],
    [4200, 560],
    [4500, 300],
    [4800, 560],
    [5400, 560],
    [6150, 500],
    [6500, 560],
    [6950, 560],
    [7300, 500],
  ]),
  asteroids: [
    rock('r1', 1050, 775, 45, 12),
    // 1. Big shelters, close together.
    ...asKind(
      'metal',
      rock('s1', 1950, 230, 95, 4),
      rock('s2', 2550, 230, 95, -4),
      rock('s3', 3100, 240, 90, 5),
    ),
    rock('r2', 2250, 770, 45, -12),
    // 2. Smaller shelters, slow drifting rocks.
    ...asKind(
      'metal',
      rock('s4', 4200, 250, 80, -5),
      rock('s5', 4800, 240, 75, 4),
      rock('s6', 5400, 250, 75, -4),
    ),
    drift('d1', 4500, 450, 45, 0, 200, 75, 15),
    drift('d2', 5100, 650, 40, 0, -200, 75, -15),
    // 3. Small shelters, drifting rocks.
    ...asKind('metal', rock('s7', 6500, 250, 70, 5), rock('s8', 6950, 250, 70, -5)),
    drift('d3', 6720, 400, 40, 0, 250, 85, 20),
    rock('r3', 5750, 775, 40, 10),
  ],
  hazards: [
    flare('f1', 1700, 3300, { period: 12, warn: 4, duration: 1.2 }),
    flare('f2', 3950, 5700, { period: 9, warn: 2.8, duration: 1.4, offset: 3 }),
    flare('f3', 6250, 7200, { period: 8, warn: 2.2, duration: 1.5, offset: 4 }),
  ],
  checkpoints: [
    checkpoint('cp1', 1350, 650),
    checkpoint('cp2', 3650, 650),
    checkpoint('cp3', 6000, 650),
  ],
  tutorialPrompts: [
    prompt(
      'flare1',
      1400,
      2100,
      'Flares! When the warning counts down, hide in a metal shelter’s shadow',
    ),
    prompt('flare2', 3700, 4300, 'Shorter warnings now: stay close to the next shadow'),
  ],
  parTimeSeconds: 40,
  minPlausibleTimeSeconds: 11.8,
};
