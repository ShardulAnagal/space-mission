import { enemyIdsOf, isWaveEnemyType } from '../combat.js';
import { fastestPossibleSeconds, wellCentreRangeX, wellMoveSpeed } from './hazards.js';
import {
  COIN_RADIUS,
  COMBAT_LIMITS,
  POWER_UP_TYPES,
  TUTORIAL_ACTIONS,
  HAZARD_LIMITS,
  LEVEL_GROUND_Y,
  type AsteroidSpawn,
  type Hazard,
  type LevelDefinition,
  type Vec2,
} from './levelTypes.js';

/** Authoring rules, in px unless noted. */
export const LEVEL_RULES = {
  minWidth: 1600,
  maxWidth: 20000,
  /** The finish gate's left edge must be within this distance of the right end. */
  finishWithinLastPx: 800,
  /** Rocks (static or moving) must stay at least this far from the start, beyond their radius. */
  startClearance: 150,
  /** Rocks must stay this far left of the finish gate, beyond their radius. */
  finishClearance: 40,
  /** A coin must be this far from a static rock's edge so it can be collected without crashing. */
  coinRockClearance: 30,
  /** Coins must sit at least this far below the ceiling. */
  coinCeilingMargin: 40,
  /** Every vertical slice of the level must keep a free gap at least this tall between static rocks. */
  minPassageGap: 100,
  /** Sampling step for the passage check. */
  passageSampleStep: 10,
  maxAsteroidRadius: 300,
  /**
   * Checkpoints (respawn points) must be this far, horizontally, from any hazard zone (wind,
   * dust, flare) or geyser column, so a respawn never lands the ship inside a hazard.
   */
  checkpointHazardClearance: 250,
} as const;

const SHIP_RADIUS = 14;

/** Distance from point p to the segment a–b. */
function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Points an asteroid can occupy: its patrol waypoints, or just its position. */
export function pathPoints(asteroid: AsteroidSpawn): readonly Vec2[] {
  return asteroid.patrol?.points ?? [{ x: asteroid.x, y: asteroid.y }];
}

/** Closest the asteroid's centre ever gets to p (along every patrol segment, including a loop's closing one). */
export function closestApproach(asteroid: AsteroidSpawn, p: Vec2): number {
  const points = pathPoints(asteroid);
  const first = points[0];
  if (!first) return Infinity;
  let best = Math.hypot(p.x - first.x, p.y - first.y);
  const closed = asteroid.patrol?.mode === 'loop';
  const segmentCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < segmentCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (a && b) best = Math.min(best, distanceToSegment(p, a, b));
  }
  return best;
}

/** Largest free vertical gap at column x, given the static rocks (by visual radius). */
export function largestGapAt(x: number, rocks: readonly AsteroidSpawn[]): number {
  const blocked = rocks
    .filter((r) => Math.abs(r.x - x) < r.radius)
    .map((r) => {
      const half = Math.sqrt(r.radius * r.radius - (r.x - x) * (r.x - x));
      return [r.y - half, r.y + half] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  let gap = 0;
  let cursor = 0;
  for (const [top, bottom] of blocked) {
    gap = Math.max(gap, top - cursor);
    cursor = Math.max(cursor, bottom);
  }
  return Math.max(gap, LEVEL_GROUND_Y - cursor);
}

/** Horizontal extent of a hazard zone, px. */
export function hazardSpan(zone: Hazard): [number, number] {
  if (zone.type === 'geyser') return [zone.x - zone.width / 2, zone.x + zone.width / 2];
  if (zone.type === 'well') {
    const [minX, maxX] = wellCentreRangeX(zone);
    return [minX - zone.radius, maxX + zone.radius];
  }
  return [zone.fromX, zone.toX];
}

/**
 * The strength, size and timing limits of one hazard zone (HAZARD_LIMITS), independent of where
 * it sits in a level. Flares also need shelter: static obstacles at most maxShadowGapPx apart.
 * Shared by level validation and the Deep Space Run course check.
 */
export function hazardLimitProblems(zone: Hazard, staticRocks: readonly AsteroidSpawn[]): string[] {
  const errors: string[] = [];
  const H = HAZARD_LIMITS;
  const name = `${zone.type} zone ${zone.id}`;
  if (zone.type === 'wind' || zone.type === 'dust') {
    if (zone.gust) {
      if (!(zone.gust.periodSeconds >= H.minGustPeriodSeconds)) {
        errors.push(`${name} gust period must be at least ${H.minGustPeriodSeconds}s`);
      }
      if (!(zone.gust.minFactor >= -1 && zone.gust.minFactor <= 1)) {
        errors.push(`${name} gust minFactor must be between -1 and 1`);
      }
    }
    const force = zone.type === 'wind' ? zone.force : zone.push;
    if (force && (Math.abs(force.x) > H.maxWindX || Math.abs(force.y) > H.maxWindY)) {
      errors.push(`${name} is stronger than the ship can fight (max ${H.maxWindX}/${H.maxWindY})`);
    }
    if (zone.type === 'wind') {
      const top = zone.top ?? 0;
      const bottom = zone.bottom ?? LEVEL_GROUND_Y;
      if (!(top >= 0 && top < bottom && bottom <= LEVEL_GROUND_Y)) {
        errors.push(`${name} band must satisfy 0 <= top < bottom <= ground`);
      }
    } else if (!(zone.density > 0 && zone.density <= H.maxDustDensity)) {
      errors.push(`${name} density must be in (0, ${H.maxDustDensity}]`);
    }
  } else if (zone.type === 'well') {
    if (!(zone.radius >= H.minWellRadius && zone.radius <= H.maxWellRadius)) {
      errors.push(`${name} radius must be ${H.minWellRadius}–${H.maxWellRadius}px`);
    }
    if (!(zone.strength > 0 && zone.strength <= H.maxWellPull)) {
      errors.push(`${name} pull must be in (0, ${H.maxWellPull}]`);
    }
    const ys = [zone.y, zone.y + (zone.move?.dy ?? 0)];
    if (
      Math.min(...ys) - zone.radius < -200 ||
      Math.max(...ys) + zone.radius > LEVEL_GROUND_Y + 200
    ) {
      errors.push(`${name} must mostly lie inside the sky`);
    }
    if (zone.move) {
      if (!(zone.move.periodSeconds >= H.minWellMovePeriodSeconds)) {
        errors.push(`${name} move period must be at least ${H.minWellMovePeriodSeconds}s`);
      }
      if (!(wellMoveSpeed(zone) <= H.maxWellMoveSpeed)) {
        errors.push(`${name} moves faster than ${H.maxWellMoveSpeed}px/s`);
      }
    }
    if (zone.gust) {
      if (!(zone.gust.periodSeconds >= H.minGustPeriodSeconds)) {
        errors.push(`${name} gust period must be at least ${H.minGustPeriodSeconds}s`);
      }
      if (!(zone.gust.minFactor >= 0 && zone.gust.minFactor <= 1)) {
        errors.push(`${name} pulse minFactor must be between 0 and 1 (a well never pushes)`);
      }
    }
  } else if (zone.type === 'dark') {
    if (!(zone.darkness > 0 && zone.darkness <= H.maxDarkness)) {
      errors.push(`${name} darkness must be in (0, ${H.maxDarkness}]`);
    }
  } else if (zone.type === 'geyser') {
    if (!(zone.width >= 40 && zone.width <= 160)) errors.push(`${name} width must be 40–160px`);
    if (!(zone.height >= 120 && zone.height <= 720))
      errors.push(`${name} height must be 120–720px`);
    if (!(zone.warnSeconds >= H.minWarningSeconds)) {
      errors.push(`${name} needs at least ${H.minWarningSeconds}s of warning`);
    }
    if (!(zone.eruptSeconds > 0 && zone.eruptSeconds <= 3))
      errors.push(`${name} eruption must last 0–3s`);
    if (!(zone.periodSeconds >= zone.warnSeconds + zone.eruptSeconds + 1)) {
      errors.push(`${name} period must leave at least 1s of calm`);
    }
  } else {
    if (!(zone.warnSeconds >= H.minFlareWarningSeconds)) {
      errors.push(`${name} needs at least ${H.minFlareWarningSeconds}s of warning`);
    }
    if (!(zone.durationSeconds > 0 && zone.durationSeconds <= 2)) {
      errors.push(`${name} flare must last 0–2s`);
    }
    if (!(zone.periodSeconds >= zone.warnSeconds + zone.durationSeconds + 3)) {
      errors.push(`${name} period must leave at least 3s between flares`);
    }
    // Shelter must always be close: shadows (static obstacles) no more than maxShadowGap apart.
    const shelters = staticRocks
      .filter((r) => r.x >= zone.fromX && r.x <= zone.toX && r.y + r.radius < LEVEL_GROUND_Y - 60)
      .map((r) => r.x)
      .sort((a, b) => a - b);
    const stops = [zone.fromX, ...shelters, zone.toX];
    const widest = Math.max(...stops.slice(1).map((x, i) => x - (stops[i] ?? x)));
    if (widest > H.maxShadowGapPx) {
      errors.push(
        `${name} has a stretch of ${Math.round(widest)}px without shelter (max ${H.maxShadowGapPx})`,
      );
    }
  }
  return errors;
}

/**
 * Checks a level for authoring mistakes. Returns human-readable problems (empty = valid).
 * Pure, so it runs in unit tests, at load time in development, and on the server.
 */
export function validateLevel(level: LevelDefinition): string[] {
  const errors: string[] = [];
  const R = LEVEL_RULES;
  const inside = (p: Vec2, margin = 0) =>
    p.x >= margin && p.x <= level.width - margin && p.y >= margin && p.y <= LEVEL_GROUND_Y - margin;

  if (!level.id) errors.push('level id is empty');
  if (!(level.width >= R.minWidth && level.width <= R.maxWidth)) {
    errors.push(`width ${level.width} must be between ${R.minWidth} and ${R.maxWidth}`);
  }
  if (!inside(level.start, SHIP_RADIUS)) errors.push('start position is outside the level');

  // ── Unique ids ──
  const ids = new Set<string>();
  const checkId = (id: string) => {
    if (!id) errors.push('an object has an empty id');
    if (ids.has(id)) errors.push(`duplicate id "${id}"`);
    ids.add(id);
  };

  // ── Finish gate ──
  const { finish } = level;
  if (!(finish.width > 0)) errors.push('finish gate width must be positive');
  if (finish.x <= level.start.x) errors.push('finish gate must be to the right of the start');
  if (finish.x + finish.width > level.width) errors.push('finish gate extends past the level');
  if (finish.x < level.width - R.finishWithinLastPx) {
    errors.push(`finish gate must be within the last ${R.finishWithinLastPx}px of the level`);
  }

  // ── Coins ──
  if (level.coins.length === 0) errors.push('level has no coins');
  for (const coin of level.coins) {
    checkId(coin.id);
    if (!inside(coin, COIN_RADIUS) || coin.y < R.coinCeilingMargin) {
      errors.push(`coin ${coin.id} is outside the level`);
    }
    if (coin.x >= finish.x) errors.push(`coin ${coin.id} is beyond the finish gate`);
  }

  // ── Asteroids ──
  const staticRocks = level.asteroids.filter((a) => !a.patrol);
  for (const asteroid of level.asteroids) {
    checkId(asteroid.id);
    const { radius, patrol } = asteroid;
    if (!(radius > 0 && radius <= R.maxAsteroidRadius)) {
      errors.push(`asteroid ${asteroid.id} radius must be in (0, ${R.maxAsteroidRadius}]`);
    }
    if (!Number.isFinite(asteroid.spinDegPerSec)) {
      errors.push(`asteroid ${asteroid.id} spin must be a number`);
    }
    if (patrol) {
      const first = patrol.points[0];
      if (patrol.points.length < 2)
        errors.push(`asteroid ${asteroid.id} patrol needs at least 2 points`);
      if (!(patrol.speed > 0)) errors.push(`asteroid ${asteroid.id} patrol speed must be positive`);
      if (first && (first.x !== asteroid.x || first.y !== asteroid.y)) {
        errors.push(`asteroid ${asteroid.id} position must equal its first patrol point`);
      }
    }
    for (const p of pathPoints(asteroid)) {
      if (!inside(p)) errors.push(`asteroid ${asteroid.id} goes outside the level`);
      if (p.x + radius > finish.x - R.finishClearance) {
        errors.push(`asteroid ${asteroid.id} is too close to the finish gate`);
      }
    }
    if (closestApproach(asteroid, level.start) < radius + R.startClearance) {
      errors.push(`asteroid ${asteroid.id} is too close to the start`);
    }
  }

  // Coins must be collectable without touching a static rock (moving rocks may sweep through coins).
  for (const rockSpawn of staticRocks) {
    for (const coin of level.coins) {
      const gap = Math.hypot(coin.x - rockSpawn.x, coin.y - rockSpawn.y);
      if (gap < rockSpawn.radius + R.coinRockClearance) {
        errors.push(`coin ${coin.id} is too close to static asteroid ${rockSpawn.id}`);
      }
    }
  }

  // Coins must never sit inside a geyser's eruption column (no forced near-misses into lava).
  for (const zone of level.hazards ?? []) {
    if (zone.type !== 'geyser') continue;
    for (const coin of level.coins) {
      const insideX = Math.abs(coin.x - zone.x) < zone.width / 2 + COIN_RADIUS + 10;
      if (insideX && coin.y > LEVEL_GROUND_Y - zone.height - COIN_RADIUS - 10) {
        errors.push(`coin ${coin.id} is inside geyser ${zone.id}'s eruption column`);
      }
    }
  }

  // The gate must be reachable: no column may be (nearly) sealed by static rocks.
  for (let x = 0; x <= finish.x; x += R.passageSampleStep) {
    if (largestGapAt(x, staticRocks) < R.minPassageGap) {
      errors.push(`static asteroids leave less than ${R.minPassageGap}px of passage at x=${x}`);
      break;
    }
  }

  // ── Times ──
  // Includes the extra speed tailwinds can give (see fastestPossibleSeconds).
  const fastestPossible = fastestPossibleSeconds(level);
  if (!(level.minPlausibleTimeSeconds > 0)) errors.push('minPlausibleTimeSeconds must be positive');
  if (level.minPlausibleTimeSeconds > fastestPossible) {
    errors.push(
      `minPlausibleTimeSeconds ${level.minPlausibleTimeSeconds} exceeds the fastest possible time ${fastestPossible.toFixed(2)}s`,
    );
  }
  if (!(level.parTimeSeconds > level.minPlausibleTimeSeconds)) {
    errors.push('parTimeSeconds must be greater than minPlausibleTimeSeconds');
  }

  // ── Tutorial prompts ──
  const promptIds = new Set<string>();
  for (const p of level.tutorialPrompts ?? []) {
    if (promptIds.has(p.id)) errors.push(`duplicate prompt id "${p.id}"`);
    promptIds.add(p.id);
    if (!p.text.trim()) errors.push(`prompt ${p.id} has no text`);
    if (!(p.fromX >= 0 && p.fromX < p.toX && p.toX <= level.width)) {
      errors.push(`prompt ${p.id} range must satisfy 0 <= fromX < toX <= width`);
    }
    if (p.completeOn && !TUTORIAL_ACTIONS.includes(p.completeOn)) {
      errors.push(`prompt ${p.id} has an unknown completeOn action`);
    }
  }

  // ── Hazards ──
  const H = HAZARD_LIMITS;
  for (const zone of level.hazards ?? []) {
    checkId(zone.id);
    const name = `${zone.type} zone ${zone.id}`;
    const [fromX, toX] = hazardSpan(zone);
    if (!(fromX < toX) || fromX < 0 || toX > level.width) {
      errors.push(`${name} range must satisfy 0 <= fromX < toX <= width`);
    }
    if (fromX < level.start.x + H.minLeadInPx) {
      errors.push(`${name} starts too close to the start to be seen coming`);
    }
    if (toX > finish.x) errors.push(`${name} extends past the finish gate`);

    errors.push(...hazardLimitProblems(zone, staticRocks));
  }

  // ── Enemies, power-ups and the boss ──
  const W = COMBAT_LIMITS;
  for (const wave of level.enemyWaves ?? []) {
    checkId(wave.id);
    const name = `wave ${wave.id}`;
    if (!isWaveEnemyType(wave.type)) errors.push(`${name} has an unknown enemy type`);
    if (!(Number.isInteger(wave.count) && wave.count >= 1 && wave.count <= W.maxWaveSize)) {
      errors.push(`${name} count must be 1–${W.maxWaveSize}`);
    }
    if (wave.type === 'swarm' && wave.count < 3)
      errors.push(`${name} swarm needs at least 3 drones`);
    if (!(wave.triggerX >= W.minTriggerX && wave.triggerX <= finish.x)) {
      errors.push(`${name} trigger must be between x=${W.minTriggerX} and the finish gate`);
    }
    if (!(wave.y >= W.minEnemyY && wave.y <= LEVEL_GROUND_Y - W.minEnemyY)) {
      errors.push(`${name} y must keep enemies inside the sky`);
    }
    if (wave.formation && !['single', 'line', 'column', 'v'].includes(wave.formation)) {
      errors.push(`${name} has an unknown formation`);
    }
    if (wave.path && (wave.type !== 'scout' || !['sine', 'swoop'].includes(wave.path))) {
      errors.push(`${name} path is only for scouts (sine or swoop)`);
    }
    if (wave.drop && !POWER_UP_TYPES.includes(wave.drop))
      errors.push(`${name} drops an unknown power-up`);
  }
  const enemyIds = enemyIdsOf(level);
  if (new Set(enemyIds).size !== enemyIds.length) errors.push('enemy ids are not unique');

  for (const power of level.powerUps ?? []) {
    checkId(power.id);
    if (!POWER_UP_TYPES.includes(power.type))
      errors.push(`power-up ${power.id} has an unknown type`);
    if (!inside(power, COIN_RADIUS) || power.x >= finish.x) {
      errors.push(`power-up ${power.id} is outside the playable level`);
    }
    for (const rock of staticRocks) {
      if (Math.hypot(power.x - rock.x, power.y - rock.y) < rock.radius + R.coinRockClearance) {
        errors.push(`power-up ${power.id} is too close to static asteroid ${rock.id}`);
      }
    }
  }

  if (level.boss) {
    const boss = level.boss;
    checkId(boss.id);
    if (!(boss.x >= finish.x - W.bossArenaPx && boss.x <= finish.x - 150)) {
      errors.push(`boss ${boss.id} must hover in the last ${W.bossArenaPx}px before the gate`);
    }
    if (!(boss.y >= 150 && boss.y <= LEVEL_GROUND_Y - 150))
      errors.push(`boss ${boss.id} must be in the sky`);
    for (const rock of level.asteroids) {
      for (const p of pathPoints(rock)) {
        if (p.x > finish.x - W.bossArenaPx) {
          errors.push(`asteroid ${rock.id} is inside the boss arena`);
          break;
        }
      }
    }
  }

  // ── Checkpoints ──
  let lastCheckpointX = -Infinity;
  for (const cp of level.checkpoints ?? []) {
    checkId(cp.id);
    if (!inside(cp, SHIP_RADIUS)) errors.push(`checkpoint ${cp.id} is outside the level`);
    if (cp.x <= lastCheckpointX)
      errors.push(`checkpoint ${cp.id} must be right of the previous one`);
    lastCheckpointX = cp.x;
    if (cp.x >= finish.x) errors.push(`checkpoint ${cp.id} is beyond the finish gate`);
    for (const asteroid of level.asteroids) {
      // A respawn point must be clear of every rock's whole path, with room to react.
      if (closestApproach(asteroid, cp) < asteroid.radius + R.startClearance) {
        errors.push(`checkpoint ${cp.id} is too close to asteroid ${asteroid.id}`);
      }
    }
    // …and well away from every hazard, so a respawn never starts inside wind, dust, a flare
    // zone or a geyser column.
    for (const zone of level.hazards ?? []) {
      const [fromX, toX] = hazardSpan(zone);
      if (cp.x > fromX - R.checkpointHazardClearance && cp.x < toX + R.checkpointHazardClearance) {
        errors.push(`checkpoint ${cp.id} is too close to ${zone.type} zone ${zone.id}`);
      }
    }
  }

  return errors;
}
