import { describe, expect, it } from 'vitest';
import {
  coinsPlacedByZone,
  ENDLESS,
  generateSegment,
  scrollDistanceAt,
  validateEndlessRun,
  zonePlan,
  type ProgressState,
} from '@space-mission/shared';
import {
  ANDROMEDA_TEASER,
  BestPassTracker,
  bestMarkerX,
  DESPAWN_BEHIND_PX,
  EDGES,
  edgeAdjustedSpeed,
  EndlessRunTracker,
  endlessOpen,
  SegmentWindow,
  SPAWN_AHEAD_PX,
  zoneBanner,
} from './endlessLogic';

describe('EndlessRunTracker', () => {
  it('tracks distance, zone changes, coins per zone and the score', () => {
    const t = new EndlessRunTracker(5);
    expect(t.zone).toBe(0);
    expect(t.update(ENDLESS.startX + 1000)).toBeNull();
    expect(t.distanceM).toBe(100);
    t.collect(0);
    t.collect(0);
    const venus = zonePlan(1).startPx;
    expect(t.update(venus + 10)).toBe(1);
    t.collect(1);
    expect(t.coinsByZone).toEqual([2, 1]);
    expect(t.multiplier).toBe(1.25);
    expect(t.score).toBe(Math.floor((venus + 10 - ENDLESS.startX) / 10) + 20 + 13);
    // Moving back never reduces the distance.
    t.update(ENDLESS.startX);
    expect(t.distancePx).toBe(venus + 10 - ENDLESS.startX);
  });

  it('lists a zero for zones with no coins, so the server sees every zone reached', () => {
    const t = new EndlessRunTracker(5);
    t.update(zonePlan(2).startPx + 5);
    expect(t.coinsByZone).toEqual([0, 0, 0]);
  });

  it('builds a submission the server accepts', () => {
    const seed = 31;
    const t = new EndlessRunTracker(seed);
    const durationMs = 80_000;
    const x = ENDLESS.startX + scrollDistanceAt(durationMs / 1000) + 300;
    t.update(x);
    coinsPlacedByZone(seed, x - ENDLESS.startX).forEach((n, zone) => {
      for (let i = 0; i < Math.floor(n / 2); i++) t.collect(zone);
    });
    const check = validateEndlessRun(t.submission(durationMs));
    expect(check.ok).toBe(true);
  });
});

describe('SegmentWindow', () => {
  it('builds segments ahead of the view and releases them behind it', () => {
    const w = new SegmentWindow(7, generateSegment);
    const first = w.update(0, 1600);
    expect(first.spawn.length).toBeGreaterThan(0);
    expect(first.spawn[0]?.index).toBe(0);
    const lastBuilt = first.spawn.at(-1);
    expect(lastBuilt && lastBuilt.startPx).toBeLessThan(1600 + SPAWN_AHEAD_PX);
    expect(first.despawn).toEqual([]);

    // Far along: everything behind is released, so the window stays small.
    let released = 0;
    for (let left = 0; left <= 60_000; left += 400) released += w.update(left, 1600).despawn.length;
    expect(released).toBeGreaterThan(5);
    expect(w.size).toBeLessThanOrEqual(4);
  });

  it('never releases a segment that is still on screen', () => {
    const w = new SegmentWindow(7, generateSegment);
    for (let left = 0; left <= 30_000; left += 250) {
      for (const seg of w.update(left, 1600).despawn) {
        expect(seg.endPx).toBeLessThan(left - DESPAWN_BEHIND_PX);
      }
    }
  });

  it('starts at the right segment for a dev start zone', () => {
    const start = zonePlan(4).startPx;
    const w = new SegmentWindow(7, generateSegment, start);
    expect(w.update(start, 1600).spawn[0]?.index).toBe(zonePlan(4).firstSegment);
  });
});

describe('screen edges', () => {
  const view = 1600;
  it('eases the ship forward near the left wall, up to the scroll speed', () => {
    const atWall = edgeAdjustedSpeed(0, 1000 + EDGES.leftWall, 1000, 300, view);
    expect(atWall).toBe(300);
    const halfway = edgeAdjustedSpeed(
      0,
      1000 + EDGES.leftWall + EDGES.leftSoftZone / 2,
      1000,
      300,
      view,
    );
    expect(halfway).toBeCloseTo(150);
    expect(edgeAdjustedSpeed(0, 1600, 1000, 300, view)).toBe(0); // mid-screen: untouched
    expect(edgeAdjustedSpeed(500, 1000 + EDGES.leftWall, 1000, 300, view)).toBe(500);
  });

  it('eases forward speed down to the scroll speed at the right limit (soft, never backwards)', () => {
    const limit = 1000 + view - EDGES.rightMargin;
    expect(edgeAdjustedSpeed(560, limit, 1000, 300, view)).toBe(300);
    const before = edgeAdjustedSpeed(560, limit - EDGES.rightSoftZone / 2, 1000, 300, view);
    expect(before).toBeCloseTo(430);
    expect(edgeAdjustedSpeed(200, limit, 1000, 300, view)).toBe(200);
  });
});

describe('"Your best" marker', () => {
  it('stands at the best distance', () => {
    expect(bestMarkerX(0)).toBeNull();
    expect(bestMarkerX(250)).toBe(ENDLESS.startX + 2500);
  });

  it('says "New best!" once, only when beating a previous best', () => {
    const t = new BestPassTracker(300);
    expect(t.update(299)).toBe(false);
    expect(t.update(301)).toBe(true);
    expect(t.update(400)).toBe(false);
    expect(new BestPassTracker(0).update(50)).toBe(false);
  });
});

describe('zone banners', () => {
  it('names the zone with a catalogue line, the warp jump and the second lap', () => {
    expect(zoneBanner(5)).toEqual({
      title: 'Now passing Saturn',
      line: "Saturn's rings are made of billions of chunks of ice and rock.",
    });
    expect(zoneBanner(8).extra).toBe('Warp jump to HR 8799');
    expect(zoneBanner(12)).toMatchObject({ title: 'Deep Space: lap 2', extra: ANDROMEDA_TEASER });
  });
});

describe('access', () => {
  const earth = {
    bestStars: 1 as const,
    bestTimeMs: 1,
    bestCoins: 1,
    bestScore: 1,
    completions: 1,
  };
  const none: ProgressState = { levels: {} };
  it('opens after Earth, in review mode and in dev builds', () => {
    expect(endlessOpen(none, {}, false)).toBe(false);
    expect(endlessOpen({ levels: { 'sol-earth': earth } }, {}, false)).toBe(true);
    expect(endlessOpen(none, { unlockAll: true }, false)).toBe(true);
    expect(endlessOpen(none, {}, true)).toBe(true);
  });
});
