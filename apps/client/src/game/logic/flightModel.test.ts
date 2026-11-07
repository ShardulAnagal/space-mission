import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING } from '../tuning';
import { effectiveGravity, stepFlight, type FlightInput, type Vec2 } from './flightModel';

const params = { ...DEFAULT_TUNING };
const NONE: FlightInput = { thrust: false, horizontal: 0 };
const THRUST: FlightInput = { thrust: true, horizontal: 0 };
const RIGHT: FlightInput = { thrust: false, horizontal: 1 };
const LEFT: FlightInput = { thrust: false, horizontal: -1 };

interface Phase {
  input: FlightInput;
  seconds: number;
}

/** Runs phases of constant input with a step-size generator; returns final velocity + position. */
function simulate(
  phases: Phase[],
  nextDt: (remaining: number) => number,
  gravityMultiplier = 1,
  start: Vec2 = { x: 0, y: 0 },
) {
  let velocity = { ...start };
  const position = { x: 0, y: 0 };
  let steps = 0;
  for (const phase of phases) {
    let remaining = phase.seconds;
    while (remaining > 1e-12) {
      const dt = Math.min(remaining, nextDt(remaining));
      const result = stepFlight(velocity, phase.input, gravityMultiplier, dt, params);
      velocity = result.velocity;
      position.x += result.displacement.x;
      position.y += result.displacement.y;
      remaining -= dt;
      steps++;
    }
  }
  return { velocity, position, steps };
}

const fixed = (fps: number) => () => 1 / fps;

/** Deterministic pseudo-random step sizes between 2 ms and 40 ms. */
function jittery(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return 0.002 + (s / 2147483647) * 0.038;
  };
}

describe('effectiveGravity', () => {
  it('is baseGravity × multiplier with the default exponent', () => {
    expect(effectiveGravity(params, 1)).toBe(params.baseGravity);
    expect(effectiveGravity(params, 2.53)).toBeCloseTo(params.baseGravity * 2.53, 9);
  });

  it('compresses extremes when the exponent is below 1', () => {
    const compressed = { ...params, gravityExponent: 0.5 };
    expect(effectiveGravity(compressed, 4)).toBeCloseTo(params.baseGravity * 2, 9);
  });
});

describe('stepFlight: gravity', () => {
  it('scales the fall speed in proportion to the gravity multiplier', () => {
    const earth = simulate([{ input: NONE, seconds: 0.2 }], fixed(60), 1);
    const jupiter = simulate([{ input: NONE, seconds: 0.2 }], fixed(60), 2.53);
    const mars = simulate([{ input: NONE, seconds: 0.2 }], fixed(60), 0.38);
    expect(earth.velocity.y).toBeGreaterThan(0);
    expect(jupiter.velocity.y / earth.velocity.y).toBeCloseTo(2.53, 9);
    expect(mars.velocity.y / earth.velocity.y).toBeCloseTo(0.38, 9);
  });

  it('never falls faster than maxFallSpeed', () => {
    const result = simulate([{ input: NONE, seconds: 10 }], fixed(60), 2.53);
    expect(result.velocity.y).toBe(params.maxFallSpeed);
  });

  it('lets thrust overcome even Jupiter gravity', () => {
    const result = simulate([{ input: THRUST, seconds: 0.5 }], fixed(60), 2.53);
    expect(result.velocity.y).toBeLessThan(0);
  });
});

describe('stepFlight: caps', () => {
  it('caps the climb speed at maxRiseSpeed', () => {
    const result = simulate([{ input: THRUST, seconds: 5 }], fixed(60), 0.38);
    expect(result.velocity.y).toBe(-params.maxRiseSpeed);
  });

  it('caps horizontal speed at maxHorizontalSpeed in both directions', () => {
    expect(simulate([{ input: RIGHT, seconds: 3 }], fixed(60)).velocity.x).toBe(
      params.maxHorizontalSpeed,
    );
    expect(simulate([{ input: LEFT, seconds: 3 }], fixed(60)).velocity.x).toBe(
      -params.maxHorizontalSpeed,
    );
  });

  it('reaches max horizontal speed after max ÷ acceleration seconds', () => {
    const t = params.maxHorizontalSpeed / params.horizontalAcceleration;
    const before = simulate([{ input: RIGHT, seconds: t * 0.5 }], fixed(60));
    expect(before.velocity.x).toBeCloseTo(params.maxHorizontalSpeed * 0.5, 6);
  });

  it('supports diagonal movement (thrust and steer at once)', () => {
    const result = simulate([{ input: { thrust: true, horizontal: 1 }, seconds: 0.5 }], fixed(60));
    expect(result.velocity.x).toBeGreaterThan(0);
    expect(result.velocity.y).toBeLessThan(0);
  });
});

describe('stepFlight: drag', () => {
  const cruising = { x: params.maxHorizontalSpeed, y: 0 };

  it('slows the ship down exponentially when no direction is held', () => {
    const result = simulate([{ input: NONE, seconds: 0.5 }], fixed(60), 1, cruising);
    expect(result.velocity.x).toBeCloseTo(
      params.maxHorizontalSpeed * Math.exp(-params.horizontalDrag * 0.5),
      9,
    );
  });

  it('never reverses direction while coasting', () => {
    const result = simulate([{ input: NONE, seconds: 20 }], fixed(60), 1, cruising);
    expect(result.velocity.x).toBeGreaterThanOrEqual(0);
    expect(result.velocity.x).toBeLessThan(0.01);
  });

  it('applies stronger drag on the ground', () => {
    const air = stepFlight(cruising, NONE, 1, 0.2, params, false);
    const ground = stepFlight(cruising, NONE, 1, 0.2, params, true);
    expect(ground.velocity.x).toBeLessThan(air.velocity.x);
  });

  it('turns faster when steering against the motion', () => {
    const t = params.maxHorizontalSpeed / (params.horizontalAcceleration * 2);
    const result = simulate([{ input: LEFT, seconds: t }], fixed(240), 1, cruising);
    expect(result.velocity.x).toBeCloseTo(0, 6);
  });
});

describe('stepFlight: frame-rate independence', () => {
  const scenario: Phase[] = [
    { input: { thrust: true, horizontal: 1 }, seconds: 0.5 },
    { input: NONE, seconds: 0.5 },
    { input: { thrust: false, horizontal: -1 }, seconds: 0.5 },
    { input: THRUST, seconds: 1 },
    { input: NONE, seconds: 1.5 },
  ];

  it.each([1, 0.38, 2.53])(
    'gives the same velocity and position at 60 fps and 144 fps (gravity %s)',
    (gravity) => {
      const at60 = simulate(scenario, fixed(60), gravity);
      const at144 = simulate(scenario, fixed(144), gravity);
      expect(at144.steps).toBeGreaterThan(at60.steps * 2);
      expect(at144.velocity.x).toBeCloseTo(at60.velocity.x, 6);
      expect(at144.velocity.y).toBeCloseTo(at60.velocity.y, 6);
      expect(at144.position.x).toBeCloseTo(at60.position.x, 6);
      expect(at144.position.y).toBeCloseTo(at60.position.y, 6);
    },
  );

  it('gives the same result with uneven frame times', () => {
    const reference = simulate(scenario, fixed(60));
    const uneven = simulate(scenario, jittery(42));
    expect(uneven.velocity.x).toBeCloseTo(reference.velocity.x, 6);
    expect(uneven.velocity.y).toBeCloseTo(reference.velocity.y, 6);
    expect(uneven.position.x).toBeCloseTo(reference.position.x, 6);
    expect(uneven.position.y).toBeCloseTo(reference.position.y, 6);
  });

  it('returns the velocity unchanged for a zero time step', () => {
    const v = { x: 123, y: -45 };
    expect(stepFlight(v, THRUST, 1, 0, params)).toEqual({
      velocity: v,
      displacement: { x: 0, y: 0 },
    });
  });
});
