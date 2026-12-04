import { PasswordErrorCode } from '../errors/PasswordError';

/** Minimum password length, counted in characters (Unicode code points). */
export const MIN_PASSWORD_LENGTH = 8;

/** Maximum password size in UTF-8 bytes (bcrypt only uses the first 72). */
export const MAX_PASSWORD_BYTES = 72;

/** Number of UTF-8 bytes of `value`, computed without browser APIs. */
export function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const cp = char.codePointAt(0) as number;
    if (cp < 0x80) bytes += 1;
    else if (cp < 0x800) bytes += 2;
    else if (cp < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

/**
 * Pure pre-flight check of the password rule (min 8 characters, max 72 UTF-8 bytes).
 * The backend repeats it on register, admin create and admin reset; login is not
 * checked, so existing short passwords keep working.
 * Returns `null` when the password is acceptable.
 */
export function validatePassword(password: string): PasswordErrorCode | null {
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return PasswordErrorCode.TOO_SHORT;
  }
  if (utf8ByteLength(password) > MAX_PASSWORD_BYTES) {
    return PasswordErrorCode.TOO_LONG;
  }
  return null;
}
