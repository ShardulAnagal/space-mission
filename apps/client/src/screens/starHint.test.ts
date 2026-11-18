import { describe, expect, it } from 'vitest';
import { starHint, type HintRun } from './starHint';

const context = { isTraining: false, parTimeSeconds: 30, combat: false };
const perfect: HintRun = {
  completed: true,
  coinsCollected: 15,
  coinsTotal: 15,
  timeMs: 25_000,
  crashes: 0,
  hitsTaken: 0,
};

describe('starHint', () => {
  it('says nothing for 3 stars, training levels or a run that did not finish', () => {
    expect(starHint(perfect, 3, context)).toBeUndefined();
    expect(starHint(perfect, 0, { ...context, isTraining: true })).toBeUndefined();
    expect(starHint({ ...perfect, completed: false }, 0, context)).toBeUndefined();
  });

  it('asks for the 2-star coins first', () => {
    expect(starHint({ ...perfect, coinsCollected: 3 }, 1, context)).toBe(
      'Collect 11 coins for ★★.',
    );
  });

  it('names the one missing thing for 3 stars', () => {
    expect(starHint({ ...perfect, crashes: 1 }, 2, context)).toBe(
      'Finish without crashing for ★★★.',
    );
    expect(starHint({ ...perfect, timeMs: 31_000 }, 2, context)).toBe('Beat par (0:30.0) for ★★★.');
    expect(starHint({ ...perfect, coinsCollected: 14 }, 2, context)).toBe(
      'Collect all 15 coins for ★★★.',
    );
  });

  it('lists several missing things together', () => {
    expect(
      starHint({ ...perfect, coinsCollected: 12, crashes: 2, timeMs: 40_000 }, 2, context),
    ).toBe('Collect all 15 coins, beat par (0:30.0) and finish without crashing for ★★★.');
  });

  it('adds the hits rule only in combat drafts', () => {
    expect(starHint({ ...perfect, hitsTaken: 3 }, 2, context)).toBeUndefined();
    expect(starHint({ ...perfect, hitsTaken: 3 }, 2, { ...context, combat: true })).toBe(
      'Take at most 1 hit for ★★★.',
    );
  });
});
