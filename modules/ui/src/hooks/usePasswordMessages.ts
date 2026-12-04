import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DomainError,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  PasswordErrorCode,
  validatePassword,
} from '@fe/domain';

const KEY_BY_CODE: Record<PasswordErrorCode, string> = {
  [PasswordErrorCode.TOO_SHORT]: 'passwordPolicy.tooShort',
  [PasswordErrorCode.TOO_LONG]: 'passwordPolicy.tooLong',
};

function isPasswordCode(code: unknown): code is PasswordErrorCode {
  return Object.values<unknown>(PasswordErrorCode).includes(code);
}

/**
 * One localized message per password rule violation, shared by RegisterPage, UserForm and
 * ResetPasswordDialog. Covers both the client-side check and the BE 400 error code.
 */
export function usePasswordMessages() {
  const { t } = useTranslation();

  const messageForCode = useCallback(
    (code: PasswordErrorCode): string =>
      t(KEY_BY_CODE[code], { min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_BYTES }),
    [t],
  );

  /** Localized message when the password breaks the rule, otherwise null. */
  const validate = useCallback(
    (password: string): string | null => {
      const code = validatePassword(password);
      return code ? messageForCode(code) : null;
    },
    [messageForCode],
  );

  /** Localized message when the error is a BE password-policy 400, otherwise null. */
  const messageForError = useCallback(
    (error: unknown): string | null =>
      error instanceof DomainError && isPasswordCode(error.code)
        ? messageForCode(error.code)
        : null,
    [messageForCode],
  );

  return { validate, messageForError };
}
