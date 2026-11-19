/** Maps catalogue planet ids to their level definitions. */
import type { LevelId } from '../types.js';
import { cancri55e } from './data/55cnc-e.js';
import { hr8799b } from './data/hr8799-b.js';
import { hr8799c } from './data/hr8799-c.js';
import { hr8799d } from './data/hr8799-d.js';
import { hr8799e } from './data/hr8799-e.js';
import { kepler90b } from './data/kepler90-b.js';
import { earth } from './data/sol-earth.js';
import { jupiter } from './data/sol-jupiter.js';
import { mars } from './data/sol-mars.js';
import { mercuryDemo } from './data/sol-mercury-demo.js';
import { neptune } from './data/sol-neptune.js';
import { saturn } from './data/sol-saturn.js';
import { uranus } from './data/sol-uranus.js';
import { trappist1b } from './data/trappist1-b.js';
import { venusDemo } from './data/sol-venus-demo.js';
import type { LevelDefinition } from './levelTypes.js';

const ALL_LEVELS: readonly LevelDefinition[] = [
  mercuryDemo,
  venusDemo,
  earth,
  mars,
  jupiter,
  saturn,
  uranus,
  neptune,
  hr8799e,
  hr8799d,
  hr8799c,
  hr8799b,
  cancri55e,
  trappist1b,
  kepler90b,
];

/** Every playable Milky Way level, keyed by planet id (Andromeda drafts are separate). */
export const LEVELS: Readonly<Record<LevelId, LevelDefinition>> = Object.fromEntries(
  ALL_LEVELS.map((level) => [level.id, level]),
);

/** The level for a planet, or undefined if that planet has no level yet ("coming soon"). */
export function getLevel(id: LevelId): LevelDefinition | undefined {
  return Object.hasOwn(LEVELS, id) ? LEVELS[id] : undefined;
}

/** All registered levels in global play order. */
export function getAllLevels(): readonly LevelDefinition[] {
  return ALL_LEVELS;
}
