import { matchUserLanguage, resolvePreferredUserLanguage } from '@fe/domain';
import type { UserLanguage } from '@fe/domain';

const STORAGE_KEY = 'lang';

/** Each language is shown in its own language, whatever the UI language is. */
export const LANGUAGE_NAMES: Record<UserLanguage, string> = {
  sr: 'Srpski',
  en: 'English',
};

export function readSavedLanguage(): UserLanguage | null {
  try {
    return typeof localStorage !== 'undefined'
      ? matchUserLanguage(localStorage.getItem(STORAGE_KEY))
      : null;
  } catch {
    // Storage can be blocked in a third-party iframe (the booking widget).
    return null;
  }
}

export function saveLanguage(lang: UserLanguage): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* private mode */
  }
}

/** Saved choice first, then the browser's preferred languages, then `en`. */
export function initialLanguage(): UserLanguage {
  return (
    readSavedLanguage() ??
    resolvePreferredUserLanguage(typeof navigator !== 'undefined' ? navigator.languages : [])
  );
}
