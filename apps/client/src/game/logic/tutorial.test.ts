import { describe, expect, it } from 'vitest';
import type { TutorialPrompt } from '@space-mission/shared';
import { respawnPoint } from './checkpoints';
import { activePrompt, TutorialProgress } from './tutorial';

const prompts: TutorialPrompt[] = [
  { id: 'thrust', text: 'Thrust', fromX: 0, toX: 3000, completeOn: 'thrust' },
  { id: 'steer', text: 'Steer', fromX: 0, toX: 3000, completeOn: 'steer' },
  { id: 'coin', text: 'Coins', fromX: 0, toX: 3000, completeOn: 'coin' },
  { id: 'gate', text: 'Gate', fromX: 2500, toX: 3200 },
];

describe('activePrompt', () => {
  it('shows one step at a time, in order', () => {
    const done = new Set<string>();
    expect(activePrompt(prompts, 300, done)?.id).toBe('thrust');
    done.add('thrust');
    expect(activePrompt(prompts, 300, done)?.id).toBe('steer');
    done.add('steer');
    expect(activePrompt(prompts, 300, done)?.id).toBe('coin');
    done.add('coin');
    expect(activePrompt(prompts, 300, done)).toBeNull();
    expect(activePrompt(prompts, 2600, done)?.id).toBe('gate');
  });

  it('waits for an unfinished action step before showing later prompts', () => {
    const steps: TutorialPrompt[] = [
      { id: 'a', text: 'A', fromX: 1000, toX: 2000, completeOn: 'coin' },
      { id: 'b', text: 'B', fromX: 0, toX: 3000 },
    ];
    expect(activePrompt(steps, 500, new Set())).toBeNull(); // 'a' is still ahead
    expect(activePrompt(steps, 1500, new Set())?.id).toBe('a');
    expect(activePrompt(steps, 2500, new Set())?.id).toBe('b'); // flew past 'a': never stuck
  });
});

describe('TutorialProgress', () => {
  const none = { thrust: false, steer: false, coin: false };

  it('completes a held action after its hold time', () => {
    const progress = new TutorialProgress();
    const thrust = prompts[0] ?? null;
    expect(progress.update(thrust, { ...none, thrust: true }, 0.2)).toBeNull();
    expect(progress.update(thrust, { ...none, thrust: true }, 0.3)?.id).toBe('thrust');
    expect(progress.completed.has('thrust')).toBe(true);
  });

  it('completes coin prompts instantly and ignores other actions', () => {
    const progress = new TutorialProgress();
    const coin = prompts[2] ?? null;
    expect(progress.update(coin, { ...none, thrust: true }, 1)).toBeNull();
    expect(progress.update(coin, { ...none, coin: true }, 0.01)?.id).toBe('coin');
  });

  it('ignores prompts without an action', () => {
    expect(
      new TutorialProgress().update(
        prompts[3] ?? null,
        { thrust: true, steer: true, coin: true },
        1,
      ),
    ).toBeNull();
  });
});

describe('respawnPoint', () => {
  const cps = [
    { id: 'c1', x: 1000, y: 700 },
    { id: 'c2', x: 2000, y: 500 },
  ];
  it('returns the last checkpoint passed, else the start', () => {
    const start = { x: 200, y: 790 };
    expect(respawnPoint(cps, 900, start)).toEqual(start);
    expect(respawnPoint(cps, 1500, start)).toEqual({ x: 1000, y: 700 });
    expect(respawnPoint(cps, 2600, start)).toEqual({ x: 2000, y: 500 });
    expect(respawnPoint(undefined, 2600, start)).toEqual(start);
  });
});

describe('one-time hints', () => {
  const hints: TutorialPrompt[] = [
    { id: 'wells', text: 'Gravity wells pull', fromX: 1000, toX: 1500, once: true },
    { id: 'plain', text: 'Plain prompt', fromX: 2000, toX: 2500 },
  ];

  it('shows a hint in range, then never again once the ship has passed it', () => {
    const progress = new TutorialProgress();
    progress.retirePassedHints(hints, 1200);
    expect(activePrompt(hints, 1200, progress.completed)?.id).toBe('wells');
    // The ship flies on past the hint…
    progress.retirePassedHints(hints, 1600);
    // …then crashes and respawns behind it: the hint stays gone.
    expect(activePrompt(hints, 1200, progress.completed)).toBeNull();
  });

  it('leaves ordinary prompts alone (they show whenever the ship is in range)', () => {
    const progress = new TutorialProgress();
    progress.retirePassedHints(hints, 3000);
    expect(activePrompt(hints, 2200, progress.completed)?.id).toBe('plain');
  });
});
