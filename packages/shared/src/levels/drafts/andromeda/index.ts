/**
 * Andromeda drafts: the four Phase 5 combat levels (enemies, power-ups, the mini-boss), parked
 * here when the Milky Way became a non-combat galaxy. They are kept, valid and exercised so the
 * combat code can be reused for the future Andromeda galaxy.
 *
 * Drafts are NOT catalogue levels: they never appear on the maps, the server rejects their ids
 * (unknown level), and runs on them are never saved. Development builds list them in the dev
 * menu under "Andromeda drafts (combat, dev only, not saved)".
 *
 * Each draft borrows the art, palette and gravity of the Milky Way planet it was built for
 * (`basePlanetId`); Andromeda's own star systems will be fictional and labelled as such.
 */
import type { LevelDefinition } from '../../levelTypes.js';
import { draftCombat55cnce } from './combat-55cnc-e.js';
import { draftCombatHr8799e } from './combat-hr8799-e.js';
import { draftCombatKepler90b } from './combat-kepler90-b.js';
import { draftCombatTrappist1b } from './combat-trappist1-b.js';

/** Every draft id starts with this, so it can never clash with a catalogue (planet) id. */
export const DRAFT_LEVEL_PREFIX = 'draft-';

export interface DraftLevel {
  /** Same as `level.id`, e.g. "draft-combat-hr8799-e". */
  id: string;
  /** Shown in the dev menu. */
  title: string;
  /** The Milky Way planet whose art, palette and gravity the draft uses. */
  basePlanetId: string;
  /** Drafts always have combat on (weapon, enemies, hull). */
  combat: true;
  level: LevelDefinition;
}

function draft(title: string, basePlanetId: string, level: LevelDefinition): DraftLevel {
  return { id: level.id, title, basePlanetId, combat: true, level };
}

export const ANDROMEDA_DRAFTS: readonly DraftLevel[] = [
  draft('Combat tutorial: scouts and debris belts', 'hr8799-e', draftCombatHr8799e),
  draft('Shooters and lava geysers', '55cnc-e', draftCombat55cnce),
  draft('Swarms and star flares', 'trappist1-b', draftCombatTrappist1b),
  draft('Everything at once, then the mini-boss', 'kepler90-b', draftCombatKepler90b),
];

export function isDraftLevelId(id: string): boolean {
  return id.startsWith(DRAFT_LEVEL_PREFIX);
}

/** The draft with this id, or undefined. */
export function getDraftLevel(id: string): DraftLevel | undefined {
  return ANDROMEDA_DRAFTS.find((d) => d.id === id);
}
