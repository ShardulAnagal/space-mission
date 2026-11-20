import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** A fake window: records listeners so a test can fire gestures. */
function fakeWindow() {
  const listeners = new Map<string, Set<() => void>>();
  return {
    listeners,
    addEventListener: (type: string, fn: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => listeners.get(type)?.delete(fn),
    fire: (type: string) => [...(listeners.get(type) ?? [])].forEach((fn) => fn()),
    count: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
    localStorage: { getItem: () => null, setItem: () => undefined },
  };
}

/** A fake AudioContext that only starts when the gesture is a real user activation. */
class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  static activation = false;
  state: 'suspended' | 'running' = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  resumes = 0;
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  resume() {
    this.resumes += 1;
    if (FakeAudioContext.activation) this.state = 'running';
    return Promise.resolve();
  }
  createGain() {
    const noop = () => undefined;
    const param = {
      setTargetAtTime: noop,
      setValueAtTime: noop,
      linearRampToValueAtTime: noop,
    };
    return { gain: param, connect: (n: unknown) => n };
  }
  createBuffer() {
    return { getChannelData: () => new Float32Array(16) };
  }
}

describe('AudioManager unlock', () => {
  let win: ReturnType<typeof fakeWindow>;

  beforeEach(() => {
    vi.resetModules();
    win = fakeWindow();
    FakeAudioContext.instances = [];
    FakeAudioContext.activation = false;
    vi.stubGlobal('window', { ...win, AudioContext: FakeAudioContext });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a gesture that cannot start audio (Esc first) does not end the unlock', async () => {
    const { AudioManager } = await import('./audioManager');
    const audio = new AudioManager();
    audio.install();
    // Esc is not a user activation: the context is created but stays suspended.
    win.fire('keydown');
    const ctx = FakeAudioContext.instances[0];
    expect(ctx?.state).toBe('suspended');
    expect(win.count()).toBeGreaterThan(0); // still listening
    // The next real gesture (a click) resumes it.
    FakeAudioContext.activation = true;
    win.fire('click');
    expect(ctx?.state).toBe('running');
    expect(FakeAudioContext.instances).toHaveLength(1); // one context, resumed, not recreated
    // Once running, the next gesture removes every listener.
    win.fire('pointerdown');
    expect(win.count()).toBe(0);
  });

  it('touch: a tap (touchend) unlocks audio', async () => {
    const { AudioManager } = await import('./audioManager');
    const audio = new AudioManager();
    audio.install();
    FakeAudioContext.activation = true;
    win.fire('touchend');
    expect(FakeAudioContext.instances[0]?.state).toBe('running');
  });
});
