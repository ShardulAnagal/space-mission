import type { Checkpoint, Vec2 } from '@space-mission/shared';

/** The last checkpoint the ship has passed (x ≥ checkpoint.x), else undefined. */
export function lastPassedCheckpoint(
  checkpoints: readonly Checkpoint[] | undefined,
  furthestX: number,
): Checkpoint | undefined {
  let passed: Checkpoint | undefined;
  for (const cp of checkpoints ?? []) if (furthestX >= cp.x) passed = cp;
  return passed;
}

/** Where to respawn after a crash: the last checkpoint passed, or the level start. */
export function respawnPoint(
  checkpoints: readonly Checkpoint[] | undefined,
  furthestX: number,
  start: Vec2,
): Vec2 {
  const cp = lastPassedCheckpoint(checkpoints, furthestX);
  return cp ? { x: cp.x, y: cp.y } : { ...start };
}
