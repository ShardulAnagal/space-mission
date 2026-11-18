/**
 * The game's public name and tagline, in ONE place. "Space Mission" is a working title: to
 * rename the game, change it here. The title screen, the browser tab title, the meta
 * description, the Settings text and the playtest results all read from this constant.
 * Things that can't read it (package names, the database, storage keys…) are listed in
 * docs/ARCHITECTURE.md ("Renaming the game").
 */
export const GAME_BRAND = {
  /** Display name, e.g. on the title screen and in the browser tab. */
  name: 'Space Mission',
  /** One line under the name on the title screen. */
  tagline: 'Fly across the Milky Way, one planet at a time.',
  /** Store / meta description (neutral wording; no comparisons to other games). */
  description:
    'A level-based physics space game with star ratings and unlockable worlds: fly from planet to planet using each world’s real gravity.',
} as const;
