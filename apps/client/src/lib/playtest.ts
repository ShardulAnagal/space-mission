/** Optional feedback form link (VITE_FEEDBACK_URL); the title screen hides it when not set. */
export const FEEDBACK_URL = (import.meta.env.VITE_FEEDBACK_URL ?? '').trim();
/** Playtest builds (`npm run build:playtest`) show "Copy my results" on the title screen. */
export const PLAYTEST_BUILD = import.meta.env.VITE_PLAYTEST === 'true';
