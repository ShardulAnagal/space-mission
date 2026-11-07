import { describe, expect, it } from 'vitest';
import { dust, wind } from './builders.js';
import {
  dustDensityAt,
  fastestPossibleSeconds,
  gustFactor,
  rampWeight,
  stepDrift,
  windAt,
} from './hazards.js';

describe('gustFactor', () => {
  it('is 1 without a gust and swings smoothly between minFactor and 1', () => {
    expect(gustFactor(undefined, 5)).toBe(1);
    const gust = { periodSeconds: 4, minFactor: 0.2 };
    expect(gustFactor(gust, 0)).toBeCloseTo(0.6); // mid-swing
    expect(gustFactor(gust, 1)).toBeCloseTo(1); // peak
    expect(gustFactor(gust, 3)).toBeCloseTo(0.2); // trough
    expect(gustFactor({ ...gust, phase: 0.25 }, 0)).toBeCloseTo(1);
  });
});

describe('rampWeight', () => {
  it('ramps in over the edge distance, is full inside, and zero outside', () => {
    expect(rampWeight(999, 1000, 2000, 160)).toBe(0);
    expect(rampWeight(1080, 1000, 2000, 160)).toBeCloseTo(0.5);
    expect(rampWeight(1500, 1000, 2000, 160)).toBe(1);
    expect(rampWeight(1960, 1000, 2000, 160)).toBeCloseTo(0.25);
    expect(rampWeight(2000, 1000, 2000, 160)).toBe(0);
  });
});

describe('windAt', () => {
  const zones = [
    wind('w1', 1000, 2000, 400, -100),
    dust('d1', 3000, 4000, 0.6, { push: { x: -300, y: 0 } }),
  ];

  it('pushes only inside zones, at full strength away from the edges', () => {
    expect(windAt(zones, 500, 400, 0)).toEqual({ x: 0, y: 0 });
    expect(windAt(zones, 1500, 400, 0)).toEqual({ x: 400, y: -100 });
    expect(windAt(zones, 3500, 400, 0)).toEqual({ x: -300, y: 0 });
  });

  it('respects vertical bands', () => {
    const band = [wind('w1', 1000, 2000, 400, 0, { top: 200, bottom: 500 })];
    expect(windAt(band, 1500, 100, 0).x).toBe(0);
    expect(windAt(band, 1500, 350, 0).x).toBe(400);
  });

  it('scales with gusts', () => {
    const gusty = [wind('w1', 1000, 2000, 400, 0, { gust: { periodSeconds: 4, minFactor: 0 } })];
    expect(windAt(gusty, 1500, 400, 3).x).toBeCloseTo(0);
    expect(windAt(gusty, 1500, 400, 1).x).toBeCloseTo(400);
  });
});

describe('dustDensityAt', () => {
  it('fades in at the storm edge so it is visible before it is thick', () => {
    const zones = [dust('d1', 1000, 3000, 0.8)];
    expect(dustDensityAt(zones, 900)).toBe(0);
    expect(dustDensityAt(zones, 1080)).toBeCloseTo(0.4);
    expect(dustDensityAt(zones, 2000)).toBeCloseTo(0.8);
    expect(dustDensityAt(undefined, 2000)).toBe(0);
  });
});

describe('stepDrift', () => {
  it('approaches push / k and is the same in one step or many', () => {
    const push = { x: 300, y: 0 };
    const once = stepDrift({ x: 0, y: 0 }, push, 1.5, 1);
    let state = { x: 0, y: 0 };
    let travelled = 0;
    for (let i = 0; i < 144; i++) {
      const step = stepDrift(state, push, 1.5, 1 / 144);
      state = step.drift;
      travelled += step.displacement.x;
    }
    expect(state.x).toBeCloseTo(once.drift.x, 9);
    expect(travelled).toBeCloseTo(once.displacement.x, 9);
    expect(stepDrift({ x: 0, y: 0 }, push, 1.5, 60).drift.x).toBeCloseTo(200);
  });

  it('decays drift when the push stops', () => {
    expect(stepDrift({ x: 200, y: 0 }, { x: 0, y: 0 }, 1.5, 10).drift.x).toBeCloseTo(0, 3);
  });
});

describe('fastestPossibleSeconds', () => {
  const level = {
    id: 't',
    width: 4000,
    start: { x: 200, y: 790 },
    finish: { x: 3014, width: 60 },
    coins: [],
    asteroids: [],
    parTimeSeconds: 10,
    minPlausibleTimeSeconds: 1,
  };

  it('is the straight-line time at full speed without wind', () => {
    expect(fastestPossibleSeconds(level)).toBeCloseTo(2800 / 560, 3);
  });

  it('gets shorter with a tailwind (drift adds to the speed cap), not with a headwind', () => {
    const tail = fastestPossibleSeconds({ ...level, hazards: [wind('w', 1000, 2000, 560)] });
    // 1000 px at 560 + 560/2 = 840 px/s instead of 560.
    expect(tail).toBeCloseTo(1800 / 560 + 1000 / 840, 2);
    const head = fastestPossibleSeconds({ ...level, hazards: [wind('w', 1000, 2000, -560)] });
    expect(head).toBeCloseTo(2800 / 560, 3);
  });

  it('counts a headwind whose gusts reverse it', () => {
    const reversing = wind('w', 1000, 2000, -400, 0, {
      gust: { periodSeconds: 4, minFactor: -0.5 },
    });
    expect(fastestPossibleSeconds({ ...level, hazards: [reversing] })).toBeCloseTo(
      1800 / 560 + 1000 / 660,
      2,
    );
  });
});
