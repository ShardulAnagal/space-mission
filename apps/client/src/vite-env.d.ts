/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** "false" = review mode (all MVP levels open). Missing = true. See settings/progressionLocks.ts. */
  readonly VITE_PROGRESSION_LOCKS_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
