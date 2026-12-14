import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { DomainError, UserErrorCode } from '@fe/domain';

/** Localized message for a BE "unsupported language" 400, otherwise null. */
export function useLanguageMessages() {
  const { t } = useTranslation();
  return useCallback(
    (error: unknown): string | null =>
      error instanceof DomainError && error.code === UserErrorCode.LANGUAGE_UNSUPPORTED
        ? t('language.errorUnsupported')
        : null,
    [t],
  );
}
