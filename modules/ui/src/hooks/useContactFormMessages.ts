import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ContactMessageRateLimitError, ValidationError } from '@fe/domain';

/**
 * The 429 error carries a hardcoded message key from the domain, so it routes through i18n;
 * ValidationError already carries the backend's specific reason and is shown as-is.
 */
export function useContactFormMessages() {
  const { t } = useTranslation();

  const errorMessage = useCallback(
    (error: unknown): string => {
      if (error instanceof ContactMessageRateLimitError) return t('contact.errorRateLimit');
      if (error instanceof ValidationError && error.message) return error.message;
      return t('contact.errorGeneric');
    },
    [t],
  );

  return { errorMessage };
}
