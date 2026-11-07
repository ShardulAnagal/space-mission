import { describe, expect, it } from 'vitest';
import { packFrames } from './atlas';

describe('packFrames', () => {
  it('places frames without overlap inside the width', () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      name: `f${i}`,
      w: 20 + (i % 7) * 13,
      h: 10 + (i % 5) * 17,
    }));
    const { frames, height } = packFrames(items, 256);
    expect(frames).toHaveLength(30);
    for (const a of frames) {
      expect(a.x + a.w).toBeLessThanOrEqual(256);
      expect(a.y + a.h).toBeLessThanOrEqual(height);
      for (const b of frames) {
        if (a === b) continue;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap).toBe(false);
      }
    }
  });

  it('rejects sprites wider than the atlas', () => {
    expect(() => packFrames([{ name: 'big', w: 300, h: 10 }], 256)).toThrow();
  });
});
