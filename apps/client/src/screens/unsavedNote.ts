import type { RunReport } from '../game/launch';

/**
 * Why a finished run must not be saved, in words (undefined = save it). Every reason is a
 * development tool, so production builds always save.
 */
export function unsavedNoteFor(
  report: Pick<RunReport, 'gravityOverridden' | 'devGodMode' | 'draft'>,
  context: { dev: boolean; isTest: boolean },
): string | undefined {
  if (!context.dev) return undefined;
  if (context.isTest) return 'Test level: results are not saved.';
  if (report.draft) return 'Andromeda draft (dev only): results are not saved.';
  if (report.devGodMode) return 'Dev god mode was on: this result was not saved.';
  if (report.gravityOverridden) return 'Dev gravity override was on: this result was not saved.';
  return undefined;
}
