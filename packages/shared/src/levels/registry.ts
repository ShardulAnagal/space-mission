/** Maps catalogue planet ids to their level definitions. */
import type { LevelId } from '../types.js';
import { cancri55b } from './data/55cnc-b.js';
import { cancri55c } from './data/55cnc-c.js';
import { cancri55d } from './data/55cnc-d.js';
import { cancri55e } from './data/55cnc-e.js';
import { cancri55f } from './data/55cnc-f.js';
import { hr8799b } from './data/hr8799-b.js';
import { hr8799c } from './data/hr8799-c.js';
import { hr8799d } from './data/hr8799-d.js';
import { hr8799e } from './data/hr8799-e.js';
import { kepler90b } from './data/kepler90-b.js';
import { kepler90c } from './data/kepler90-c.js';
import { kepler90d } from './data/kepler90-d.js';
import { kepler90e } from './data/kepler90-e.js';
import { kepler90f } from './data/kepler90-f.js';
import { kepler90g } from './data/kepler90-g.js';
import { kepler90h } from './data/kepler90-h.js';
import { kepler90i } from './data/kepler90-i.js';
import { earth } from './data/sol-earth.js';
import { jupiter } from './data/sol-jupiter.js';
import { mars } from './data/sol-mars.js';
import { mercuryDemo } from './data/sol-mercury-demo.js';
import { neptune } from './data/sol-neptune.js';
import { saturn } from './data/sol-saturn.js';
import { uranus } from './data/sol-uranus.js';
import { trappist1b } from './data/trappist1-b.js';
import { trappist1c } from './data/trappist1-c.js';
import { trappist1d } from './data/trappist1-d.js';
import { trappist1e } from './data/trappist1-e.js';
import { trappist1f } from './data/trappist1-f.js';
import { trappist1g } from './data/trappist1-g.js';
import { trappist1h } from './data/trappist1-h.js';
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
  cancri55b,
  cancri55c,
  cancri55f,
  cancri55d,
  trappist1b,
  trappist1c,
  trappist1d,
  trappist1e,
  trappist1f,
  trappist1g,
  trappist1h,
  kepler90b,
  kepler90c,
  kepler90i,
  kepler90d,
  kepler90e,
  kepler90f,
  kepler90g,
  kepler90h,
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
