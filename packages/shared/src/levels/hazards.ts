/**
 * Pure hazard maths (no Phaser), shared so the client simulation and any future server-side
 * replay agree. Zone strength ramps up over HAZARD_LIMITS.edgeRampPx at every edge, so a hazard
 * never shoves the ship without warning, and gusts change smoothly (sine waves).
 */
import {
  DARKNESS_LIMITS,
  HAZARD_LIMITS,
  LEVEL_GROUND_Y,
  REFERENCE_MAX_HORIZONTAL_SPEED,
  type LevelDefinition,
  type DustZone,
  type FlareZone,
  type GeyserZone,
  type Gust,
  type Hazard,
  type Vec2,
  type WellZone,
  type WindZone,
} from './levelTypes.js';
import { bossMinSeconds } from '../combat.js';

/** Strength factor of a gust at time t (s): between minFactor and 1; 1 with no gust. */
export function gustFactor(gust: Gust | undefined, t: number): number {
  if (!gust) return 1;
  const phase = (t / gust.periodSeconds + (gust.phase ?? 0)) * Math.PI * 2;
  const wave = 0.5 + 0.5 * Math.sin(phase);
  return gust.minFactor + (1 - gust.minFactor) * wave;
}

/** 0…1 weight of position `p` within [from, to], ramping linearly over `ramp` at both ends. */
export function rampWeight(
  p: number,
  from: number,
  to: number,
  ramp: number = HAZARD_LIMITS.edgeRampPx,
): number {
  if (p <= from || p >= to) return 0;
  const edge = Math.min(p - from, to - p);
  const r = Math.min(ramp, (to - from) / 2);
  return r <= 0 ? 1 : Math.min(1, edge / r);
}

function windBand(zone: WindZone): { top: number; bottom: number } {
  return { top: zone.top ?? 0, bottom: zone.bottom ?? LEVEL_GROUND_Y };
}

/** How strongly a wind or dust zone acts at (x, y), 0…1 (before gusts). */
export function zoneWeight(zone: WindZone | DustZone, x: number, y: number): number {
  const horizontal = rampWeight(x, zone.fromX, zone.toX);
  if (horizontal === 0 || zone.type === 'dust') return horizontal;
  const { top, bottom } = windBand(zone);
  const fullHeight = top <= 0 && bottom >= LEVEL_GROUND_Y;
  return fullHeight ? horizontal : horizontal * rampWeight(y, top, bottom, 80);
}

/** The share of the inner radius over which a well's pull fades to zero at the centre. */
export const WELL_CORE = 0.15;

/**
 * Pull profile of a gravity well, 0…1, at `t` = distance ÷ radius: zero at the centre and the
 * ring, smooth in between (peaking just outside the core). Pure.
 */
export function wellWeight(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  const edge = (1 - t) * (1 - t);
  const core = Math.min(1, t / WELL_CORE);
  return edge * core;
}

/** Largest value of wellWeight (at t = WELL_CORE), used to bound the pull. */
export const WELL_PEAK_WEIGHT = wellWeight(WELL_CORE);

/**
 * Centre of a well at time t. A moving well glides out to (x + dx, y + dy) and back once per
 * period, eased (1 − cos) so it starts and turns gently: its peak speed is π·|d| ÷ period.
 */
export function wellCentre(well: WellZone, t: number): Vec2 {
  if (!well.move) return { x: well.x, y: well.y };
  const k = (1 - Math.cos((2 * Math.PI * t) / well.move.periodSeconds)) / 2;
  return { x: well.x + well.move.dx * k, y: well.y + well.move.dy * k };
}

/** Peak speed of a moving well's centre, px/s (0 for a still well). */
export function wellMoveSpeed(well: WellZone): number {
  if (!well.move) return 0;
  return (Math.PI * Math.hypot(well.move.dx, well.move.dy)) / well.move.periodSeconds;
}

/** Leftmost and rightmost x a well's centre ever reaches. */
export function wellCentreRangeX(well: WellZone): [number, number] {
  const end = well.x + (well.move?.dx ?? 0);
  return [Math.min(well.x, end), Math.max(well.x, end)];
}

/** Pull (px/s²) of one well on a point at (x, y), time t: towards the centre. */
export function wellPull(well: WellZone, x: number, y: number, t: number): Vec2 {
  const centre = wellCentre(well, t);
  const dx = centre.x - x;
  const dy = centre.y - y;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d >= well.radius) return { x: 0, y: 0 };
  const k =
    (well.strength * wellWeight(d / well.radius) * gustFactor(well.gust, t)) / WELL_PEAK_WEIGHT;
  return { x: (dx / d) * k, y: (dy / d) * k };
}

/** Total push (px/s²) from every wind zone, dust gust and gravity well at (x, y) and time t. */
export function windAt(
  hazards: readonly Hazard[] | undefined,
  x: number,
  y: number,
  t: number,
): Vec2 {
  let fx = 0;
  let fy = 0;
  for (const zone of hazards ?? []) {
    if (zone.type === 'well') {
      const pull = wellPull(zone, x, y, t);
      fx += pull.x;
      fy += pull.y;
      continue;
    }
    if (zone.type !== 'wind' && zone.type !== 'dust') continue;
    const force = zone.type === 'wind' ? zone.force : zone.push;
    if (!force) continue;
    const w = zoneWeight(zone, x, y) * gustFactor(zone.gust, t);
    fx += force.x * w;
    fy += force.y * w;
  }
  return { x: fx, y: fy };
}

/** Dust overlay opacity (0…1) at x: the densest dust storm covering that point. */
export function dustDensityAt(hazards: readonly Hazard[] | undefined, x: number): number {
  let density = 0;
  for (const zone of hazards ?? []) {
    if (zone.type === 'dust') density = Math.max(density, zone.density * zoneWeight(zone, x, 0));
  }
  return density;
}

/** Darkness (0…maxDarkness) at x: the darkest dark zone there, eased in and out at its edges. */
export function darknessAt(hazards: readonly Hazard[] | undefined, x: number): number {
  let darkness = 0;
  for (const zone of hazards ?? []) {
    if (zone.type === 'dark') {
      darkness = Math.max(darkness, zone.darkness * rampWeight(x, zone.fromX, zone.toX, 300));
    }
  }
  return darkness;
}

/**
 * How visible an obstacle or coin's outline is in the dark, 0…1, at `distance` px from the ship:
 * full within the light radius, fading to zero at DARKNESS_LIMITS.outlineRangePx.
 */
export function darkOutlineAlpha(distance: number): number {
  const { lightRadiusPx, outlineRangePx } = DARKNESS_LIMITS;
  if (distance <= lightRadiusPx) return 1;
  if (distance >= outlineRangePx) return 0;
  return 1 - (distance - lightRadiusPx) / (outlineRangePx - lightRadiusPx);
}

/**
 * Exact drift velocity under a constant push: d(drift)/dt = push − k·drift (terminal drift is
 * push / k). Returns the new drift and the displacement it causes over dt. Frame-rate independent.
 */
export function stepDrift(
  drift: Vec2,
  push: Vec2,
  k: number,
  dt: number,
): { drift: Vec2; displacement: Vec2 } {
  const axis = (v0: number, a: number) => {
    if (k <= 0) return { v: v0 + a * dt, d: v0 * dt + 0.5 * a * dt * dt };
    const vInf = a / k;
    const decay = Math.exp(-k * dt);
    return { v: vInf + (v0 - vInf) * decay, d: vInf * dt + ((v0 - vInf) * (1 - decay)) / k };
  };
  const x = axis(drift.x, push.x);
  const y = axis(drift.y, push.y);
  return { drift: { x: x.v, y: y.v }, displacement: { x: x.d, y: y.d } };
}

/**
 * Fastest physically possible time from the start to the finish gate, s: full speed all the way,
 * plus the most any tailwind (at full gust strength) could add, plus the shortest possible boss
 * fight (the gate stays locked until the boss is destroyed). minPlausibleTimeSeconds must not
 * exceed this, or the server would reject honest runs.
 */
export function fastestPossibleSeconds(level: LevelDefinition): number {
  const step = 10;
  const endX = level.finish.x - 14;
  let seconds = 0;
  for (let x = level.start.x; x < endX; x += step) {
    let tailwind = 0;
    for (const zone of level.hazards ?? []) {
      // A well can pull forwards anywhere left of its centre (wherever a moving centre may be),
      // by at most its full strength.
      if (zone.type === 'well') {
        const [minX, maxX] = wellCentreRangeX(zone);
        if (x >= minX - zone.radius && x < maxX) tailwind += zone.strength;
        continue;
      }
      if (zone.type !== 'wind' && zone.type !== 'dust') continue;
      const force = zone.type === 'wind' ? zone.force : zone.push;
      if (!force || x < zone.fromX || x >= zone.toX) continue;
      // Full strength is factor 1; a gust with a negative minimum turns a headwind into a
      // tailwind of force × minFactor.
      const strongest = Math.max(force.x, force.x * Math.min(0, zone.gust?.minFactor ?? 0));
      tailwind += Math.max(0, strongest);
    }
    const speed = REFERENCE_MAX_HORIZONTAL_SPEED + tailwind / HAZARD_LIMITS.referenceDriftDamping;
    seconds += Math.min(step, endX - x) / speed;
  }
  return seconds + bossMinSeconds(level);
}

// ── Timed hazards (geysers, flares) ──────────────────────────────────────────

export type TimedState = 'idle' | 'warning' | 'active';

export interface TimedPhase {
  state: TimedState;
  /** Seconds until the current state ends. */
  remaining: number;
  /** 0…1 progress through the current state. */
  progress: number;
}

/** Each cycle: idle, then `warn` s of warning, then `active` s of action (at the cycle's end). */
function cyclePhase(
  t: number,
  period: number,
  warn: number,
  active: number,
  offset = 0,
): TimedPhase {
  const cycle = (((t - offset) % period) + period) % period;
  const warnStart = period - warn - active;
  const activeStart = period - active;
  if (cycle >= activeStart) {
    return { state: 'active', remaining: period - cycle, progress: (cycle - activeStart) / active };
  }
  if (cycle >= warnStart) {
    return {
      state: 'warning',
      remaining: activeStart - cycle,
      progress: (cycle - warnStart) / warn,
    };
  }
  return { state: 'idle', remaining: warnStart - cycle, progress: cycle / warnStart };
}

export function geyserPhase(geyser: GeyserZone, t: number): TimedPhase {
  return cyclePhase(
    t,
    geyser.periodSeconds,
    geyser.warnSeconds,
    geyser.eruptSeconds,
    geyser.offsetSeconds,
  );
}

/** Current eruption height, px: rises fast, holds, then sinks in the last 0.3 s. */
export function geyserHeightAt(geyser: GeyserZone, t: number): number {
  const phase = geyserPhase(geyser, t);
  if (phase.state !== 'active') return 0;
  const elapsed = phase.progress * geyser.eruptSeconds;
  const rise = Math.min(1, elapsed / 0.25);
  const fall = Math.min(1, phase.remaining / 0.3);
  return geyser.height * Math.min(rise, fall);
}

/** Whether a ship of radius r at (x, y) is inside an erupting column. */
export function inGeyser(geyser: GeyserZone, t: number, x: number, y: number, r: number): boolean {
  const height = geyserHeightAt(geyser, t);
  return (
    height > 0 && Math.abs(x - geyser.x) < geyser.width / 2 + r && y + r > LEVEL_GROUND_Y - height
  );
}

export function flarePhase(flare: FlareZone, t: number): TimedPhase {
  return cyclePhase(
    t,
    flare.periodSeconds,
    flare.warnSeconds,
    flare.durationSeconds,
    flare.offsetSeconds,
  );
}

/**
 * Flare light comes straight down, so a ship is safe below an obstacle that covers its x.
 * The shadow is a little narrower than the obstacle (drawn the same way on screen).
 */
export const SHADOW_WIDTH_FACTOR = 0.8;

export function isShadowed(
  x: number,
  y: number,
  casters: readonly { x: number; y: number; radius: number }[],
): boolean {
  return casters.some((c) => c.y < y && Math.abs(c.x - x) < c.radius * SHADOW_WIDTH_FACTOR);
}
