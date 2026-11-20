import { describe, expect, it } from 'vitest';
import { REFERENCE_MAX_HORIZONTAL_SPEED } from '../levels/levelTypes.js';
import { checkCourse } from './fairness.js';
import { CHUNKS } from './chunks.js';
import { generateSegment, generateZones, type EndlessSegment } from './generator.js';
import { makeRng, mixSeed } from './random.js';
import {
  chunkGapAt,
  coinPoints,
  ENDLESS,
  ENDLESS_GENERATOR_VERSION,
  endlessScore,
  maxDistanceFor,
  metresFor,
  multiplierFor,
  scrollDistanceAt,
  scrollSpeedAt,
  secondsToScroll,
} from './rules.js';
import {
  applyEndlessRun,
  coinsPlacedByZone,
  EMPTY_ENDLESS_STATS,
  endlessCoinsToBank,
  endlessZoneFact,
  endlessZoneLabel,
  isEndlessUnlocked,
  mergeEndlessStats,
  plausibleEndlessStats,
  validateEndlessRun,
  type EndlessRunSubmission,
} from './validation.js';
import { segmentPlan, zoneIndexAt, zonePlan, type EndlessObstacleType } from './zones.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => mixSeed(2026, i));

/** Time spent in zone z at the scroll speed (the scroll trails the ship's x by startX). */
function zoneSeconds(z: number): number {
  const plan = zonePlan(z);
  const from = Math.max(0, plan.startPx - ENDLESS.startX);
  return secondsToScroll(plan.endPx - ENDLESS.startX) - secondsToScroll(from);
}

describe('Deep Space Run: generator determinism', () => {
  it('builds the same segment for the same seed and index', () => {
    for (const seed of SEEDS.slice(0, 5)) {
      for (const index of [0, 1, 5, 40, 120]) {
        expect(generateSegment(seed, index)).toEqual(generateSegment(seed, index));
      }
    }
  });

  it('builds different courses for different seeds', () => {
    const a = generateZones(1, 4).flatMap((s) => s.asteroids.map((r) => [r.x, r.y]));
    const b = generateZones(2, 4).flatMap((s) => s.asteroids.map((r) => [r.x, r.y]));
    expect(a).not.toEqual(b);
  });

  it('does not depend on the order segments are generated in', () => {
    const forward = [3, 4, 5].map((i) => generateSegment(9, i));
    const backward = [5, 4, 3].map((i) => generateSegment(9, i)).reverse();
    expect(forward).toEqual(backward);
  });

  it('has a deterministic random stream', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    expect([a.next(), a.next(), a.int(1, 6)]).toEqual([b.next(), b.next(), b.int(1, 6)]);
    expect(ENDLESS_GENERATOR_VERSION).toBe(1);
  });
});

describe('Deep Space Run: curves', () => {
  it('starts the scroll comfortably and rises smoothly to a cap below 90% of top speed', () => {
    expect(scrollSpeedAt(0)).toBe(ENDLESS.startSpeed);
    let previous = scrollSpeedAt(0);
    for (let d = 5000; d <= 2_000_000; d += 5000) {
      const v = scrollSpeedAt(d);
      expect(v).toBeGreaterThan(previous);
      expect(v - previous).toBeLessThan(15); // no jumps
      expect(v).toBeLessThanOrEqual(0.9 * REFERENCE_MAX_HORIZONTAL_SPEED);
      previous = v;
    }
    expect(ENDLESS.speedCap).toBeLessThanOrEqual(0.9 * REFERENCE_MAX_HORIZONTAL_SPEED);
  });

  it('integrates the speed exactly (scrollDistanceAt / secondsToScroll)', () => {
    let s = 0;
    const dt = 0.001;
    for (let t = 0; t < 120; t += dt) s += scrollSpeedAt(s + (scrollSpeedAt(s) * dt) / 2) * dt;
    expect(scrollDistanceAt(120)).toBeCloseTo(s, -1);
    for (const d of [0, 1000, 50_000, 400_000]) {
      expect(scrollDistanceAt(secondsToScroll(d))).toBeCloseTo(d, 3);
    }
  });

  it('makes the course denser with distance', () => {
    let previous = Infinity;
    for (let d = 0; d <= 500_000; d += 10_000) {
      const gap = chunkGapAt(d);
      expect(gap).toBeLessThan(previous);
      expect(gap).toBeGreaterThanOrEqual(ENDLESS.gapMin);
      previous = gap;
    }
    expect(chunkGapAt(0)).toBe(ENDLESS.gapStart);
  });
});

describe('Deep Space Run: zones', () => {
  it('runs through the Solar System, warps to the exoplanets, then starts a second lap', () => {
    const names = Array.from({ length: 13 }, (_, z) => zonePlan(z).def.name);
    expect(names).toEqual([
      'Mercury',
      'Venus',
      'Earth',
      'Mars',
      'Jupiter',
      'Saturn',
      'Uranus',
      'Neptune',
      'HR 8799',
      '55 Cancri',
      'TRAPPIST-1',
      'Kepler-90',
      'Mercury',
    ]);
    expect(zonePlan(8).def.warp).toBe(true);
    expect(zonePlan(12).lap).toBe(2);
    expect(endlessZoneLabel(5)).toBe('Saturn');
    expect(endlessZoneLabel(12)).toBe('Deep Space 2 · Mercury');
  });

  it('times zones at 45–75 s, the first one 35–40 s', () => {
    expect(zoneSeconds(0)).toBeGreaterThanOrEqual(35);
    expect(zoneSeconds(0)).toBeLessThanOrEqual(40);
    for (let z = 1; z < 24; z++) {
      expect(zoneSeconds(z), `zone ${z}`).toBeGreaterThanOrEqual(45);
      expect(zoneSeconds(z), `zone ${z}`).toBeLessThanOrEqual(75);
    }
  });

  it('second lap is faster than the first', () => {
    expect(scrollSpeedAt(zonePlan(12).startPx)).toBeGreaterThan(
      scrollSpeedAt(zonePlan(11).startPx),
    );
  });

  it('lays segments end to end and maps positions back to them', () => {
    let x = 0;
    for (let i = 0; i < 200; i++) {
      const plan = segmentPlan(i);
      expect(plan.startPx).toBe(x);
      expect(plan.endPx).toBeGreaterThan(plan.startPx);
      x = plan.endPx;
      expect(zoneIndexAt(plan.startPx)).toBe(plan.zone.index);
    }
  });

  it('starts every zone with a calm breather: coins, no obstacles or hazards, 4+ seconds', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      for (let z = 0; z < 15; z++) {
        const plan = zonePlan(z);
        const breather = generateSegment(seed, plan.firstSegment);
        expect(breather.kind).toBe('breather');
        expect(breather.asteroids).toEqual([]);
        expect(breather.hazards).toEqual([]);
        expect(breather.coins.length).toBeGreaterThanOrEqual(6);
        expect(plan.breatherPx / scrollSpeedAt(plan.startPx)).toBeGreaterThanOrEqual(4.4);
      }
    }
  });

  it('gives every zone a short banner line from the catalogue', () => {
    expect(endlessZoneFact(5)).toBe(
      "Saturn's rings are made of billions of chunks of ice and rock.",
    );
    expect(endlessZoneFact(8)).toBe(
      'A bright young star circled by four giant planets and two debris belts.',
    );
    for (let z = 0; z < 12; z++) {
      const line = endlessZoneFact(z);
      expect(line.length, `zone ${z}`).toBeGreaterThan(20);
      expect(line.length, `zone ${z}`).toBeLessThanOrEqual(120);
    }
  });
});

describe('Deep Space Run: obstacle types arrive in campaign order', () => {
  const ORDER: [EndlessObstacleType, number][] = [
    ['static', 0],
    ['moving', 1],
    ['debris', 2],
    ['diagonal', 3],
    ['wind', 4],
    ['dust', 6],
    ['well', 9],
    ['dark', 10],
  ];

  it('never shows a type before its zone, and shows it in that zone', () => {
    const firstSeen = new Map<EndlessObstacleType, number>();
    for (const seed of SEEDS.slice(0, 20)) {
      for (const seg of generateZones(seed, 12)) {
        for (const t of seg.types) {
          firstSeen.set(t, Math.min(firstSeen.get(t) ?? Infinity, seg.zoneIndex));
        }
      }
    }
    for (const [type, zone] of ORDER) expect(firstSeen.get(type), type).toBe(zone);
  });

  it('never uses flares, geysers or combat', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      for (const seg of generateZones(seed, 15)) {
        for (const h of seg.hazards) expect(['wind', 'dust', 'well', 'dark']).toContain(h.type);
      }
    }
  });

  it('tags every chunk with a known zone and tier', () => {
    expect(new Set(CHUNKS.map((c) => c.id)).size).toBe(CHUNKS.length);
    for (const c of CHUNKS) {
      expect(c.earliestZone).toBeGreaterThanOrEqual(0);
      expect(c.earliestZone).toBeLessThan(12);
      expect([1, 2, 3]).toContain(c.tier);
      expect(c.uses.length).toBeGreaterThan(0);
    }
  });
});

describe('Deep Space Run: fairness', () => {
  it('keeps a safe path through the first 15 zones for 60 seeds', () => {
    for (const seed of SEEDS) {
      const problems = checkCourse(generateZones(seed, 15));
      expect(problems, `seed ${seed}`).toEqual([]);
    }
  });

  const segment = (over: Partial<EndlessSegment>): EndlessSegment => ({
    index: 1,
    kind: 'course',
    zoneIndex: 0,
    startPx: 0,
    endPx: 2400,
    asteroids: [],
    coins: [],
    hazards: [],
    shields: [],
    chunks: [],
    types: [],
    ...over,
  });
  const rock = (id: string, x: number, y: number, radius: number) => ({
    id,
    x,
    y,
    radius,
    spinDegPerSec: 0,
  });

  it('catches a wall with no way through', () => {
    const wall = [100, 300, 500, 700].map((y, i) => rock(`w${i}`, 1200, y, 110));
    const problems = checkCourse([segment({ asteroids: wall })]);
    expect(problems.some((p) => p.includes('passage'))).toBe(true);
    expect(problems.some((p) => p.includes('no safe path'))).toBe(true);
  });

  it('catches a swing too fast to make at the scroll speed', () => {
    // Pass under a low-hanging rock, then over a high floor 120 px later: a 600 px climb.
    const rocks = [rock('a', 1000, 200, 300), rock('b', 1120, 830, 600)];
    const problems = checkCourse([segment({ asteroids: rocks })]);
    expect(problems.some((p) => p.includes('no safe path'))).toBe(true);
  });

  it('treats a moving rock by its whole sweep', () => {
    // A rock bobbing over the full sky height blocks every height in its column.
    const sweeper = {
      ...rock('m', 1200, 20, 40),
      patrol: {
        points: [
          { x: 1200, y: 20 },
          { x: 1200, y: 810 },
        ],
        speed: 60,
      },
    };
    expect(
      checkCourse([segment({ asteroids: [sweeper] })]).some((p) => p.includes('no safe path')),
    ).toBe(true);
  });

  it('applies the level rules: coin clearance, calm breathers, gentle hazards', () => {
    const problems = checkCourse([
      segment({
        kind: 'breather',
        asteroids: [rock('r', 1000, 400, 60)],
        coins: [{ id: 'c', x: 1010, y: 410 }],
        hazards: [{ type: 'wind', id: 'w', fromX: 100, toX: 900, force: { x: 600, y: 0 } }],
      }),
    ]);
    expect(problems.some((p) => p.includes('breather'))).toBe(true);
    expect(problems.some((p) => p.includes('too close to rock'))).toBe(true);
    expect(problems.some((p) => p.includes('too strong'))).toBe(true);
  });

  it('never places more coins than the anti-cheat bound assumes', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      for (const seg of generateZones(seed, 15)) {
        expect(seg.coins.length).toBeLessThanOrEqual(
          (seg.endPx - seg.startPx) * ENDLESS.maxCoinsPerPx,
        );
      }
    }
  });

  it('puts shields only in breathers, from Earth on, and not in every zone', () => {
    let shields = 0;
    let breathers = 0;
    for (const seed of SEEDS.slice(0, 20)) {
      for (const seg of generateZones(seed, 12)) {
        if (seg.kind === 'breather') breathers++;
        if (seg.shields.length === 0) continue;
        shields += seg.shields.length;
        expect(seg.kind).toBe('breather');
        expect(seg.zoneIndex).toBeGreaterThanOrEqual(ENDLESS.shieldsFromZone);
      }
    }
    expect(shields).toBeGreaterThan(0);
    expect(shields).toBeLessThan(breathers * 0.6);
  });
});

describe('Deep Space Run: score', () => {
  it('raises the multiplier by 0.25 per zone, capped at 5', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(4)).toBe(2);
    expect(multiplierFor(11)).toBe(3.75);
    expect(multiplierFor(40)).toBe(5);
  });

  it('adds whole metres and multiplied coin points', () => {
    expect(metresFor(1234)).toBe(123);
    expect(coinPoints([3, 0, 1])).toBe(30 + 15);
    expect(coinPoints([0, 1])).toBe(13); // 12.5 rounds up
    expect(endlessScore(5000, [10, 4])).toBe(500 + 100 + 50);
  });
});

describe('Deep Space Run: anti-cheat', () => {
  const seed = 777;
  const durationMs = 150_000;
  const distancePx = Math.round(scrollDistanceAt(durationMs / 1000) + 400);
  const allCoins = coinsPlacedByZone(seed, distancePx);
  const honest = (over: Partial<EndlessRunSubmission> = {}): EndlessRunSubmission => {
    const run = {
      seed,
      generatorVersion: ENDLESS_GENERATOR_VERSION,
      durationMs,
      distancePx,
      coinsByZone: allCoins.map((c) => Math.floor(c * 0.8)),
      score: 0,
      ...over,
    };
    return { ...run, score: over.score ?? endlessScore(run.distancePx, run.coinsByZone) };
  };

  it('accepts an honest run (even with every coin, a screen ahead of the scroll)', () => {
    const check = validateEndlessRun(honest());
    expect(check.ok).toBe(true);
    const all = validateEndlessRun(honest({ coinsByZone: allCoins }));
    expect(all).toMatchObject({ ok: true, furthestZone: allCoins.length - 1 });
    expect(allCoins.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects another generator version', () => {
    expect(validateEndlessRun(honest({ generatorVersion: 99 }))).toEqual({
      ok: false,
      code: 'ENDLESS_VERSION',
    });
  });

  it('rejects implausible durations', () => {
    for (const ms of [0, 500, ENDLESS.maxDurationMs + 1, Number.NaN]) {
      expect(validateEndlessRun(honest({ durationMs: ms })).ok).toBe(false);
    }
    expect(validateEndlessRun(honest({ durationMs: 10 }))).toEqual({
      ok: false,
      code: 'ENDLESS_DURATION',
    });
  });

  it('rejects a distance the scroll cannot cover in that time', () => {
    const tooFar = Math.ceil(maxDistanceFor(durationMs)) + 1;
    expect(validateEndlessRun(honest({ distancePx: tooFar, coinsByZone: [] }))).toEqual({
      ok: false,
      code: 'ENDLESS_DISTANCE',
    });
    expect(validateEndlessRun(honest({ distancePx: -5 }))).toEqual({
      ok: false,
      code: 'ENDLESS_DISTANCE',
    });
  });

  it('rejects coins for zones the run never reached', () => {
    expect(validateEndlessRun(honest({ coinsByZone: [...allCoins, 1] }))).toEqual({
      ok: false,
      code: 'ENDLESS_ZONES',
    });
    expect(validateEndlessRun(honest({ coinsByZone: [-1] }))).toEqual({
      ok: false,
      code: 'ENDLESS_ZONES',
    });
  });

  it('rejects more coins than the course placed', () => {
    const greedy = [...allCoins];
    greedy[1] = (greedy[1] ?? 0) + 1;
    expect(validateEndlessRun(honest({ coinsByZone: greedy }))).toEqual({
      ok: false,
      code: 'ENDLESS_COINS',
    });
    // Coins far beyond the ship are out of reach even in a zone it reached.
    const short = honest({ distancePx: 1000, durationMs: 20_000, coinsByZone: [allCoins[0] ?? 0] });
    expect(validateEndlessRun(short)).toEqual({ ok: false, code: 'ENDLESS_COINS' });
  });

  it('rejects a score that does not match the formula', () => {
    const run = honest();
    expect(validateEndlessRun({ ...run, score: run.score + 1 })).toEqual({
      ok: false,
      code: 'ENDLESS_SCORE',
    });
  });
});

describe('Deep Space Run: bests, coins, merge and unlock', () => {
  it('improves each best on its own and counts runs', () => {
    const first = applyEndlessRun(EMPTY_ENDLESS_STATS, {
      score: 900,
      distanceM: 600,
      furthestZone: 0,
    });
    expect(first.stats).toEqual({ bestScore: 900, bestDistanceM: 600, furthestZone: 0, runs: 1 });
    expect(first.newBest).toEqual({ score: true, distance: true, zone: true });
    const second = applyEndlessRun(first.stats, { score: 800, distanceM: 700, furthestZone: 1 });
    expect(second.stats).toEqual({ bestScore: 900, bestDistanceM: 700, furthestZone: 1, runs: 2 });
    expect(second.newBest).toEqual({ score: false, distance: true, zone: true });
  });

  it('caps banked endless coins per day', () => {
    expect(endlessCoinsToBank(50, 0)).toBe(50);
    expect(endlessCoinsToBank(50, ENDLESS.dailyCoinCap - 20)).toBe(20);
    expect(endlessCoinsToBank(50, ENDLESS.dailyCoinCap)).toBe(0);
  });

  it('checks merged guest bests for plausibility', () => {
    expect(plausibleEndlessStats(EMPTY_ENDLESS_STATS)).toBe(true);
    const ok = {
      bestScore: 2000,
      bestDistanceM: 1500,
      furthestZone: zoneIndexAt(ENDLESS.startX + 15000),
      runs: 3,
    };
    expect(plausibleEndlessStats(ok)).toBe(true);
    expect(plausibleEndlessStats({ ...ok, bestScore: 10_000_000 })).toBe(false);
    expect(plausibleEndlessStats({ ...ok, furthestZone: 11 })).toBe(false);
    expect(plausibleEndlessStats({ ...ok, runs: -1 })).toBe(false);
    expect(plausibleEndlessStats({ ...ok, bestScore: 1.5 })).toBe(false);
  });

  it('merges bests field by field and adds runs', () => {
    expect(
      mergeEndlessStats(
        { bestScore: 100, bestDistanceM: 900, furthestZone: 2, runs: 4 },
        { bestScore: 300, bestDistanceM: 200, furthestZone: 1, runs: 2 },
      ),
    ).toEqual({ bestScore: 300, bestDistanceM: 900, furthestZone: 2, runs: 6 });
  });

  it('unlocks after Earth, or with every level unlocked', () => {
    const record = {
      bestStars: 1 as const,
      bestTimeMs: 30000,
      bestCoins: 5,
      bestScore: 500,
      completions: 1,
    };
    expect(isEndlessUnlocked({ levels: {} })).toBe(false);
    expect(isEndlessUnlocked({ levels: { 'sol-venus-demo': record } })).toBe(false);
    expect(isEndlessUnlocked({ levels: { 'sol-earth': record } })).toBe(true);
    expect(isEndlessUnlocked({ levels: {} }, { unlockAll: true })).toBe(true);
  });
});
