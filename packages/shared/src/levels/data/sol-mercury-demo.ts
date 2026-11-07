import { checkpoint, coins, prompt } from '../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../levelTypes.js';

/**
 * Mercury (training 1): no hazards, under a huge Sun. One step at a time, each prompt waits for
 * the player to do it: thrust → steer → collect a coin → reach the warp gate.
 * A crash is impossible here, but checkpoints are set anyway (training rules).
 */
export const mercuryDemo: LevelDefinition = {
  id: 'sol-mercury-demo',
  width: 3400,
  start: DEFAULT_LEVEL_START,
  finish: { x: 3150, width: 60 },
  coins: coins([
    [700, 700],
    [900, 620],
    [1100, 560],
    [1350, 500],
    [1600, 450],
    [1850, 430],
    [2150, 480],
    [2450, 580],
    [2750, 680],
  ]),
  asteroids: [],
  parTimeSeconds: 13,
  minPlausibleTimeSeconds: 4.7,
  tutorialPrompts: [
    prompt('thrust', 0, 3400, 'Hold Up (↑, W or Space) to fly upwards', 'thrust'),
    prompt('steer', 0, 3400, 'Now steer right with → (or D). Let go to glide', 'steer'),
    prompt('coin', 0, 3400, 'Fly into a coin to collect it', 'coin'),
    prompt('more', 0, 2350, 'Collect them all: coins earn stars on the next planets'),
    prompt('gate', 2350, 3400, 'Fly through the warp gate to finish'),
  ],
  checkpoints: [checkpoint('cp1', 1500, 700), checkpoint('cp2', 2500, 700)],
};
