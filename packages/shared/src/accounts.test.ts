import { describe, expect, it } from 'vitest';
import { usernameKey, validatePassword, validateUsername } from './accounts.js';

describe('validateUsername', () => {
  it('accepts 3–20 letters, numbers and underscores', () => {
    expect(validateUsername('ace')).toBeNull();
    expect(validateUsername('Star_Pilot_2026')).toBeNull();
    expect(validateUsername('a'.repeat(20))).toBeNull();
  });

  it('rejects bad lengths and characters', () => {
    expect(validateUsername('ab')).toMatch(/3–20/);
    expect(validateUsername('a'.repeat(21))).toMatch(/3–20/);
    expect(validateUsername('space pilot')).toMatch(/letters/);
    expect(validateUsername('pilot!')).toMatch(/letters/);
    expect(validateUsername('pilöt')).toMatch(/letters/);
  });

  it('rejects reserved and offensive names, whatever the case', () => {
    expect(validateUsername('Admin')).toBe('That username is not available.');
    expect(validateUsername('ad_min')).toBe('That username is not available.');
    expect(validateUsername('xXNaziXx')).toBe('That username is not available.');
  });

  it('compares case-insensitively', () => {
    expect(usernameKey('Star_Pilot')).toBe(usernameKey('star_pilot'));
  });
});

describe('validatePassword', () => {
  it('needs at least 8 characters', () => {
    expect(validatePassword('1234567')).toMatch(/8/);
    expect(validatePassword('12345678')).toBeNull();
    expect(validatePassword('x'.repeat(129))).toMatch(/128/);
  });
});
