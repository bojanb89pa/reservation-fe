import os
os.chdir('/home/bojanb/Projects/Reservations/Code/reservation-fe-worktrees/ticket-621-ui-jezik-korisnika-prekidac-i-profil-upisuju-patch/modules/ui/src')

def edit(p, pairs):
    s = open(p).read()
    for a, b in pairs:
        if a not in s:
            print('MISSING in', p, ':', a[:50])
        s = s.replace(a, b, 1)
    open(p, 'w').write(s)

edit('components/layout/Header.tsx', [
    ("import { useHasActiveBusiness } from '../../hooks/useBusinesses';",
     "import { useHasActiveBusiness } from '../../hooks/useBusinesses';\nimport { useChangeLanguage, useSyncProfileLanguage } from '../../hooks/useUserLanguage';"),
    ("  const switchLang = (lang: string) => {\n    i18n.changeLanguage(lang);\n    localStorage.setItem('lang', lang);\n  };\n",
     "  useSyncProfileLanguage();\n  const { changeLanguage: switchLang } = useChangeLanguage();\n"),
    ("const LANGS = ['en', 'sr'] as const;", "const LANGS = ['en', 'sr'] as const satisfies readonly UserLanguage[];"),
    ("import { useTranslation } from 'react-i18next';", "import { useTranslation } from 'react-i18next';\nimport type { UserLanguage } from '@fe/domain';"),
])

for f, lab, err, gen in [
    ('en', 'Language', 'This language is not supported.', 'The language could not be saved. Please try again.'),
    ('sr', 'Jezik', 'Ovaj jezik nije podržan.', 'Jezik nije sačuvan. Pokušaj ponovo.'),
]:
    edit('i18n/locales/%s.ts' % f, [(
        "  profileName: {",
        "  language: {\n    label: '%s',\n    sectionTitle: '%s',\n    errorUnsupported: '%s',\n    errorGeneric: '%s',\n  },\n  profileName: {" % (lab, lab, err, gen))])

edit('hooks/useProfileNameMessages.ts', [
    ("import { useTranslation } from 'react-i18next';", "import { useTranslation } from 'react-i18next';\nimport { useLanguageMessages } from './useUserLanguage';"),
    ("  const { t } = useTranslation();\n", "  const { t } = useTranslation();\n  const languageMessage = useLanguageMessages();\n"),
    ("    (error: unknown): string => {\n", "    (error: unknown): string => {\n      const unsupported = languageMessage(error);\n      if (unsupported) return unsupported;\n"),
    ("[t],", "[t, languageMessage],"),
])

edit('hooks/useAdminUserMessages.ts', [
    ("import { usePasswordMessages } from './usePasswordMessages';", "import { usePasswordMessages } from './usePasswordMessages';\nimport { useLanguageMessages } from './useUserLanguage';"),
    ("  const { messageForError } = usePasswordMessages();\n", "  const { messageForError } = usePasswordMessages();\n  const languageMessage = useLanguageMessages();\n"),
    ("      if (passwordMessage) return passwordMessage;\n", "      if (passwordMessage) return passwordMessage;\n      const unsupported = languageMessage(error);\n      if (unsupported) return unsupported;\n"),
    ("[t, messageForError]", "[t, messageForError, languageMessage]"),
])

edit('pages/dashboard/DashboardUsersPage.tsx', [
    ("import type { User, UserStatus } from '@fe/domain';", "import type { User, UserLanguage, UserStatus } from '@fe/domain';"),
    ("    roles: User['roles'];\n  }) => {\n    setFormError(null);\n    try {\n      await createUser({",
     "    roles: User['roles'];\n    language?: UserLanguage;\n  }) => {\n    setFormError(null);\n    try {\n      await createUser({"),
    ("        roles: values.roles,\n      });\n      reset();", "        roles: values.roles,\n        language: values.language,\n      });\n      reset();"),
])

edit('components/admin-user/UserForm.tsx', [
    ("import type { User, Role } from '@fe/domain';",
     "import { toUserLanguage } from '@fe/domain';\nimport type { User, Role, UserLanguage } from '@fe/domain';\nimport { LanguageSelect } from '../LanguageSelect';"),
    ("  roles: Role[];\n}", "  roles: Role[];\n  language?: UserLanguage;\n}"),
    ("  const { t } = useTranslation();\n  const isEdit", "  const { t, i18n } = useTranslation();\n  const isEdit"),
    ("  const [rolesTouched,", "  const [language, setLanguage] = useState<UserLanguage>(() => toUserLanguage(i18n.language));\n  const [rolesTouched,"),
    ("      roles,\n    });", "      roles,\n      language: isEdit ? undefined : language,\n    });"),
    ("""      <div className="form-field">
        <label className="form-label">{t('userForm.rolesLabel')}</label>""",
     """      {!isEdit && <LanguageSelect id="user-form-language" value={language} onChange={setLanguage} />}

      <div className="form-field">
        <label className="form-label">{t('userForm.rolesLabel')}</label>"""),
])

edit('pages/RegisterPage.tsx', [
    ("import { registerUseCase, env } from '../app/container';",
     "import type { UserLanguage } from '@fe/domain';\nimport { registerUseCase, env } from '../app/container';\nimport { LanguageSelect } from '../components/LanguageSelect';\nimport { initialLanguage } from '../i18n/languages';\nimport { useLanguageMessages } from '../hooks/useUserLanguage';"),
    ("  const { t } = useTranslation();\n", "  const { t, i18n } = useTranslation();\n  const languageMessage = useLanguageMessages();\n"),
    ("      password: '',\n    };", "      password: '',\n      language: initialLanguage(),\n    };"),
    ("const [form, setForm] = useState(() => {",
     "const [form, setForm] = useState<{\n    firstName: string;\n    lastName: string;\n    email: string;\n    password: string;\n    language: UserLanguage;\n  }>(() => {"),
    ("  const handleSubmit", "  const handleLanguageChange = (language: UserLanguage) => {\n    setForm((f) => ({ ...f, language }));\n    void i18n.changeLanguage(language);\n  };\n\n  const handleSubmit"),
    ("        messageForError(err) ??", "        messageForError(err) ??\n          languageMessage(err) ??"),
    ("""          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>""",
     """          <LanguageSelect
            id="register-language"
            value={form.language}
            onChange={handleLanguageChange}
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>"""),
])

edit('pages/AccountPage.tsx', [
    ("import { ProfileNameSection }", "import { LanguageSection } from '../components/account/LanguageSection';\nimport { ProfileNameSection }"),
    ("          <ProfileNameSection user={user} />\n", "          <ProfileNameSection user={user} />\n          <LanguageSection />\n"),
])

open('components/account/LanguageSection.tsx', 'w').write("""import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toUserLanguage } from '@fe/domain';
import type { UserLanguage } from '@fe/domain';
import { LanguageSelect } from '../LanguageSelect';
import { useChangeLanguage, useLanguageMessages } from '../../hooks/useUserLanguage';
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
""")
