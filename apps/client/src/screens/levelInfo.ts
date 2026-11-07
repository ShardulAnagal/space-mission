import {
  canPlay,
  getLevel,
  getPlanetById,
  getSystemForPlanet,
  getSystemStatus,
  nextPlayableAfter,
  playablePlanets,
  type LevelDefinition,
  type Planet,
  type ProgressState,
  type StarSystem,
  type UnlockOptions,
} from '@space-mission/shared';

export interface LevelInfo {
  planet: Planet;
  system: StarSystem;
  level: LevelDefinition;
  /** "Training 1", "Level 3", … within the system. */
  label: string;
}

/** Everything a screen needs about a playable catalogue level, or undefined. */
export function getLevelInfo(levelId: string): LevelInfo | undefined {
  const planet = getPlanetById(levelId);
  const level = getLevel(levelId);
  const system = planet && getSystemForPlanet(planet);
  if (!planet || !level || !system) return undefined;
  const sameKind = playablePlanets(system).filter((p) => p.isDemo === planet.isDemo);
  const number = sameKind.findIndex((p) => p.id === planet.id) + 1;
  return { planet, system, level, label: `${planet.isDemo ? 'Training' : 'Level'} ${number}` };
}

/** Why a level can't be launched yet, in words (undefined if it can). */
export function lockReason(
  progress: ProgressState,
  levelId: string,
  options: UnlockOptions,
): string | undefined {
  if (canPlay(progress, levelId, options)) return undefined;
  const info = getLevelInfo(levelId);
  if (!info) return 'This planet is coming soon.';
  const status = getSystemStatus(progress, info.system, options);
  if (!status.unlocked) {
    if (status.starsMissing > 0) {
      return `Needs ${info.system.starsRequiredToUnlock} ★ (${status.starsMissing} more)`;
    }
    return `Finish ${status.previousSystemIncomplete?.name ?? 'the previous system'} first`;
  }
  const playable = playablePlanets(info.system);
  const previous = playable[playable.findIndex((p) => p.id === levelId) - 1];
  return previous ? `Complete ${previous.name} first` : 'Locked';
}

/** The next level in play order and whether it can be played now. */
export function nextLevelFor(
  progress: ProgressState,
  levelId: string,
  options: UnlockOptions,
): { planet: Planet; playable: boolean; reason: string | undefined } | undefined {
  const planet = nextPlayableAfter(levelId);
  if (!planet) return undefined;
  const reason = lockReason(progress, planet.id, options);
  return { planet, playable: reason === undefined, reason };
}
