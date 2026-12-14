import { useTranslation } from 'react-i18next';
import { SUPPORTED_USER_LANGUAGES, isUserLanguage } from '@fe/domain';
import type { UserLanguage } from '@fe/domain';
import { LANGUAGE_NAMES } from '../i18n/languages';

interface Props {
  id: string;
  value: UserLanguage;
  onChange: (language: UserLanguage) => void;
  disabled?: boolean;
}

export function LanguageSelect({ id, value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>
        {t('language.label')}
      </label>
      <select
        id={id}
        name="language"
        className="form-input"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          if (isUserLanguage(e.target.value)) onChange(e.target.value);
        }}
      >
        {SUPPORTED_USER_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {LANGUAGE_NAMES[lang]}
          </option>
        ))}
      </select>
    </div>
  );
}
