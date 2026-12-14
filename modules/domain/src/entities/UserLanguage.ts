/**
 * Language of a user account (`User.language`), used by the BE to localize every email and by
 * the FE as the UI language. BCP 47 base codes; adding a language means adding it here.
 */
export const SUPPORTED_USER_LANGUAGES = ['sr', 'en'] as const;

export type UserLanguage = (typeof SUPPORTED_USER_LANGUAGES)[number];

/** Matches the BE `app.mail.default-language`, used when nothing better is known. */
export const DEFAULT_USER_LANGUAGE: UserLanguage = 'en';

export function isUserLanguage(value: unknown): value is UserLanguage {
  return (
    typeof value === 'string' && (SUPPORTED_USER_LANGUAGES as readonly string[]).includes(value)
  );
}

/**
 * Maps a BCP 47 tag to a supported language by its base code (`sr-Latn-RS` → `sr`,
 * `en-GB` → `en`), or null when the base code is not supported.
 */
export function matchUserLanguage(tag: string | null | undefined): UserLanguage | null {
  if (!tag) return null;
  const base = tag.trim().split(/[-_]/)[0]?.toLowerCase();
  return isUserLanguage(base) ? base : null;
}

/** Narrows any stored/returned value to a supported language, defaulting to `en`. */
export function toUserLanguage(value: string | null | undefined): UserLanguage {
  return matchUserLanguage(value) ?? DEFAULT_USER_LANGUAGE;
}

/**
 * Picks the first supported language from an ordered preference list (e.g. the browser's
 * language list, passed in by the caller), or `en` when none is supported.
 */
export function resolvePreferredUserLanguage(
  preferred: readonly (string | null | undefined)[],
): UserLanguage {
  for (const tag of preferred) {
    const match = matchUserLanguage(tag);
    if (match) return match;
  }
  return DEFAULT_USER_LANGUAGE;
}
