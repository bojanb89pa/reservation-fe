/** BE error codes (`code` field of a 400 body) for a password that breaks the policy. */
export enum PasswordErrorCode {
  /** Password shorter than `MIN_PASSWORD_LENGTH` characters. */
  TOO_SHORT = 'error.user.password_too_short',
  /** Password longer than `MAX_PASSWORD_BYTES` UTF-8 bytes. */
  TOO_LONG = 'error.user.password_too_long',
}
