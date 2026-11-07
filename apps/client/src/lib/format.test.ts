import { describe, expect, it } from 'vitest';
import { getPlanetById } from '@space-mission/shared';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/constants';
import { formatGravity, planetTags } from './format';

describe('client helpers', () => {
  it('formats gravity multipliers', () => {
    expect(formatGravity(1)).toBe('1.00 g');
    expect(formatGravity(2.53)).toBe('2.53 g');
  });

  it('tags planets from the shared catalogue', () => {
    expect(planetTags(getPlanetById('sol-mercury-demo')!)).toEqual(['Demo', 'MVP']);
    expect(planetTags(getPlanetById('hr8799-e')!)).toEqual(['Combat', 'MVP']);
    expect(planetTags(getPlanetById('kepler90-h')!)).toEqual(['Combat']);
  });

  it('uses a 1600x900 logical resolution', () => {
    expect([GAME_WIDTH, GAME_HEIGHT]).toEqual([1600, 900]);
  });
});
