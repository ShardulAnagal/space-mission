import { describe, expect, it } from 'vitest';
import { getPlanetById } from '@space-mission/shared';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/constants';
import {
  describeGravity,
  formatDistance,
  formatGravity,
  formatRunTime,
  planetTags,
} from './format';

describe('client helpers', () => {
  it('formats gravity multipliers', () => {
    expect(formatGravity(1)).toBe('1.00 g');
    expect(formatGravity(2.53)).toBe('2.53 g');
  });

  it('tags planets from the shared catalogue', () => {
    expect(planetTags(getPlanetById('sol-mercury-demo')!)).toEqual(['Demo', 'MVP']);
    // The Milky Way has no combat any more, so no planet gets the Combat tag.
    expect(planetTags(getPlanetById('hr8799-e')!)).toEqual(['MVP']);
    expect(planetTags(getPlanetById('kepler90-h')!)).toEqual(['MVP']); // every stage is playable
    expect(planetTags({ ...getPlanetById('kepler90-h')!, inMvp: false })).toEqual([]);
  });

  it('uses a 1600x900 logical resolution', () => {
    expect([GAME_WIDTH, GAME_HEIGHT]).toEqual([1600, 900]);
  });

  it('formats run times without rounding up early', () => {
    expect(formatRunTime(0)).toBe('0:00.0');
    expect(formatRunTime(9_999)).toBe('0:09.9');
    expect(formatRunTime(72_345)).toBe('1:12.3');
    expect(formatRunTime(72_345, 2)).toBe('1:12.34');
    expect(formatRunTime(-5)).toBe('0:00.0');
  });
});

describe('formatDistance', () => {
  it('formats light-years short enough for one line', () => {
    expect(formatDistance(0)).toBe('Home');
    expect(formatDistance(41)).toBe('≈ 41 ly');
    expect(formatDistance(2770)).toBe('≈ 2,770 ly');
  });
});

describe('describeGravity', () => {
  it('describes light, Earth-like and heavy worlds', () => {
    expect(describeGravity(0.38)).toContain('Very light');
    expect(describeGravity(1)).toBe('Earth-like.');
    expect(describeGravity(2.53)).toContain('Very heavy');
  });
});
