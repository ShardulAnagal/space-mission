import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { onSceneEnd, SCENE_DESTROY, SCENE_SHUTDOWN } from './sceneLifecycle';

describe('onSceneEnd', () => {
  it('cleans up when the scene restarts or stops (SHUTDOWN)', () => {
    const events = new EventEmitter();
    const cleanup = vi.fn();
    onSceneEnd(events, cleanup);
    events.emit(SCENE_SHUTDOWN);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('cleans up when the game is destroyed mid-level (DESTROY without SHUTDOWN)', () => {
    // Leaving the play screen (browser back, quit to map) destroys the game; Phaser then emits
    // only DESTROY. The thrust rumble used to keep looping on the menus in this case.
    const events = new EventEmitter();
    const cleanup = vi.fn();
    onSceneEnd(events, cleanup);
    events.emit(SCENE_DESTROY);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('runs once and leaves no listener behind', () => {
    const events = new EventEmitter();
    const cleanup = vi.fn();
    onSceneEnd(events, cleanup);
    events.emit(SCENE_SHUTDOWN);
    events.emit(SCENE_DESTROY);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(events.listenerCount(SCENE_SHUTDOWN) + events.listenerCount(SCENE_DESTROY)).toBe(0);
  });

  it('matches the Phaser event names', async () => {
    // Phaser needs a browser to import, so check the constants against its source instead.
    const { readFile } = await import('node:fs/promises');
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const dir = require.resolve('phaser/package.json').replace(/package\.json$/, '');
    const shutdown = await readFile(`${dir}src/scene/events/SHUTDOWN_EVENT.js`, 'utf8');
    const destroy = await readFile(`${dir}src/scene/events/DESTROY_EVENT.js`, 'utf8');
    expect(shutdown).toContain(`module.exports = '${SCENE_SHUTDOWN}'`);
    expect(destroy).toContain(`module.exports = '${SCENE_DESTROY}'`);
  });
});
