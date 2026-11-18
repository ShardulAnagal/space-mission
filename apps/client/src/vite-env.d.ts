/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** "false" = review mode (all MVP levels open). Missing = true. See settings/progressionLocks.ts. */
  readonly VITE_PROGRESSION_LOCKS_ENABLED?: string;
  /** "false" = a static build with no server: accounts and leaderboards are never contacted. */
  readonly VITE_ONLINE_FEATURES?: string;
  /** "hash" = hash URLs (index.html#/galaxy), for static hosting in a subfolder or iframe. */
  readonly VITE_ROUTER?: string;
  /** "true" = a playtest build: shows "Copy my results" for testers. */
  readonly VITE_PLAYTEST?: string;
  /** Optional link for the title screen's "Send feedback" button (hidden when empty). */
  readonly VITE_FEEDBACK_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
