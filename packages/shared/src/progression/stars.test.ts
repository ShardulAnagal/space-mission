import { describe, expect, it } from 'vitest';
import {
  calculateScore,
  calculateStars,
  coinsForTwoStars,
  meetsCoinPercent,
  STAR_RULES,
} from './stars.js';

const level = { isDemo: false, parTimeSeconds: 40 };
const run = (coinsCollected: number, coinsTotal: number, timeMs: number, completed = true) => ({
  completed,
  coinsCollected,
  coinsTotal,
  timeMs,
});

describe('calculateStars', () => {
  it('gives 0 stars for a crash', () => {
    expect(calculateStars(run(10, 10, 1000, false), level)).toBe(0);
  });

  it('gives 1 star for completing with few coins', () => {
    expect(calculateStars(run(0, 10, 99_000), level)).toBe(1);
    expect(calculateStars(run(6, 10, 10_000), level)).toBe(1);
  });

  it('gives 2 stars at exactly 70% of the coins', () => {
    expect(STAR_RULES.twoStarCoinPercent).toBe(70);
    expect(calculateStars(run(7, 10, 99_000), level)).toBe(2);
    expect(calculateStars(run(6, 10, 99_000), level)).toBe(1);
  });

  it('handles 70% boundaries that are not whole coins', () => {
    // 70% of 13 = 9.1, so 9 is not enough and 10 is.
    expect(calculateStars(run(9, 13, 99_000), level)).toBe(1);
    expect(calculateStars(run(10, 13, 99_000), level)).toBe(2);
    expect(coinsForTwoStars(13)).toBe(10);
    expect(coinsForTwoStars(10)).toBe(7);
  });

  it('gives 3 stars for all coins at exactly par time', () => {
    expect(calculateStars(run(10, 10, 40_000), level)).toBe(3);
  });

  it('gives 2 stars for all coins just over par', () => {
    expect(calculateStars(run(10, 10, 40_001), level)).toBe(2);
  });

  it('needs every coin for 3 stars, however fast', () => {
    expect(calculateStars(run(9, 10, 5_000), level)).toBe(2);
  });

  it('never awards stars on training levels', () => {
    const demo = { isDemo: true, parTimeSeconds: 40 };
    expect(calculateStars(run(10, 10, 1_000), demo)).toBe(0);
    expect(calculateStars(run(0, 10, 1_000), demo)).toBe(0);
  });

  it('accepts custom thresholds', () => {
    const rules = {
      twoStarCoinPercent: 50,
      threeStarCoinPercent: 90,
      threeStarMaxCrashes: 0,
      threeStarMaxHits: 1,
    };
    expect(calculateStars(run(5, 10, 99_000), level, rules)).toBe(2);
    expect(calculateStars(run(9, 10, 40_000), level, rules)).toBe(3);
  });

  it('needs zero crashes for 3 stars (and crashes never cost the other stars)', () => {
    const perfect = { ...run(10, 10, 30_000) };
    expect(calculateStars({ ...perfect, crashes: 0 }, level)).toBe(3);
    expect(calculateStars({ ...perfect, crashes: 1 }, level)).toBe(2);
    expect(calculateStars({ ...run(7, 10, 30_000), crashes: 5 }, level)).toBe(2);
    expect(calculateStars({ ...run(1, 10, 30_000), crashes: 5 }, level)).toBe(1);
    // Older clients sent no crash count: treated as 0.
    expect(calculateStars(perfect, level)).toBe(3);
    expect(STAR_RULES.threeStarMaxCrashes).toBe(0);
  });
});

describe('meetsCoinPercent', () => {
  it('uses exact integer maths', () => {
    expect(meetsCoinPercent(7, 10, 70)).toBe(true);
    expect(meetsCoinPercent(69, 100, 70)).toBe(false);
    expect(meetsCoinPercent(0, 0, 70)).toBe(true);
  });
});

describe('calculateScore', () => {
  it('is coins × 100 plus 50 points per second under par', () => {
    expect(calculateScore(10, 30_000, 40)).toBe(1000 + 500);
    expect(calculateScore(10, 39_990, 40)).toBe(1000 + 1); // 0.01 s × 50 = 0.5 → rounds to 1
  });

  it('gives no time bonus at or over par', () => {
    expect(calculateScore(7, 40_000, 40)).toBe(700);
    expect(calculateScore(7, 90_000, 40)).toBe(700);
    expect(calculateScore(0, 90_000, 40)).toBe(0);
  });
});

describe('combat stars', () => {
  const combat = { isDemo: false, parTimeSeconds: 40, combat: true };
  it('needs at most one hit for 3 stars', () => {
    expect(calculateStars({ ...run(10, 10, 30_000), hitsTaken: 1 }, combat)).toBe(3);
    expect(calculateStars({ ...run(10, 10, 30_000), hitsTaken: 2 }, combat)).toBe(2);
    expect(calculateStars({ ...run(7, 10, 30_000), hitsTaken: 5 }, combat)).toBe(2);
  });

  it('ignores hits on non-combat levels', () => {
    expect(calculateStars({ ...run(10, 10, 30_000), hitsTaken: 5 }, level)).toBe(3);
  });

  it('adds enemy points to the score', () => {
    expect(calculateScore(10, 30_000, 40, 750)).toBe(1000 + 500 + 750);
  });
});
