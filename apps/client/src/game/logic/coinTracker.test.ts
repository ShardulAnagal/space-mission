import { describe, expect, it } from 'vitest';
import { CoinTracker } from './coinTracker';

describe('CoinTracker', () => {
  it('counts each coin once', () => {
    const tracker = new CoinTracker(['a', 'b', 'c']);
    expect(tracker.total).toBe(3);
    expect(tracker.collect('a')).toBe(true);
    expect(tracker.collect('a')).toBe(false);
    expect(tracker.collect('b')).toBe(true);
    expect(tracker.collected).toBe(2);
    expect(tracker.has('a')).toBe(true);
    expect(tracker.has('c')).toBe(false);
    expect(tracker.allCollected).toBe(false);
  });

  it('ignores unknown ids', () => {
    const tracker = new CoinTracker(['a']);
    expect(tracker.collect('zzz')).toBe(false);
    expect(tracker.collected).toBe(0);
  });

  it('reports when every coin is collected', () => {
    const tracker = new CoinTracker(['a', 'b']);
    tracker.collect('b');
    tracker.collect('a');
    expect(tracker.allCollected).toBe(true);
  });

  it('treats duplicate ids in the input as one coin', () => {
    expect(new CoinTracker(['a', 'a']).total).toBe(1);
  });

  it('lists collected ids in order', () => {
    const tracker = new CoinTracker(['a', 'b', 'c']);
    tracker.collect('c');
    tracker.collect('a');
    tracker.collect('c');
    expect(tracker.collectedIdList()).toEqual(['c', 'a']);
  });
});
