import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Kepler-90 b (1.3 g, hardest MVP level): a mix of everything. A gate with an elevator, two
 * diagonal crossers, a three-gate corridor with a patrol inside, a big looping triangle,
 * fast flare lanes, and a finale of vertical sweepers around a central rock.
 */
export const kepler90b: LevelDefinition = {
  id: 'kepler90-b',
  width: 8200,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7950, width: 60 },
  coins: coins([
    [500, 650],
    [750, 500],
    [1000, 505],
    [1250, 300],
    [1650, 600],
    [2000, 250],
    [2200, 425],
    [2400, 700],
    [3000, 440],
    [3200, 650],
    [3400, 505],
    [3800, 410],
    [4600, 367],
    [5100, 450],
    [5550, 405],
    [5800, 405],
    [6050, 405],
    [6200, 700],
    [6850, 420],
    [7400, 200],
    [7400, 680],
    [7750, 450],
  ]),
  asteroids: [
    rock('a1', 1000, 280, 100, 8),
    rock('a2', 1000, 720, 90, -8),
    patrol(
      'e1',
      50,
      [
        [1450, 150],
        [1450, 700],
      ],
      300,
      { spin: 40 },
    ),
    patrol(
      'x1',
      45,
      [
        [1900, 150],
        [2500, 700],
      ],
      280,
      { spin: 35 },
    ),
    patrol(
      'x2',
      45,
      [
        [2500, 150],
        [1900, 700],
      ],
      230,
      { spin: -35 },
    ),
    rock('c1', 3000, 180, 110, 5),
    rock('c2', 3000, 700, 110, -5),
    rock('c3', 3400, 250, 110, 6),
    rock('c4', 3400, 740, 90, -6),
    rock('c5', 3800, 170, 100, 7),
    rock('c6', 3800, 660, 110, -7),
    patrol(
      'cp',
      35,
      [
        [3100, 430],
        [3700, 430],
      ],
      200,
      { spin: 60 },
    ),
    patrol(
      'tri',
      50,
      [
        [4300, 200],
        [4900, 200],
        [4600, 700],
      ],
      320,
      { spin: 45, mode: 'loop' },
    ),
    patrol(
      'f1',
      45,
      [
        [5300, 250],
        [6300, 250],
      ],
      380,
      { spin: 50 },
    ),
    patrol(
      'f2',
      45,
      [
        [6300, 560],
        [5300, 560],
      ],
      380,
      { spin: -50 },
    ),
    rock('lo', 5800, 760, 60, 10),
    patrol(
      'v1',
      50,
      [
        [6700, 120],
        [6700, 720],
      ],
      380,
      { spin: 50 },
    ),
    patrol(
      'v2',
      50,
      [
        [7000, 720],
        [7000, 120],
      ],
      380,
      { spin: -50 },
    ),
    rock('core', 7400, 430, 110, -6),
    patrol(
      'top',
      40,
      [
        [7250, 150],
        [7600, 150],
      ],
      250,
      { spin: 40 },
    ),
  ],
  parTimeSeconds: 42,
  minPlausibleTimeSeconds: 13.8,
};
