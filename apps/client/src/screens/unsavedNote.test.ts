import { describe, expect, it } from 'vitest';
import { unsavedNoteFor } from './unsavedNote';

const clean = { gravityOverridden: false, devGodMode: false, draft: false };

describe('unsavedNoteFor', () => {
  it('saves a normal run', () => {
    expect(unsavedNoteFor(clean, { dev: true, isTest: false })).toBeUndefined();
  });

  it('god mode runs are not saved, and the results screen says so', () => {
    expect(unsavedNoteFor({ ...clean, devGodMode: true }, { dev: true, isTest: false })).toBe(
      'Dev god mode was on: this result was not saved.',
    );
  });

  it('gravity override and the test level are still not saved', () => {
    expect(
      unsavedNoteFor({ ...clean, gravityOverridden: true }, { dev: true, isTest: false }),
    ).toMatch(/gravity override/);
    expect(unsavedNoteFor(clean, { dev: true, isTest: true })).toMatch(/Test level/);
  });

  it('Andromeda drafts are never saved', () => {
    expect(unsavedNoteFor({ ...clean, draft: true }, { dev: true, isTest: false })).toMatch(
      /Andromeda draft/,
    );
  });

  it('production builds have no dev tools, so nothing is skipped there', () => {
    expect(
      unsavedNoteFor({ ...clean, devGodMode: true }, { dev: false, isTest: false }),
    ).toBeUndefined();
  });
});
