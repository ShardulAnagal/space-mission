/**
 * Fairness check for generated Deep Space Run courses: the level rules (passage gaps, coin
 * clearance, hazard limits) plus a safe-path check at the scroll speed. See docs/DEEP-SPACE-RUN.md.
 */
import { COIN_RADIUS, LEVEL_GROUND_Y, type AsteroidSpawn } from '../levels/levelTypes.js';
import { hazardLimitProblems, largestGapAt, LEVEL_RULES } from '../levels/validateLevel.js';
import type { EndlessSegment } from './generator.js';
import { ENDLESS, ENDLESS_FAIRNESS, ENDLESS_HAZARD_LIMITS, scrollSpeedAt } from './rules.js';

type Interval = [number, number];

/** Something that blocks heights in the columns it spans. */
interface Blocker {
  minX: number;
  maxX: number;
  /** Blocked [top, bottom] in column x, or null. */
  at(x: number): Interval | null;
}

/** Circle of radius r at (cx, cy) as a blocker. */
function circleBlocker(cx: number, cy: number, r: number): Blocker {
  return {
    minX: cx - r,
    maxX: cx + r,
    at(x) {
      const dx = x - cx;
      if (Math.abs(dx) >= r) return null;
      const half = Math.sqrt(r * r - dx * dx);
      return [cy - half, cy + half];
    },
  };
}

/** Every position a rock can reach: its patrol path sampled finely, as circles. */
function rockBlockers(rock: AsteroidSpawn, pad: number): Blocker[] {
  const r = rock.radius + pad;
  const points = rock.patrol?.points ?? [{ x: rock.x, y: rock.y }];
  const out: Blocker[] = [];
  const step = ENDLESS_FAIRNESS.sweepStepPx;
  const first = points[0];
  if (!first) return out;
  out.push(circleBlocker(first.x, first.y, r + (points.length > 1 ? step / 2 : 0)));
  const closed = rock.patrol?.mode === 'loop';
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) {
      out.push(
        circleBlocker(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, r + step / 2),
      );
    }
  }
  return out;
}

function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out: Interval[] = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** [lo, hi] minus the blocked intervals. */
function freeIntervals(lo: number, hi: number, blocked: Interval[]): Interval[] {
  const out: Interval[] = [];
  let cursor = lo;
  for (const [a, b] of mergeIntervals(blocked)) {
    if (a > cursor) out.push([cursor, Math.min(a, hi)]);
    cursor = Math.max(cursor, b);
    if (cursor >= hi) break;
  }
  if (cursor < hi) out.push([cursor, hi]);
  return out.filter(([a, b]) => b >= a);
}

function intersect(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = [];
  for (const [a0, a1] of a) {
    for (const [b0, b1] of b) {
      const lo = Math.max(a0, b0);
      const hi = Math.min(a1, b1);
      if (hi >= lo) out.push([lo, hi]);
    }
  }
  return out.sort((p, q) => p[0] - q[0]);
}

export interface CourseCheckOptions {
  /** Ship height when the check starts (default: the start height on the ground). */
  startY?: number;
}

/**
 * Checks a run of consecutive segments. Returns human-readable problems (empty = fair).
 * Rules per segment, then the safe path across all of them, stitched together.
 */
export function checkCourse(
  segments: readonly EndlessSegment[],
  options: CourseCheckOptions = {},
): string[] {
  const errors: string[] = [];
  const F = ENDLESS_FAIRNESS;
  const L = ENDLESS_HAZARD_LIMITS;
  if (segments.length === 0) return errors;

  // ── Per-segment rules (the level rules, plus the endless course's gentler limits) ──
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1];
    const seg = segments[i];
    if (prev && seg && prev.endPx !== seg.startPx) {
      errors.push(`segments ${prev.index} and ${seg.index} are not contiguous`);
    }
  }
  for (const seg of segments) {
    const name = `segment ${seg.index}`;
    const staticRocks = seg.asteroids.filter((a) => !a.patrol);
    if (seg.kind === 'breather' && (seg.asteroids.length > 0 || seg.hazards.length > 0)) {
      errors.push(`${name}: a breather must be calm`);
    }
    if (seg.coins.length > (seg.endPx - seg.startPx) * ENDLESS.maxCoinsPerPx) {
      errors.push(`${name}: more coins than ENDLESS.maxCoinsPerPx allows`);
    }
    for (const rock of seg.asteroids) {
      if (!(rock.radius > 0 && rock.radius <= LEVEL_RULES.maxAsteroidRadius)) {
        errors.push(`${name}: rock ${rock.id} radius out of range`);
      }
      for (const p of rock.patrol?.points ?? [rock]) {
        if (p.x < seg.startPx || p.x > seg.endPx || p.y < 0 || p.y > LEVEL_GROUND_Y) {
          errors.push(`${name}: rock ${rock.id} leaves its segment or the sky`);
        }
      }
    }
    for (const coin of [...seg.coins, ...seg.shields]) {
      if (coin.y < LEVEL_RULES.coinCeilingMargin || coin.y > LEVEL_GROUND_Y - COIN_RADIUS) {
        errors.push(`${name}: coin ${coin.id} is outside the sky`);
      }
      if (coin.x < seg.startPx || coin.x >= seg.endPx) {
        errors.push(`${name}: coin ${coin.id} is outside its segment`);
      }
      for (const rock of staticRocks) {
        if (
          Math.hypot(coin.x - rock.x, coin.y - rock.y) <
          rock.radius + LEVEL_RULES.coinRockClearance
        ) {
          errors.push(`${name}: coin ${coin.id} is too close to rock ${rock.id}`);
        }
      }
    }
    for (const zone of seg.hazards) {
      errors.push(...hazardLimitProblems(zone, staticRocks).map((e) => `${name}: ${e}`));
      const hz = `${name}: ${zone.type} ${zone.id}`;
      if (zone.type === 'geyser' || zone.type === 'flare') errors.push(`${hz} is not allowed here`);
      if (zone.type === 'wind') {
        if (zone.force.y !== 0 || Math.abs(zone.force.x) > L.maxWindX)
          errors.push(`${hz} too strong`);
      }
      if (zone.type === 'dust') {
        if (zone.density > L.maxDustDensity) errors.push(`${hz} too thick`);
        if (zone.push && Math.hypot(zone.push.x, zone.push.y) > L.maxDustPush) {
          errors.push(`${hz} pushes too hard`);
        }
      }
      if (zone.type === 'well') {
        if (zone.strength > L.maxWellPull || zone.radius > L.maxWellRadius || zone.move) {
          errors.push(`${hz} too strong, too big or moving`);
        }
        if (zone.x - zone.radius < seg.startPx || zone.x + zone.radius > seg.endPx) {
          errors.push(`${hz} leaves its segment`);
        }
      }
      if (zone.type === 'dark' && zone.darkness > L.maxDarkness) errors.push(`${hz} too dark`);
      if (
        (zone.type === 'wind' || zone.type === 'dust' || zone.type === 'dark') &&
        (zone.fromX < seg.startPx || zone.toX > seg.endPx)
      ) {
        errors.push(`${hz} leaves its segment`);
      }
    }
  }

  // ── Passage between static rocks, and the safe path at the scroll speed ──
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first || !last) return errors;
  const pad = F.shipRadius + F.margin;
  const staticRocks = segments.flatMap((s) => s.asteroids.filter((a) => !a.patrol));
  const blockers: Blocker[] = [];
  for (const seg of segments) {
    for (const rock of seg.asteroids) blockers.push(...rockBlockers(rock, pad));
    for (const zone of seg.hazards) {
      if (zone.type === 'well') {
        blockers.push(circleBlocker(zone.x, zone.y, zone.radius * F.wellCoreBlock + pad));
      }
    }
  }
  blockers.sort((a, b) => a.minX - b.minX);
  const staticSorted = [...staticRocks].sort((a, b) => a.x - a.radius - (b.x - b.radius));

  const lo = F.shipRadius;
  const hi = LEVEL_GROUND_Y - F.shipRadius;
  const startY = options.startY ?? ENDLESS.startY;
  let reach: Interval[] = first.index === 0 ? [[startY, startY]] : [[lo, hi]];
  let active: Blocker[] = [];
  let next = 0;
  let activeRocks: AsteroidSpawn[] = [];
  let nextRock = 0;
  let passageReported = false;
  for (let x = first.startPx; x < last.endPx; x += F.columnPx) {
    while (next < blockers.length && (blockers[next]?.minX ?? Infinity) <= x) {
      const b = blockers[next++];
      if (b) active.push(b);
    }
    active = active.filter((b) => b.maxX >= x);
    while (nextRock < staticSorted.length) {
      const r = staticSorted[nextRock];
      if (!r || r.x - r.radius > x) break;
      activeRocks.push(r);
      nextRock++;
    }
    activeRocks = activeRocks.filter((r) => r.x + r.radius >= x);
    if (!passageReported && largestGapAt(x, activeRocks) < LEVEL_RULES.minPassageGap) {
      errors.push(
        `static rocks leave less than ${LEVEL_RULES.minPassageGap}px of passage at x=${x}`,
      );
      passageReported = true;
    }

    const blocked: Interval[] = [];
    for (const b of active) {
      const interval = b.at(x);
      if (interval) blocked.push(interval);
    }
    const free = freeIntervals(lo, hi, blocked);
    // Time to cross one column at the scroll speed (the slowest the ship can go).
    const dt = F.columnPx / scrollSpeedAt(x);
    const grown = mergeIntervals(
      reach.map(([a, b]) => [
        Math.max(lo, a - F.climbSpeed * dt),
        Math.min(hi, b + F.dropSpeed * dt),
      ]),
    );
    reach = intersect(grown, free);
    if (reach.length === 0) {
      errors.push(`no safe path at x=${x} (segment ${segmentAt(segments, x)})`);
      // Restart from everything free, so one problem doesn't hide the next.
      reach = free.length > 0 ? free : [[lo, hi]];
    }
  }
  return errors;
}

function segmentAt(segments: readonly EndlessSegment[], x: number): number {
  return segments.find((s) => x >= s.startPx && x < s.endPx)?.index ?? -1;
}
