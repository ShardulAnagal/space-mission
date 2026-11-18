import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING } from '../tuning';
import { magnetStep } from './coinMagnet';

const tuning = { coinMagnetRadius: 80, coinMagnetSpeed: 300 };

describe('magnetStep', () => {
  it('leaves coins outside the radius alone', () => {
    const coin = { x: 0, y: 0 };
    expect(magnetStep(coin, { x: 81, y: 0 }, 0.1, tuning)).toBe(coin);
  });

  it('pulls coins inside the radius towards the ship, faster when closer', () => {
    const far = magnetStep({ x: 0, y: 0 }, { x: 79, y: 0 }, 0.01, tuning);
    const near = magnetStep({ x: 0, y: 0 }, { x: 20, y: 0 }, 0.01, tuning);
    expect(far.x).toBeGreaterThan(0);
    expect(far.y).toBe(0);
    expect(near.x).toBeGreaterThan(far.x);
  });

  it('never overshoots the ship', () => {
    expect(magnetStep({ x: 0, y: 0 }, { x: 3, y: 4 }, 1, tuning)).toEqual({ x: 3, y: 4 });
  });

  it('turns off with a zero radius', () => {
    const coin = { x: 0, y: 0 };
    expect(magnetStep(coin, { x: 1, y: 0 }, 0.1, { ...tuning, coinMagnetRadius: 0 })).toBe(coin);
  });

  it('is modest by default: a little more than a coin and a ship apart', () => {
    expect(DEFAULT_TUNING.coinMagnetRadius).toBeGreaterThan(40);
    expect(DEFAULT_TUNING.coinMagnetRadius).toBeLessThanOrEqual(90);
  });
});
