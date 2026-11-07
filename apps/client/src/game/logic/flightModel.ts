/**
 * Pure, frame-rate independent flight model. No Phaser imports, so it is fully unit-testable.
 *
 * Each step solves the motion equations exactly over `dt` (rather than using a simple Euler step),
 * so the resulting velocity AND displacement are the same whether a second is simulated as
 * 60 steps, 144 steps or any uneven mix, as long as the input doesn't change mid-step.
 *
 * Vertical:   dv/dt = gravity − thrust − verticalDamping·v, clamped to [−maxRise, maxFall]
 * Horizontal: input held   → constant acceleration (boosted when reversing), clamped to ±max
 *             input released → exponential drag (stronger on the ground)
 *
 * Coordinates follow the screen: +x is right, +y is down (so thrust is negative y).
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface FlightInput {
  /** Up / W / Space held. */
  thrust: boolean;
  /** −1 = left, 0 = none, 1 = right. */
  horizontal: -1 | 0 | 1;
}

export interface FlightParams {
  baseGravity: number;
  gravityExponent: number;
  thrustAcceleration: number;
  maxRiseSpeed: number;
  maxFallSpeed: number;
  verticalDamping: number;
  horizontalAcceleration: number;
  reverseAccelerationMultiplier: number;
  maxHorizontalSpeed: number;
  horizontalDrag: number;
  groundDragMultiplier: number;
}

export interface FlightStepResult {
  /** Velocity at the end of the step, px/s. */
  velocity: Vec2;
  /** Exact distance travelled during the step, px. */
  displacement: Vec2;
}

const EPSILON = 1e-9;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Downward gravity for a planet, px/s². */
export function effectiveGravity(params: FlightParams, gravityMultiplier: number): number {
  return params.baseGravity * Math.pow(gravityMultiplier, params.gravityExponent);
}

interface Integrated {
  v: number;
  d: number;
}

/**
 * Exact solution of dv/dt = a − k·v over time t, starting from v0 (k = 0 means no damping).
 * The velocity moves monotonically from v0 towards a/k, which makes clamping exact.
 */
function integrateDamped(v0: number, a: number, k: number, t: number): Integrated {
  if (k < EPSILON) {
    return { v: v0 + a * t, d: v0 * t + 0.5 * a * t * t };
  }
  const vInf = a / k;
  const decay = Math.exp(-k * t);
  return { v: vInf + (v0 - vInf) * decay, d: vInf * t + ((v0 - vInf) * (1 - decay)) / k };
}

/** Time at which the damped solution reaches `target` (assumes it lies between v0 and a/k). */
function timeToReach(v0: number, a: number, k: number, target: number): number {
  if (k < EPSILON) return Math.abs(a) < EPSILON ? Infinity : (target - v0) / a;
  const vInf = a / k;
  const ratio = (target - vInf) / (v0 - vInf);
  return ratio <= 0 ? Infinity : -Math.log(ratio) / k;
}

/** Damped integration with the velocity clamped to [min, max], solved exactly. */
function integrateDampedClamped(
  v0: number,
  a: number,
  k: number,
  t: number,
  min: number,
  max: number,
): Integrated {
  const start = clamp(v0, min, max);
  const free = integrateDamped(start, a, k, t);
  if (free.v >= min && free.v <= max) return free;

  const bound = free.v > max ? max : min;
  const tc = clamp(timeToReach(start, a, k, bound), 0, t);
  const beforeCap = integrateDamped(start, a, k, tc);
  return { v: bound, d: beforeCap.d + bound * (t - tc) };
}

function stepVertical(
  vy: number,
  input: FlightInput,
  gravity: number,
  dt: number,
  p: FlightParams,
): Integrated {
  const acceleration = gravity - (input.thrust ? p.thrustAcceleration : 0);
  return integrateDampedClamped(
    vy,
    acceleration,
    p.verticalDamping,
    dt,
    -p.maxRiseSpeed,
    p.maxFallSpeed,
  );
}

function stepHorizontal(
  vx: number,
  input: FlightInput,
  dt: number,
  p: FlightParams,
  onGround: boolean,
): Integrated {
  const max = p.maxHorizontalSpeed;
  const dir = input.horizontal;

  if (dir === 0) {
    const drag = p.horizontalDrag * (onGround ? p.groundDragMultiplier : 1);
    return integrateDamped(clamp(vx, -max, max), 0, drag, dt);
  }

  let v = clamp(vx, -max, max);
  let remaining = dt;
  let d = 0;

  // Phase 1: steering against the current motion: boosted deceleration until v reaches 0.
  if (v * dir < 0) {
    const a = p.horizontalAcceleration * p.reverseAccelerationMultiplier;
    const timeToZero = Math.abs(v) / a;
    const s = Math.min(remaining, timeToZero);
    d += v * s + 0.5 * dir * a * s * s;
    v = s === timeToZero ? 0 : v + dir * a * s;
    remaining -= s;
  }

  // Phase 2: accelerate in the held direction up to the cap; Phase 3: cruise at the cap.
  if (remaining > 0) {
    const a = p.horizontalAcceleration;
    const timeToCap = Math.max(0, (max - v * dir) / a);
    const s = Math.min(remaining, timeToCap);
    d += v * s + 0.5 * dir * a * s * s;
    v += dir * a * s;
    remaining -= s;
    if (remaining > 0) {
      v = dir * max;
      d += v * remaining;
    }
  }

  return { v, d };
}

/**
 * Advances the ship's velocity by `dt` seconds.
 *
 * @param velocity current velocity, px/s
 * @param input buttons held during this step
 * @param gravityMultiplier planet surface gravity relative to Earth
 * @param dt step length, s (0 or negative returns the input unchanged)
 * @param params tuning values
 * @param onGround whether the ship is resting on the ground (applies ground friction)
 */
export function stepFlight(
  velocity: Vec2,
  input: FlightInput,
  gravityMultiplier: number,
  dt: number,
  params: FlightParams,
  onGround = false,
): FlightStepResult {
  if (!(dt > 0)) {
    return { velocity: { ...velocity }, displacement: { x: 0, y: 0 } };
  }
  const gravity = effectiveGravity(params, gravityMultiplier);
  const vertical = stepVertical(velocity.y, input, gravity, dt, params);
  const horizontal = stepHorizontal(velocity.x, input, dt, params, onGround);
  return {
    velocity: { x: horizontal.v, y: vertical.v },
    displacement: { x: horizontal.d, y: vertical.d },
  };
}
