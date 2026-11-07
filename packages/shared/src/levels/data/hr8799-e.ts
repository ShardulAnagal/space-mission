import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * HR 8799 e (1.6 g): the inner debris belt. A dense scattered field you thread through, two
 * fast elevators, a narrowing three-gate corridor, a looping triangle with a coin inside, and a
 * final field guarded by two sideways patrols. Flight only until combat arrives in Phase 5.
 */
export const hr8799e: LevelDefinition = {
  id: 'hr8799-e',
  width: 7600,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7350, width: 60 },
  coins: coins([
    [500, 650],
    [750, 450],
    [1025, 450],
    [1280, 180],
    [1520, 520],
    [1780, 250],
    [2050, 560],
    [2200, 430],
    [2875, 450],
    [3400, 300],
    [3700, 430],
    [4100, 485],
    [4500, 390],
    [5400, 383],
    [5900, 700],
    [6400, 450],
    [6700, 250],
    [7050, 450],
  ]),
  asteroids: [
    // Scattered field.
    rock('f1', 900, 250, 70, 12),
    rock('f2', 1150, 620, 80, -10),
    rock('f3', 1400, 330, 75, 15),
    rock('f4', 1650, 700, 70, -14),
    rock('f5', 1900, 420, 85, 9),
    rock('f6', 2200, 180, 80, -11),
    rock('f7', 2200, 680, 75, 13),
    // Elevators.
    patrol(
      'e1',
      50,
      [
        [2700, 150],
        [2700, 700],
      ],
      260,
      { spin: 30 },
    ),
    patrol(
      'e2',
      50,
      [
        [3050, 700],
        [3050, 150],
      ],
      260,
      { spin: -30 },
    ),
    // Corridor.
    rock('g1', 3700, 170, 110, 5),
    rock('g2', 3700, 690, 110, -5),
    rock('g3', 4100, 230, 110, 6),
    rock('g4', 4100, 730, 100, -6),
    rock('g5', 4500, 150, 100, 7),
    rock('g6', 4500, 640, 110, -7),
    // Looping triangle.
    patrol(
      't1',
      50,
      [
        [5200, 250],
        [5600, 250],
        [5400, 650],
      ],
      240,
      { spin: 40, mode: 'loop' },
    ),
    // Final field.
    rock('h1', 6100, 450, 110, -6),
    patrol(
      'h2',
      45,
      [
        [6400, 200],
        [6900, 200],
      ],
      230,
      { spin: 35 },
    ),
    patrol(
      'h3',
      45,
      [
        [6900, 680],
        [6400, 680],
      ],
      230,
      { spin: -35 },
    ),
    rock('h4', 6700, 450, 70, 12),
  ],
  parTimeSeconds: 34,
  minPlausibleTimeSeconds: 12.6,
};
