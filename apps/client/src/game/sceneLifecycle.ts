/** The bits of a Phaser scene's event emitter this helper needs (keeps it testable without Phaser). */
export interface SceneEvents {
  once(event: string, fn: () => void): unknown;
  off(event: string, fn: () => void): unknown;
}

/** Phaser.Scenes.Events.SHUTDOWN / DESTROY (string values, so tests need no Phaser). */
export const SCENE_SHUTDOWN = 'shutdown';
export const SCENE_DESTROY = 'destroy';

/**
 * Runs `cleanup` once when the scene ends, whichever way it ends: a restart or stop (SHUTDOWN),
 * or the whole game being destroyed because React left the play screen (DESTROY only: Phaser does
 * not emit SHUTDOWN for running scenes when the game is destroyed). Anything that outlives the
 * scene, like a looping sound or a window hook, must be cleaned up through this.
 */
export function onSceneEnd(events: SceneEvents, cleanup: () => void): void {
  const run = () => {
    events.off(SCENE_SHUTDOWN, run);
    events.off(SCENE_DESTROY, run);
    cleanup();
  };
  events.once(SCENE_SHUTDOWN, run);
  events.once(SCENE_DESTROY, run);
}
