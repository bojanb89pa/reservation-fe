import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toUserLanguage } from '@fe/domain';
import type { UserLanguage } from '@fe/domain';
import { saveLanguage } from '../i18n/languages';
import { useCurrentUser } from './useProfilePicture';
import { useUpdateOwnProfile } from './useUpdateOwnProfile';

/**
 * Switches the UI language and remembers it in localStorage. For a signed-in user the choice is
 * also written to the profile (PATCH /users/me re-sends the current names, they are required).
 */
export function useChangeLanguage() {
  const { i18n } = useTranslation();
  const { user } = useCurrentUser();
  const { mutate, isPending } = useUpdateOwnProfile();

  const changeLanguage = useCallback(
    (
      language: UserLanguage,
      callbacks?: { onSuccess?: () => void; onError?: (e: unknown) => void },
    ) => {
      void i18n.changeLanguage(language);
      saveLanguage(language);
      if (user) {
        mutate({ firstName: user.firstName, lastName: user.lastName, language }, callbacks);
      }
    },
    [i18n, user, mutate],
  );

  return { changeLanguage, isPending };
}

/**
 * After sign-in the profile language becomes the UI language. A profile without a language
 * gets the current UI language written once, so existing users fill themselves in.
 */
export function useSyncProfileLanguage() {
  const { i18n } = useTranslation();
  const { user } = useCurrentUser();
  const { mutate } = useUpdateOwnProfile();
  const handledUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id || handledUserId.current === user.id) return;
    handledUserId.current = user.id;
    if (user.language == null) {
      mutate({
        firstName: user.firstName,
        lastName: user.lastName,
        language: toUserLanguage(i18n.language),
      });
      return;
    }
    const language = toUserLanguage(user.language);
    void i18n.changeLanguage(language);
    saveLanguage(language);
  }, [user, i18n, mutate]);
}
