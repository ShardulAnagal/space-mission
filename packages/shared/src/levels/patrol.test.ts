import { describe, expect, it } from 'vitest';
import type { PatrolPath } from './levelTypes.js';
import { patrolPosition } from './patrol.js';

const vertical: PatrolPath = {
  points: [
    { x: 100, y: 0 },
    { x: 100, y: 200 },
  ],
  speed: 100,
};

describe('patrolPosition', () => {
  it('starts at the first waypoint', () => {
    expect(patrolPosition(vertical, 0)).toEqual({ x: 100, y: 0 });
  });

  it('moves at constant speed and bounces back (ping-pong)', () => {
    expect(patrolPosition(vertical, 1)).toEqual({ x: 100, y: 100 });
    expect(patrolPosition(vertical, 2)).toEqual({ x: 100, y: 200 });
    expect(patrolPosition(vertical, 3)).toEqual({ x: 100, y: 100 });
    expect(patrolPosition(vertical, 4)).toEqual({ x: 100, y: 0 });
    expect(patrolPosition(vertical, 5)).toEqual({ x: 100, y: 100 });
  });

  it('follows multi-segment paths and loops when asked', () => {
    const square: PatrolPath = {
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      speed: 100,
      mode: 'loop',
    };
    expect(patrolPosition(square, 1.5)).toEqual({ x: 100, y: 50 });
    expect(patrolPosition(square, 3.5)).toEqual({ x: 0, y: 50 });
    expect(patrolPosition(square, 4)).toEqual({ x: 0, y: 0 });
  });

  it('stays still with a single point or zero speed', () => {
    expect(patrolPosition({ points: [{ x: 5, y: 6 }], speed: 50 }, 3)).toEqual({ x: 5, y: 6 });
    expect(patrolPosition({ ...vertical, speed: 0 }, 3)).toEqual({ x: 100, y: 0 });
  });
});
