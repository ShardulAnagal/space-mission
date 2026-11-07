import { describe, expect, it } from 'vitest';
import { parseGameSettings } from './gameSettings';

describe('parseGameSettings', () => {
  it('defaults to no auto-fire and the system motion preference', () => {
    expect(parseGameSettings(null)).toEqual({ autoFire: false, reducedMotion: false });
    expect(parseGameSettings(null, true)).toEqual({ autoFire: false, reducedMotion: true });
  });

  it('keeps valid values and ignores junk', () => {
    expect(parseGameSettings('{"autoFire":true,"reducedMotion":true}')).toEqual({
      autoFire: true,
      reducedMotion: true,
    });
    expect(parseGameSettings('{"autoFire":"yes"}', true)).toEqual({
      autoFire: false,
      reducedMotion: true,
    });
    expect(parseGameSettings('{oops')).toEqual({ autoFire: false, reducedMotion: false });
  });
});
