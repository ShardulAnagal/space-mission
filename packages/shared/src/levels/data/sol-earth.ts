import { asKind, checkpoint, coins, patrol, rock } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Earth (level 1, very easy): low Earth orbit. No special hazard: a few satellites cruise slowly
 * along their orbits and bits of space debris tumble in place, with wide gaps everywhere. A
 * little debris also rests near the ground, so hugging the floor isn't automatically the safe
 * route. Coins follow gentle arcs. Earth fills the horizon and the Moon hangs in the sky.
 *
 * Sections: warm-up (one low rock to hop) → checkpoint → two slow satellites → checkpoint →
 * a rock, a debris pair and a last satellite before the gate.
 */
export const earth: LevelDefinition = {
  id: 'sol-earth',
  width: 5800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 5550, width: 60 },
  coins: coins([
    [550, 690],
    [800, 600],
    [1050, 540],
    [1250, 620],
    [1500, 560],
    [1800, 520],
    [2100, 470],
    [2350, 450],
    [2600, 600],
    [2950, 420],
    [3300, 480],
    [3950, 600],
    [4400, 500],
    [4800, 300],
    [5300, 560],
  ]),
  asteroids: [
    ...asKind('debris', rock('d1', 1250, 770, 50, 25), rock('d2', 2600, 770, 55, -20)),
    ...asKind(
      'satellite',
      patrol(
        's1',
        55,
        [
          [2000, 620],
          [2350, 620],
        ],
        80,
        { spin: 8 },
      ),
      patrol(
        's2',
        55,
        [
          [2800, 250],
          [3150, 250],
        ],
        90,
        { spin: -8 },
      ),
      patrol(
        's3',
        50,
        [
          [4850, 450],
          [5150, 450],
        ],
        85,
        { spin: 10 },
      ),
    ),
    rock('a1', 3950, 400, 70, 10),
    ...asKind('debris', rock('d3', 4400, 200, 45, 40), rock('d4', 4400, 775, 45, -35)),
  ],
  checkpoints: [checkpoint('cp1', 1700, 650), checkpoint('cp2', 3500, 650)],
  parTimeSeconds: 24,
  minPlausibleTimeSeconds: 8.5,
};
