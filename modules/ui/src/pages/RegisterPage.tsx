import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import type { UserLanguage } from '@fe/domain';
import { registerUseCase, env } from '../app/container';
import { LanguageSelect } from '../components/LanguageSelect';
import { initialLanguage } from '../i18n/languages';
import { useLanguageMessages } from '../hooks/useLanguageMessages';
import { usePasswordMessages } from '../hooks/usePasswordMessages';
import styles from './AuthPage.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const languageMessage = useLanguageMessages();
  const { validate, messageForError } = usePasswordMessages();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    language: UserLanguage;
  }>(() => {
    // Invitation emails link to /register?email=<email>; prefill only a valid address.
    const inviteEmail = searchParams.get('email') ?? '';
    return {
      firstName: '',
      lastName: '',
      email: EMAIL_PATTERN.test(inviteEmail) ? inviteEmail : '',
      password: '',
      language: initialLanguage(),
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleLanguageChange = (language: UserLanguage) => {
    setForm((f) => ({ ...f, language }));
    void i18n.changeLanguage(language);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const passwordError = validate(form.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setLoading(true);
    try {
      await registerUseCase.execute(form);
      setSuccess(true);
    } catch (err: unknown) {
      setError(
        messageForError(err) ??
          languageMessage(err) ??
          (err instanceof Error ? err.message : t('auth.registrationFailed')),
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className="eyebrow-rule">{t('auth.almostThere')}</div>
          <h1 className={styles.title}>{t('auth.checkInbox')}</h1>
          <p style={{ color: 'var(--ink-700)', fontSize: 'var(--text-md)', lineHeight: 1.6 }}>
            <Trans
              i18nKey="auth.activationSent"
              values={{ email: form.email }}
              components={{ bold: <strong /> }}
            />
          </p>
          <button
            className="btn btn-primary btn-block"
            style={{ marginTop: 24 }}
            onClick={() => navigate('/')}
          >
            {t('auth.backToHome')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className="eyebrow-rule">{t('auth.createAccount')}</div>
        <h1 className={styles.title}>{t('auth.joinReserva')}</h1>

        {error && (
          <div className="error-box" data-testid="register-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-field">
              <label className="form-label">{t('auth.firstName')}</label>
              <input
                name="firstName"
                required
                aria-label={t('auth.firstName')}
                className="form-input"
                value={form.firstName}
                onChange={handleChange}
              />
            </div>
            <div className="form-field">
              <label className="form-label">{t('auth.lastName')}</label>
              <input
                name="lastName"
                required
                aria-label={t('auth.lastName')}
                className="form-input"
                value={form.lastName}
                onChange={handleChange}
              />
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">{t('auth.email')}</label>
            <input
              name="email"
              type="email"
              required
              aria-label={t('auth.email')}
              className="form-input"
              value={form.email}
              onChange={handleChange}
            />
          </div>
          <div className="form-field">
            <label className="form-label">{t('auth.password')}</label>
            <input
              name="password"
              type="password"
              required
              aria-label={t('auth.password')}
              className="form-input"
              value={form.password}
              onChange={handleChange}
            />
          </div>
          <LanguageSelect
            id="register-language"
            value={form.language}
            onChange={handleLanguageChange}
          />
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>

        <p className={styles.footer}>
          {t('legal.agreeNote')} <Link to="/terms">{t('footer.terms')}</Link> {t('legal.and')}{' '}
          <Link to="/privacy">{t('footer.privacy')}</Link>.
        </p>

        <p className={styles.footer}>
          {t('auth.alreadyHaveAccount')}{' '}
          <a href={`${env.authBaseUrl}/login`} style={{ color: 'var(--primary)' }}>
            {t('auth.signIn')}
          </a>
        </p>

        <div className={styles.divider}>{t('auth.or')}</div>

        <a
          href={`${env.authBaseUrl}/oauth2/authorization/google`}
          className={styles.btnGoogle}
          title={t('auth.signUpGoogle')}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
        </a>
      </div>
    </div>
  );
}
