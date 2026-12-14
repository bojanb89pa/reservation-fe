import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguageMessages } from './useLanguageMessages';

/**
 * Translates a rejected name update. The HTTP status is what we branch on —
 * the raw backend/axios message never reaches the user.
 */
export function useProfileNameMessages() {
  const { t } = useTranslation();
  const languageMessage = useLanguageMessages();

  return useCallback(
    (error: unknown): string => {
      const unsupported = languageMessage(error);
      if (unsupported) return unsupported;
      const status = (error as { status?: unknown } | null)?.status;
      switch (status) {
        case 400:
          return t('profileName.errorValidation');
        case 401:
          return t('profileName.errorUnauthorized');
        case 404:
          return t('profileName.errorNotFound');
        case 422:
          return t('profileName.errorRejected');
        default:
          return t('profileName.errorGeneric');
      }
    },
    [t, languageMessage],
  );
}
