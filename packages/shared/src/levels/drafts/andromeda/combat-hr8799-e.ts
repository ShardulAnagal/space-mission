import { asKind, coins, powerUp, prompt, rock, wave } from '../../builders.js';
import { DEFAULT_LEVEL_START, type LevelDefinition } from '../../levelTypes.js';

/**
 * ANDROMEDA DRAFT (combat, dev menu only, never saved). Originally the Phase 5 Milky Way level;
 * see ./index.ts.
 *
 * HR 8799 e (1.6 g, gameplay value): the combat tutorial. Step by step, each prompt waiting for
 * the player: fire → break a small rock → overheat the gun → split a big rock. Then shiny
 * indestructible metal rocks, the first scouts, and two dense debris belts. A bright white
 * young star and its huge glowing giant planets fill the sky.
 */
export const draftCombatHr8799e: LevelDefinition = {
  id: 'draft-combat-hr8799-e',
  width: 7800,
  start: DEFAULT_LEVEL_START,
  finish: { x: 7550, width: 60 },
  coins: coins([
    [550, 700],
    [800, 600],
    [1300, 560],
    [1700, 480],
    [2100, 700],
    [2500, 300],
    [3000, 450],
    [3400, 400],
    [3800, 500],
    [4430, 450],
    [4925, 400],
    [5400, 220],
    [5925, 470],
    [6425, 400],
    [6950, 420],
    [7300, 500],
  ]),
  asteroids: [
    // Targets for the first lessons, low enough to hit from the ground.
    rock('t1', 1300, 790, 30, 20),
    rock('t2', 1700, 770, 34, -18),
    rock('t3', 1950, 520, 32, 22),
    // A big rock that splits into fragments.
    rock('b1', 2500, 520, 95, 8),
    // Indestructible metal.
    ...asKind('metal', rock('m1', 3000, 230, 80, 10), rock('m2', 3400, 640, 85, -8)),
    // Debris belt 1.
    rock('d1', 4300, 300, 45, 25),
    rock('d2', 4550, 600, 50, -20),
    rock('d3', 4800, 250, 40, 30),
    rock('d4', 5050, 520, 55, -15),
    ...asKind('metal', rock('m3', 5400, 420, 70, 6)),
    // Debris belt 2.
    rock('e1', 5800, 650, 50, 22),
    rock('e2', 6050, 300, 45, -25),
    rock('e3', 6300, 560, 60, 18),
    rock('e4', 6550, 250, 40, -30),
    rock('e5', 6800, 600, 48, 20),
    ...asKind('metal', rock('m4', 6600, 430, 60, -6)),
  ],
  enemyWaves: [
    wave('w1', 4000, 'scout', 2, 300, { path: 'sine', formation: 'column' }),
    wave('w2', 4700, 'scout', 3, 500, { path: 'swoop', formation: 'line', drop: 'shield' }),
    wave('w3', 5900, 'scout', 4, 260, { path: 'sine', formation: 'line', drop: 'repair' }),
    wave('w4', 6700, 'scout', 3, 600, { path: 'sine', formation: 'v' }),
  ],
  powerUps: [powerUp('p1', 'rapid', 3800, 300)],
  parTimeSeconds: 36,
  minPlausibleTimeSeconds: 11.7,
  tutorialPrompts: [
    prompt('fire', 0, 2400, 'Hold X (or J) to fire. Shots fly straight ahead', 'fire'),
    prompt('destroy', 0, 2400, 'Shoot the rock ahead to break it', 'destroy'),
    prompt(
      'overheat',
      0,
      2600,
      'Keep firing until the heat bar fills: an overheated gun locks for a moment',
      'overheat',
    ),
    prompt(
      'split',
      0,
      3000,
      'Big rocks split into fragments. Break the big one, then its pieces',
      'split',
    ),
    prompt('metal', 2700, 3700, "Shiny metal rocks can't be broken. Fly around them"),
    prompt(
      'scouts',
      3700,
      4700,
      'Alien scouts! Shoot them or dodge. Your shield takes the first hit',
    ),
    prompt(
      'hull',
      4700,
      5700,
      '3 hull points: lose them all and you crash. The shield recharges after a quiet moment',
    ),
  ],
};
