import { describe, expect, it } from 'vitest';
import { hexToColour, shadeColour, lightenColour } from './colours';

describe('colours', () => {
  it('parses hex strings', () => {
    expect(hexToColour('#3a7bd5')).toBe(0x3a7bd5);
    expect(hexToColour('nonsense')).toBe(0x777777);
  });

  it('shades each channel', () => {
    expect(shadeColour(0x808080, 0.5)).toBe(0x404040);
    expect(shadeColour(0xffffff, 0)).toBe(0);
    expect(shadeColour(0x102030, 1)).toBe(0x102030);
  });
});

describe('lightenColour', () => {
  it('mixes towards white', () => {
    expect(lightenColour(0x000000, 0.5)).toBe(0x808080);
    expect(lightenColour(0x123456, 0)).toBe(0x123456);
    expect(lightenColour(0x123456, 1)).toBe(0xffffff);
  });
});
