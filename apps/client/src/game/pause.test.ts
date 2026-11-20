import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import {
  GAME_BLUR,
  GAME_HIDDEN,
  PauseController,
  RESUME_REQUEST,
  watchPauseEvents,
  type PausableStatus,
} from './pause';
import { SCENE_DESTROY, SCENE_SHUTDOWN } from './sceneLifecycle';

function setup(initial: PausableStatus) {
  const state = { status: initial, frozen: false };
  const controller = new PauseController({
    getStatus: () => state.status,
    setStatus: (s) => (state.status = s),
    freeze: (f) => (state.frozen = f),
  });
  const game = new EventEmitter();
  const scene = new EventEmitter();
  watchPauseEvents(game, scene, controller);
  return { state, controller, game, scene };
}

describe('PauseController', () => {
  it('pauses and resumes a run in play, freezing the clocks', () => {
    const { state, controller } = setup('playing');
    controller.toggle();
    expect(state).toEqual({ status: 'paused', frozen: true });
    controller.toggle();
    expect(state).toEqual({ status: 'playing', frozen: false });
  });

  it('pauses the countdown and resumes back into it', () => {
    const { state, controller } = setup('countdown');
    controller.toggle();
    expect(state.status).toBe('paused');
    controller.toggle();
    expect(state.status).toBe('countdown');
  });

  it('never pauses a finished run', () => {
    for (const status of ['crashed', 'complete'] as const) {
      const { state, controller } = setup(status);
      controller.toggle();
      expect(state.status).toBe(status);
    }
  });
});

describe('auto-pause', () => {
  it('pauses when the tab is hidden and stays paused when it comes back', () => {
    const { state, game } = setup('playing');
    game.emit(GAME_HIDDEN);
    expect(state.status).toBe('paused');
    game.emit('visible');
    game.emit('focus');
    expect(state.status).toBe('paused');
  });

  it('pauses when the window loses focus, also during the countdown', () => {
    const { state, game, controller } = setup('countdown');
    game.emit(GAME_BLUR);
    expect(state.status).toBe('paused');
    // A second loss (blur then hidden) must not toggle it back.
    game.emit(GAME_HIDDEN);
    expect(state.status).toBe('paused');
    controller.toggle(); // P / Esc
    expect(state.status).toBe('countdown');
  });

  it('resumes only when asked (the Resume button), never by itself', () => {
    const { state, game } = setup('playing');
    game.emit(GAME_BLUR);
    game.emit(RESUME_REQUEST);
    expect(state.status).toBe('playing');
    // A Resume click when not paused does nothing.
    game.emit(RESUME_REQUEST);
    expect(state.status).toBe('playing');
  });

  it('does nothing after the run ended', () => {
    const { state, game } = setup('complete');
    game.emit(GAME_HIDDEN);
    expect(state.status).toBe('complete');
  });

  it('removes its listeners when the scene ends', () => {
    for (const end of [SCENE_SHUTDOWN, SCENE_DESTROY]) {
      const { game, scene } = setup('playing');
      scene.emit(end);
      for (const e of [GAME_HIDDEN, GAME_BLUR, RESUME_REQUEST])
        expect(game.listenerCount(e)).toBe(0);
    }
  });

  it('matches the Phaser event names', async () => {
    const { readFile } = await import('node:fs/promises');
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const dir = require.resolve('phaser/package.json').replace(/package\.json$/, '');
    const hidden = await readFile(`${dir}src/core/events/HIDDEN_EVENT.js`, 'utf8');
    const blur = await readFile(`${dir}src/core/events/BLUR_EVENT.js`, 'utf8');
    expect(hidden).toContain(`module.exports = '${GAME_HIDDEN}'`);
    expect(blur).toContain(`module.exports = '${GAME_BLUR}'`);
  });
});
