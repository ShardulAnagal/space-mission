/** Seeded 2D value noise and fractal noise, for procedural textures (pure, deterministic). */
import { seededRandom } from '../game/logic/random';

export type Noise2D = (x: number, y: number) => number;

/** Smooth value noise in [0, 1), tiling every `period` units. */
export function valueNoise(seed: number, period = 256): Noise2D {
  const rand = seededRandom(seed);
  const table = Float32Array.from({ length: period * period }, () => rand());
  const at = (ix: number, iy: number) =>
    table[(((iy % period) + period) % period) * period + (((ix % period) + period) % period)] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
    const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

/** Fractal (fBm) noise in [0, 1): `octaves` layers, each twice the frequency and half the weight. */
export function fbm(noise: Noise2D, octaves = 4): Noise2D {
  return (x, y) => {
    let sum = 0;
    let weight = 0.5;
    let total = 0;
    let frequency = 1;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x * frequency, y * frequency) * weight;
      total += weight;
      weight *= 0.5;
      frequency *= 2;
    }
    return sum / total;
  };
}
