/**
 * Difficulty report (a heuristic: human playtests decide): simple, explainable numbers per level, used to check the Milky Way's
 * difficulty curve (see docs/GDD.md, "Difficulty curve") in a unit test and printed by
 * `npm run report:difficulty`. Pure, so it runs anywhere.
 *
 * The score is a rough guide, not a promise of how a level feels: it adds up how crowded the
 * level is, how fast things move, how tight the narrowest static gap is, how much hazard there
 * is, and how heavy the gravity is. Weights are chosen so one extra moving rock per screen or
 * one extra hazard per screen each count about as much as a full point.
 */
import { getPlanetById } from '../catalogueQueries.js';
import { wellMoveSpeed } from './hazards.js';
import {
  HAZARD_LIMITS,
  LEVEL_GROUND_Y,
  type AsteroidSpawn,
  type LevelDefinition,
} from './levelTypes.js';
import { largestGapAt } from './validateLevel.js';

/** One screen of level, px. */
const SCREEN = 1600;
/** Moving obstacles that travel less than this (one way) are scored like static ones. */
const DRIFT_AS_STATIC_PX = 100;

/** Length of an obstacle's patrol path (one way), px. */
function travel(asteroid: AsteroidSpawn): number {
  const points = asteroid.patrol?.points ?? [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return length;
}

export interface DifficultyReport {
  id: string;
  /** Distance from the start to the gate, px. */
  length: number;
  obstacles: number;
  moving: number;
  /** Fastest moving obstacle, px/s (0 if none). */
  fastestMover: number;
  /** Hazard zones (wind, dust, geysers, flares, gravity wells). */
  hazards: number;
  /** Gravity wells among them (moving or pulsing ones included). */
  wells: number;
  /** Obstacles whose bottom edge is within 150 px of the ground (stops free ground-hugging). */
  lowObstacles: number;
  /** Narrowest free vertical gap left by static obstacles anywhere on the route, px. */
  narrowestGap: number;
  checkpoints: number;
  coins: number;
  parSeconds: number;
  gravity: number;
  /** Composite difficulty score (higher = harder). */
  score: number;
}

/** Hazard weight per zone: how much reading and reacting it needs. */
function hazardWeight(level: LevelDefinition): number {
  let total = 0;
  for (const zone of level.hazards ?? []) {
    if (zone.type === 'well') {
      // Bigger, stronger and pulsing wells bend the path more.
      const pulsing = zone.gust ? 1 + (1 - zone.gust.minFactor) * 0.5 : 1;
      // A moving well is harder to read: up to +40% at the fastest allowed glide.
      const moving = 1 + 0.4 * (wellMoveSpeed(zone) / HAZARD_LIMITS.maxWellMoveSpeed);
      total += (zone.strength / 400) * (zone.radius / 250) * pulsing * moving;
      continue;
    }
    const screens = zone.type === 'geyser' ? 0 : (zone.toX - zone.fromX) / SCREEN;
    if (zone.type === 'wind') {
      const band = ((zone.bottom ?? LEVEL_GROUND_Y) - (zone.top ?? 0)) / LEVEL_GROUND_Y;
      const gusty = zone.gust ? 1 + (1 - zone.gust.minFactor) * 0.5 : 1;
      const strength = Math.abs(zone.force.x) / 400 + Math.abs(zone.force.y) / 250;
      total += strength * gusty * band * screens;
    } else if (zone.type === 'dust') {
      const push = zone.push ? Math.abs(zone.push.x) / 400 + Math.abs(zone.push.y) / 250 : 0;
      total += (zone.density * 1.2 + push) * screens;
    } else if (zone.type === 'dark') {
      // Darkness shrinks what you can read ahead: about as hard as a thick dust storm.
      total += zone.darkness * 1.4 * screens;
    } else if (zone.type === 'geyser') {
      // Taller, more frequent eruptions with shorter warnings are harder to read.
      const reach = zone.height / 500;
      const pace = 5 / zone.periodSeconds;
      const warning = 1.4 / zone.warnSeconds;
      total += reach * pace * warning;
    } else {
      // A flare makes you stop and hide: the strongest single hazard.
      const pace = 9 / zone.periodSeconds;
      const warning = 3 / zone.warnSeconds;
      total += 2 * pace * warning * screens;
    }
  }
  return total;
}

export function difficultyReport(level: LevelDefinition): DifficultyReport {
  const length = level.finish.x - level.start.x;
  const screens = length / SCREEN;
  const staticRocks = level.asteroids.filter((a) => !a.patrol);
  const movers = level.asteroids.filter((a) => a.patrol);
  // A drifter that only sways a little (debris streams) plays like a static rock.
  const sways = (a: (typeof movers)[number]) => travel(a) < DRIFT_AS_STATIC_PX;
  const realMovers = movers.filter((m) => !sways(m));
  const staticLike = [...staticRocks, ...movers.filter(sways)];
  let narrowestGap = LEVEL_GROUND_Y;
  for (let x = level.start.x; x <= level.finish.x; x += 10) {
    narrowestGap = Math.min(narrowestGap, largestGapAt(x, staticRocks));
  }
  const lowObstacles = level.asteroids.filter((a) => {
    const lowest = Math.max(a.y, ...(a.patrol?.points.map((p) => p.y) ?? []));
    return lowest + a.radius > LEVEL_GROUND_Y - 150;
  }).length;
  const gravity = getPlanetById(level.id)?.gravityMultiplier ?? 1;
  const fastestMover = Math.max(0, ...movers.map((m) => m.patrol?.speed ?? 0));
  // Bigger rocks block more; a moving rock costs a base amount plus more the faster it is.
  const obstacleLoad = staticLike.reduce((sum, a) => sum + a.radius / 60, 0);
  const moverLoad = realMovers.reduce((sum, m) => sum + 0.3 + (m.patrol?.speed ?? 0) / 150, 0);

  const score =
    obstacleLoad / screens / 2 +
    moverLoad / screens +
    Math.max(0, (360 - narrowestGap) / 120) +
    hazardWeight(level) / screens +
    Math.max(0, gravity - 1) * 1.1;

  return {
    id: level.id,
    length,
    obstacles: level.asteroids.length,
    moving: movers.length,
    fastestMover,
    hazards: level.hazards?.length ?? 0,
    wells: level.hazards?.filter((zone) => zone.type === 'well').length ?? 0,
    lowObstacles,
    narrowestGap: Math.round(narrowestGap),
    checkpoints: level.checkpoints?.length ?? 0,
    coins: level.coins.length,
    parSeconds: level.parTimeSeconds,
    gravity,
    score: Math.round(score * 100) / 100,
  };
}

/** The report as a Markdown table (for the CLI script and docs). */
export function difficultyTable(reports: readonly DifficultyReport[]): string {
  const header =
    '| Level | Length px | Obstacles | Moving | Fastest px/s | Low | Hazards | Wells | Narrowest gap px | Checkpoints | Coins | Par s | Gravity | Score |';
  const rule = '|' + ' --- |'.repeat(14);
  const rows = reports.map(
    (r) =>
      `| ${r.id} | ${r.length} | ${r.obstacles} | ${r.moving} | ${r.fastestMover} | ${r.lowObstacles} | ${r.hazards} | ${r.wells} | ${r.narrowestGap} | ${r.checkpoints} | ${r.coins} | ${r.parSeconds} | ${r.gravity} | ${r.score.toFixed(2)} |`,
  );
  return [header, rule, ...rows].join('\n');
}
