import type { EnemyWave } from '@space-mission/shared';

/** Waves whose trigger the camera's right edge has reached and that haven't spawned yet. */
export function dueWaves(
  waves: readonly EnemyWave[] | undefined,
  spawned: ReadonlySet<string>,
  cameraRight: number,
): EnemyWave[] {
  return (waves ?? []).filter((w) => !spawned.has(w.id) && cameraRight >= w.triggerX);
}
