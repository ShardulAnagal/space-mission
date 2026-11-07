/** Username and password rules, shared by the sign-up form and the server. */

export const USERNAME_RULES = { minLength: 3, maxLength: 20 } as const;
/** Long enough to be useful; the upper bound stops absurd inputs reaching the hasher. */
export const PASSWORD_RULES = { minLength: 8, maxLength: 128 } as const;

const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;

/** Reserved names, compared case-insensitively and ignoring underscores. */
const RESERVED = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'sysadmin',
  'moderator',
  'mod',
  'support',
  'staff',
  'official',
  'spacemission',
  'guest',
  'anonymous',
  'null',
  'undefined',
  'api',
  'me',
  'you',
]);

/** Offensive fragments rejected anywhere in a name (a small, deliberately conservative list). */
const BLOCKED_FRAGMENTS = [
  'fuck',
  'shit',
  'cunt',
  'nigg',
  'fagg',
  'rape',
  'nazi',
  'hitler',
  'whore',
  'bitch',
  'slut',
  'porn',
];

/** Canonical form used for uniqueness: "Star_Pilot" and "star_pilot" are the same name. */
export function usernameKey(username: string): string {
  return username.toLowerCase();
}

/** Returns a problem description, or null if the username is acceptable. */
export function validateUsername(username: string): string | null {
  if (username.length < USERNAME_RULES.minLength || username.length > USERNAME_RULES.maxLength) {
    return `Usernames are ${USERNAME_RULES.minLength}–${USERNAME_RULES.maxLength} characters.`;
  }
  if (!USERNAME_PATTERN.test(username)) {
    return 'Use only letters, numbers and underscores.';
  }
  const squashed = usernameKey(username).replaceAll('_', '');
  if (RESERVED.has(squashed) || BLOCKED_FRAGMENTS.some((f) => squashed.includes(f))) {
    return 'That username is not available.';
  }
  return null;
}

/** Returns a problem description, or null if the password is acceptable. */
export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_RULES.minLength) {
    return `Passwords need at least ${PASSWORD_RULES.minLength} characters.`;
  }
  if (password.length > PASSWORD_RULES.maxLength) {
    return `Passwords can be at most ${PASSWORD_RULES.maxLength} characters.`;
  }
  return null;
}
