import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toUserLanguage } from '@fe/domain';
import type { UserLanguage } from '@fe/domain';
import { LanguageSelect } from '../LanguageSelect';
import { useChangeLanguage } from '../../hooks/useUserLanguage';
import { useLanguageMessages } from '../../hooks/useLanguageMessages';
import styles from './ProfilePictureSection.module.css';

export function LanguageSection() {
  const { t, i18n } = useTranslation();
  const languageMessage = useLanguageMessages();
  const { changeLanguage, isPending } = useChangeLanguage();
  const [error, setError] = useState<string | null>(null);

  const handleChange = (language: UserLanguage) => {
    setError(null);
    changeLanguage(language, {
      onError: (err: unknown) => setError(languageMessage(err) ?? t('language.errorGeneric')),
    });
  };

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{t('language.sectionTitle')}</h2>
      </div>
      <LanguageSelect
        id="profile-language"
        value={toUserLanguage(i18n.language)}
        onChange={handleChange}
        disabled={isPending}
      />
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
