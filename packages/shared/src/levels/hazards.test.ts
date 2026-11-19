import { describe, expect, it } from 'vitest';
import { coins, dark, dust, flare, geyser, well, wind } from './builders.js';
import {
  DARKNESS_LIMITS,
  DEFAULT_LEVEL_START,
  HAZARD_LIMITS,
  REFERENCE_MAX_HORIZONTAL_SPEED,
  type LevelDefinition,
} from './levelTypes.js';
import { hazardSpan, validateLevel } from './validateLevel.js';
import {
  darknessAt,
  darkOutlineAlpha,
  dustDensityAt,
  fastestPossibleSeconds,
  flarePhase,
  geyserHeightAt,
  geyserPhase,
  inGeyser,
  isShadowed,
  gustFactor,
  rampWeight,
  stepDrift,
  WELL_PEAK_WEIGHT,
  wellCentre,
  wellMoveSpeed,
  wellPull,
  wellWeight,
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

describe('geysers', () => {
  const g = geyser('g', 2000, 400, { period: 5, warn: 1.4, erupt: 1.6 });
  it('cycles idle → warning → eruption', () => {
    expect(geyserPhase(g, 0).state).toBe('idle');
    expect(geyserPhase(g, 2.5).state).toBe('warning');
    expect(geyserPhase(g, 3.5).state).toBe('active');
    expect(geyserPhase(g, 5.1).state).toBe('idle');
  });

  it('always warns before erupting', () => {
    for (let t = 0; t < 20; t += 0.05) {
      if (geyserPhase(g, t).state === 'active')
        expect(geyserPhase(g, t - 1.3).state).not.toBe('idle');
    }
  });

  it('rises, holds and sinks; only hurts inside the column', () => {
    expect(geyserHeightAt(g, 3.4 + 0.25)).toBeCloseTo(400);
    expect(geyserHeightAt(g, 2)).toBe(0);
    expect(inGeyser(g, 4, 2000, 700, 14)).toBe(true);
    expect(inGeyser(g, 4, 2000, 200, 14)).toBe(false);
    expect(inGeyser(g, 4, 2200, 700, 14)).toBe(false);
    expect(inGeyser(g, 1, 2000, 700, 14)).toBe(false);
  });

  it('can be offset', () => {
    const later = geyser('g', 2000, 400, { period: 5, offset: 2 });
    expect(geyserPhase(later, 3.5).state).toBe('idle');
  });
});

describe('flares', () => {
  const f = flare('f', 1000, 3000, { period: 9, warn: 3, duration: 1.2 });
  it('warns for 3 s, then burns for 1.2 s', () => {
    expect(flarePhase(f, 1).state).toBe('idle');
    const warning = flarePhase(f, 5);
    expect(warning.state).toBe('warning');
    expect(warning.remaining).toBeCloseTo(2.8);
    expect(flarePhase(f, 8.5).state).toBe('active');
  });

  it('is blocked by an obstacle directly above the ship', () => {
    const rocks = [{ x: 2000, y: 300, radius: 80 }];
    expect(isShadowed(2000, 600, rocks)).toBe(true);
    expect(isShadowed(2060, 600, rocks)).toBe(true);
    expect(isShadowed(2070, 600, rocks)).toBe(false); // beyond 0.8 × radius
    expect(isShadowed(2000, 200, rocks)).toBe(false); // above the rock
  });
});

describe('gravity wells', () => {
  const w = well('w1', 2000, 450, 250, 400);

  it('pulls towards the centre, fading to zero at the ring and at the centre', () => {
    expect(wellWeight(0)).toBe(0);
    expect(wellWeight(1)).toBe(0);
    expect(wellWeight(1.5)).toBe(0);
    expect(wellWeight(0.5)).toBeGreaterThan(0);
    const left = wellPull(w, 1850, 450, 0);
    expect(left.x).toBeGreaterThan(0); // towards the centre (rightwards)
    expect(left.y).toBeCloseTo(0, 6);
    const above = wellPull(w, 2000, 300, 0);
    expect(above.y).toBeGreaterThan(0); // downwards, towards the centre
    expect(wellPull(w, 2000, 450, 0)).toEqual({ x: 0, y: 0 });
    expect(wellPull(w, 2300, 450, 0)).toEqual({ x: 0, y: 0 });
  });

  it('never pulls harder than its strength (peak exactly at the core edge)', () => {
    let peak = 0;
    for (let d = 1; d < 250; d += 1) {
      const p = wellPull(w, 2000 - d, 450, 0);
      peak = Math.max(peak, Math.hypot(p.x, p.y));
    }
    expect(peak).toBeLessThanOrEqual(400 + 1e-9);
    expect(peak).toBeGreaterThan(390);
    expect(WELL_PEAK_WEIGHT).toBeGreaterThan(0);
  });

  it('pulses with a gust but never pushes away', () => {
    const pulsing = well('w2', 2000, 450, 250, 400, { gust: { periodSeconds: 4, minFactor: 0.2 } });
    const strengths = [0, 1, 2, 3].map((t) => wellPull(pulsing, 1900, 450, t).x);
    expect(Math.min(...strengths)).toBeGreaterThan(0);
    expect(Math.max(...strengths)).toBeGreaterThan(Math.min(...strengths));
  });

  it('adds to the wind push, so the ship drifts but can always escape', () => {
    expect(windAt([w], 1850, 450, 0).x).toBeCloseTo(wellPull(w, 1850, 450, 0).x, 9);
    // Drift settles at pull ÷ damping: the strongest allowed well stays slower than the ship.
    const terminal = HAZARD_LIMITS.maxWellPull / HAZARD_LIMITS.referenceDriftDamping;
    expect(terminal).toBeLessThan(560 * 0.65);
  });

  it('counts a well pulling forwards in the fastest possible time', () => {
    const base: LevelDefinition = {
      id: 'well-test',
      width: 4000,
      start: DEFAULT_LEVEL_START,
      finish: { x: 3750, width: 60 },
      coins: coins([[800, 400]]),
      asteroids: [],
      parTimeSeconds: 30,
      minPlausibleTimeSeconds: 5,
    };
    expect(fastestPossibleSeconds({ ...base, hazards: [w] })).toBeLessThan(
      fastestPossibleSeconds(base),
    );
  });

  it('is validated: radius, pull, pulse and placement', () => {
    const base: LevelDefinition = {
      id: 'well-test',
      width: 4000,
      start: DEFAULT_LEVEL_START,
      finish: { x: 3750, width: 60 },
      coins: coins([[800, 400]]),
      asteroids: [],
      parTimeSeconds: 30,
      minPlausibleTimeSeconds: 5,
    };
    const check = (zone: ReturnType<typeof well>) =>
      validateLevel({ ...base, hazards: [zone] }).join();
    expect(check(w)).toBe('');
    expect(check(well('a', 2000, 450, 50, 300))).toContain('radius');
    expect(check(well('a', 2000, 450, 250, 2000))).toContain('pull');
    expect(
      check(well('a', 2000, 450, 250, 300, { gust: { periodSeconds: 4, minFactor: -0.5 } })),
    ).toContain('never pushes');
    expect(check(well('a', 500, 450, 250, 300))).toContain('too close to the start');
    expect(check(well('a', 3700, 450, 250, 300))).toContain('past the finish');
  });

  it('glides out and back smoothly when it moves, and the pull moves with it', () => {
    const mover = well('m', 2000, 300, 200, 400, { move: { dx: 0, dy: 300, periodSeconds: 12 } });
    expect(wellCentre(mover, 0)).toEqual({ x: 2000, y: 300 });
    expect(wellCentre(mover, 6).y).toBeCloseTo(600, 6); // half a period: fully out
    expect(wellCentre(mover, 12).y).toBeCloseTo(300, 6); // back where it started
    expect(wellCentre(mover, 3).y).toBeCloseTo(450, 6); // eased: halfway at a quarter
    expect(wellMoveSpeed(mover)).toBeCloseTo((Math.PI * 300) / 12, 6);
    expect(wellMoveSpeed(w)).toBe(0);
    // At t = 6 the centre is at y 600: a point at y 650 is pulled upwards, towards it.
    expect(wellPull(mover, 2000, 650, 6).y).toBeLessThan(0);
    expect(wellPull(mover, 2000, 650, 0)).toEqual({ x: 0, y: 0 }); // out of range at t = 0
  });

  it('validates a moving well: speed, period and the whole path inside the level', () => {
    const base: LevelDefinition = {
      id: 'well-move-test',
      width: 4000,
      start: DEFAULT_LEVEL_START,
      finish: { x: 3750, width: 60 },
      coins: coins([[800, 400]]),
      asteroids: [],
      parTimeSeconds: 30,
      minPlausibleTimeSeconds: 5,
    };
    const check = (zone: ReturnType<typeof well>) =>
      validateLevel({ ...base, hazards: [zone] }).join();
    const ok = well('a', 2000, 300, 200, 300, { move: { dx: 400, dy: 0, periodSeconds: 16 } });
    expect(check(ok)).toBe('');
    expect(hazardSpan(ok)).toEqual([1800, 2600]);
    const fast = well('a', 2000, 300, 200, 300, { move: { dx: 400, dy: 0, periodSeconds: 8 } });
    expect(check(fast)).toContain(`faster than ${HAZARD_LIMITS.maxWellMoveSpeed}`);
    const short = well('a', 2000, 300, 200, 300, { move: { dx: 50, dy: 0, periodSeconds: 3 } });
    expect(check(short)).toContain('move period');
    const deep = well('a', 2000, 300, 300, 300, { move: { dx: 0, dy: 600, periodSeconds: 30 } });
    expect(check(deep)).toContain('inside the sky');
    const pastGate = well('a', 3000, 300, 200, 300, {
      move: { dx: 700, dy: 0, periodSeconds: 30 },
    });
    expect(check(pastGate)).toContain('past the finish');
  });
});

describe('darkness', () => {
  const zone = dark('n1', 2000, 4000, 0.8);

  it('eases in and out at the zone edges and is full darkness in the middle', () => {
    expect(darknessAt([zone], 1900)).toBe(0);
    expect(darknessAt([zone], 2150)).toBeCloseTo(0.4, 6); // halfway up the 300 px ramp
    expect(darknessAt([zone], 3000)).toBeCloseTo(0.8, 6);
    expect(darknessAt([zone], 4100)).toBe(0);
    expect(darknessAt([zone, dark('n2', 2500, 3500, 0.5)], 3000)).toBeCloseTo(0.8, 6);
    expect(darknessAt(undefined, 3000)).toBe(0);
  });

  it('pushes nothing and adds no tailwind (visibility only)', () => {
    expect(windAt([zone], 3000, 400, 0)).toEqual({ x: 0, y: 0 });
  });

  it('shows outlines fully in the light and fades them out by the outline range', () => {
    expect(darkOutlineAlpha(0)).toBe(1);
    expect(darkOutlineAlpha(DARKNESS_LIMITS.lightRadiusPx)).toBe(1);
    expect(darkOutlineAlpha(DARKNESS_LIMITS.outlineRangePx)).toBe(0);
    const mid = (DARKNESS_LIMITS.lightRadiusPx + DARKNESS_LIMITS.outlineRangePx) / 2;
    expect(darkOutlineAlpha(mid)).toBeCloseTo(0.5, 6);
  });

  it('never hides an obstacle until too late: clearly visible 1.5 s ahead at full speed', () => {
    const reactionPx = REFERENCE_MAX_HORIZONTAL_SPEED * 1.5; // 840 px
    expect(darkOutlineAlpha(reactionPx * 0.75)).toBeGreaterThan(0.3); // ~630 px: well visible
    expect(darkOutlineAlpha(reactionPx)).toBeGreaterThan(0); // already fading in at 840 px
    expect(DARKNESS_LIMITS.outlineRangePx).toBeGreaterThanOrEqual(reactionPx);
  });

  it('is validated: darkness must stay below full black', () => {
    const base: LevelDefinition = {
      id: 'dark-test',
      width: 5000,
      start: DEFAULT_LEVEL_START,
      finish: { x: 4750, width: 60 },
      coins: coins([[800, 400]]),
      asteroids: [],
      parTimeSeconds: 30,
      minPlausibleTimeSeconds: 5,
    };
    const check = (z: ReturnType<typeof dark>) => validateLevel({ ...base, hazards: [z] }).join();
    expect(check(zone)).toBe('');
    expect(check(dark('n', 2000, 4000, 1))).toContain(`(0, ${HAZARD_LIMITS.maxDarkness}]`);
    expect(check(dark('n', 2000, 4000, 0))).toContain('darkness');
    expect(check(dark('n', 500, 4000, 0.5))).toContain('too close to the start');
  });
});
