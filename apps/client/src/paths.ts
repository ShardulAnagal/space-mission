/** Every screen's URL in one place. Ids in the catalogue are already URL-safe. */
export const paths = {
  title: '/',
  galaxy: '/galaxy',
  system: (systemId: string) => `/system/${systemId}`,
  level: (levelId: string) => `/level/${levelId}`,
  /** `devJump` lets the dev menu launch locked levels (development builds only). */
  play: (levelId: string, devJump = false) => `/play/${levelId}${devJump ? '?dev=1' : ''}`,
  settings: '/settings',
  login: '/login',
  register: '/register',
  leaderboards: '/leaderboards',
  /** Deep Space Run (endless mode). */
  endless: '/endless',
  dev: '/dev',
} as const;
