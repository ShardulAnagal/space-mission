import { describe, expect, it } from 'vitest';
import { checkpoint } from '@space-mission/shared';
import { CoinTracker } from './coinTracker';
import { CheckpointRespawns } from './respawn';

const start = { x: 200, y: 790 };
const cps = [checkpoint('cp1', 1500, 650), checkpoint('cp2', 3000, 600)];
const timing = { respawnDelaySeconds: 1, invulnerableSeconds: 2 };

describe('CheckpointRespawns', () => {
  it('respawns at the level start before any checkpoint is passed', () => {
    const r = new CheckpointRespawns(cps, start, timing);
    expect(r.crash(5)).toBe(true);
    expect(r.update(5.5, 900)).toBeNull();
    expect(r.update(6, 900)).toEqual(start);
  });

  it('respawns at the last checkpoint passed, after about a second', () => {
    const r = new CheckpointRespawns(cps, start, timing);
    r.crash(20);
    expect(r.respawning).toBe(true);
    expect(r.update(20.99, 3400)).toBeNull();
    expect(r.update(21, 3400)).toEqual({ x: 3000, y: 600 });
    expect(r.respawning).toBe(false);
  });

  it('gives about 2 seconds of invulnerability after the respawn, then crashes count again', () => {
    const r = new CheckpointRespawns(cps, start, timing);
    r.crash(10);
    r.update(11, 1600);
    expect(r.invulnerable(12.9)).toBe(true);
    expect(r.crash(12.9)).toBe(false);
    expect(r.invulnerable(13)).toBe(false);
    expect(r.crash(13)).toBe(true);
    expect(r.crashes).toBe(2);
  });

  it('ignores hits while the ship is exploding, and counts each real crash once', () => {
    const r = new CheckpointRespawns(cps, start, timing);
    expect(r.crash(3)).toBe(true);
    expect(r.crash(3.2)).toBe(false);
    expect(r.crashes).toBe(1);
  });

  it('runs on the level clock: the timer keeps going through a crash', () => {
    // The world clock is never paused: respawn timing is measured on it, so a crash costs
    // exactly the respawn delay plus the flying lost, never "free" time.
    const r = new CheckpointRespawns(cps, start, timing);
    let t = 0;
    r.crash(t);
    let point = null;
    while (!point) {
      t += 1 / 60;
      point = r.update(t, 1000);
    }
    expect(t).toBeCloseTo(1, 1);
  });

  it('keeps the coins already collected through crashes and respawns', () => {
    const coins = new CoinTracker(['c01', 'c02', 'c03']);
    const r = new CheckpointRespawns(cps, start, timing);
    coins.collect('c01');
    coins.collect('c02');
    r.crash(4);
    r.update(5, 1700);
    expect(coins.collected).toBe(2);
    expect(coins.collect('c02')).toBe(false);
  });
});
