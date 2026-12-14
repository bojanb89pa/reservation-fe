import { describe, expect, it } from 'vitest';
import {
  DEFAULT_USER_LANGUAGE,
  isUserLanguage,
  matchUserLanguage,
  resolvePreferredUserLanguage,
  toUserLanguage,
} from '../UserLanguage';

describe('resolvePreferredUserLanguage', () => {
  it('maps sr-RS to sr', () => {
    expect(resolvePreferredUserLanguage(['sr-RS'])).toBe('sr');
  });

  it('falls back to en for de-DE', () => {
    expect(resolvePreferredUserLanguage(['de-DE'])).toBe('en');
  });

  it('maps en-US to en', () => {
    expect(resolvePreferredUserLanguage(['en-US'])).toBe('en');
  });

  it('takes the first supported entry in order', () => {
    expect(resolvePreferredUserLanguage(['de-DE', 'sr-Latn-RS', 'en-GB'])).toBe('sr');
  });

  it('returns the default for an empty list', () => {
    expect(resolvePreferredUserLanguage([])).toBe(DEFAULT_USER_LANGUAGE);
  });
});

describe('matchUserLanguage', () => {
  it('matches by base code, case-insensitively', () => {
    expect(matchUserLanguage('sr-Latn-RS')).toBe('sr');
    expect(matchUserLanguage('EN_gb')).toBe('en');
  });

  it('returns null for unsupported or missing values', () => {
    expect(matchUserLanguage('de')).toBeNull();
    expect(matchUserLanguage(null)).toBeNull();
    expect(matchUserLanguage('')).toBeNull();
  });
});

describe('toUserLanguage', () => {
  it('defaults null and unsupported values to en', () => {
    expect(toUserLanguage(null)).toBe('en');
    expect(toUserLanguage(undefined)).toBe('en');
    expect(toUserLanguage('fr')).toBe('en');
    expect(toUserLanguage('sr')).toBe('sr');
  });
});

describe('isUserLanguage', () => {
  it('accepts only exact supported codes', () => {
    expect(isUserLanguage('sr')).toBe(true);
    expect(isUserLanguage('en')).toBe(true);
    expect(isUserLanguage('sr-RS')).toBe(false);
    expect(isUserLanguage(1)).toBe(false);
  });
});
