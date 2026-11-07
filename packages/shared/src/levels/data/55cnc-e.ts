import { coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * 55 Cancri e (Janssen, 2.2 g): lava eruptions. Rocks shoot up from the ground and fall back
 * like geysers, in pairs and a triple, while heavy gravity makes recovering height slow.
 * A low "lava flow" patrol and rock gates squeeze the safe band in the middle.
 */
export const cancri55e: LevelDefinition = {
  id: '55cnc-e',
  width: 7400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7150, width: 60 },
  coins: coins([
    [500, 700],
    [800, 600],
    [1300, 500],
    [1700, 650],
    [2100, 530],
    [2450, 650],
    [2850, 550],
    [3150, 550],
    [3550, 650],
    [3900, 445],
    [4250, 550],
    [4650, 540],
    [5100, 600],
    [5575, 500],
    [6100, 650],
    [6400, 700],
    [7000, 550],
  ]),
  asteroids: [
    patrol(
      'g1',
      45,
      [
        [1100, 780],
        [1100, 280],
      ],
      280,
      { spin: 30 },
    ),
    patrol(
      'g2',
      45,
      [
        [1500, 280],
        [1500, 780],
      ],
      280,
      { spin: -30 },
    ),
    rock('r1', 2100, 250, 110, 5),
    rock('r2', 2100, 760, 60, -8),
    patrol(
      'g3',
      50,
      [
        [2700, 780],
        [2700, 300],
      ],
      320,
      { spin: 35 },
    ),
    patrol(
      'g4',
      50,
      [
        [3000, 300],
        [3000, 780],
      ],
      320,
      { spin: -35 },
    ),
    patrol(
      'g5',
      50,
      [
        [3300, 780],
        [3300, 300],
      ],
      320,
      { spin: 35 },
    ),
    rock('r3', 3900, 700, 100, 6),
    rock('r4', 3900, 200, 90, -6),
    patrol(
      'flow',
      50,
      [
        [4400, 720],
        [4900, 720],
      ],
      250,
      { spin: 45 },
    ),
    rock('r5', 4650, 300, 100, -5),
    patrol(
      'g6',
      50,
      [
        [5400, 780],
        [5400, 250],
      ],
      340,
      { spin: 40 },
    ),
    patrol(
      'g7',
      50,
      [
        [5750, 250],
        [5750, 780],
      ],
      340,
      { spin: -40 },
    ),
    rock('r6', 6400, 450, 100, 7),
    patrol(
      'g8',
      45,
      [
        [6800, 780],
        [6800, 300],
      ],
      300,
      { spin: 30 },
    ),
  ],
  parTimeSeconds: 32,
  minPlausibleTimeSeconds: 12.2,
};
