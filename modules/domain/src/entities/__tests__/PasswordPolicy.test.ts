import { describe, expect, it } from 'vitest';
import { validatePassword, utf8ByteLength } from '../PasswordPolicy';
import { PasswordErrorCode } from '../../errors/PasswordError';

describe('validatePassword', () => {
  it('rejects 7 characters and accepts 8', () => {
    expect(validatePassword('a'.repeat(7))).toBe(PasswordErrorCode.TOO_SHORT);
    expect(validatePassword('a'.repeat(8))).toBeNull();
  });

  it('accepts 72 bytes and rejects 73 bytes (ASCII)', () => {
    expect(validatePassword('a'.repeat(72))).toBeNull();
    expect(validatePassword('a'.repeat(73))).toBe(PasswordErrorCode.TOO_LONG);
  });

  it('counts multi-byte characters in bytes (Cyrillic, 2 bytes)', () => {
    expect(validatePassword('ж'.repeat(36))).toBeNull();
    expect(validatePassword('ж'.repeat(37))).toBe(PasswordErrorCode.TOO_LONG);
  });

  it('counts emoji as one character and 4 bytes', () => {
    expect(utf8ByteLength('😀')).toBe(4);
    expect(validatePassword('😀'.repeat(18))).toBeNull();
    expect(validatePassword('😀'.repeat(19))).toBe(PasswordErrorCode.TOO_LONG);
    expect(validatePassword('😀'.repeat(7))).toBe(PasswordErrorCode.TOO_SHORT);
  });
});
