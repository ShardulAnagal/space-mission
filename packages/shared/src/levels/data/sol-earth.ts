import { asKind, coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Earth (level 1, easy): low Earth orbit. No special hazard: satellites cruise along their
 * orbits (slow sideways patrols) and bits of space debris tumble in place, with wide gaps.
 * Earth fills the horizon and the Moon hangs in the sky.
 */
export const earth: LevelDefinition = {
  id: 'sol-earth',
  width: 5800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5550, width: 60 },
  coins: coins([
    [550, 690],
    [800, 580],
    [1050, 500],
    [1250, 520],
    [1550, 380],
    [1925, 420],
    [2250, 520],
    [2500, 420],
    [2800, 460],
    [3225, 480],
    [3700, 560],
    [3950, 220],
    [4475, 440],
    [5075, 250],
    [5350, 600],
  ]),
  asteroids: [
    ...asKind('debris', rock('d1', 1250, 260, 70, 25), rock('d2', 2500, 640, 80, -20)),
    ...asKind(
      'satellite',
      patrol(
        's1',
        60,
        [
          [1700, 600],
          [2150, 600],
        ],
        120,
        { spin: 8 },
      ),
      patrol(
        's2',
        60,
        [
          [3000, 260],
          [3450, 260],
        ],
        140,
        { spin: -8 },
      ),
      patrol(
        's3',
        55,
        [
          [4900, 450],
          [5250, 450],
        ],
        130,
        { spin: 10 },
      ),
    ),
    rock('a1', 3950, 420, 80, 10),
    ...asKind('debris', rock('d3', 4400, 230, 45, 40), rock('d4', 4550, 650, 45, -35)),
  ],
  parTimeSeconds: 23,
  minPlausibleTimeSeconds: 8.5,
};
