import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CONTACT_CATEGORIES,
  MAX_CONTACT_MESSAGE_LENGTH,
  MAX_CONTACT_NAME_LENGTH,
  MIN_CONTACT_MESSAGE_LENGTH,
} from '@fe/domain';
import type { ContactCategory } from '@fe/domain';
import { useSubmitContactMessage } from '../hooks/useContactMessages';
import { useContactFormMessages } from '../hooks/useContactFormMessages';
import { useCurrentUser } from '../hooks/useProfilePicture';
import styles from './ContactPage.module.css';

export function ContactPage() {
  const { t, i18n } = useTranslation();
  const { errorMessage } = useContactFormMessages();
  const { user } = useCurrentUser();
  const { mutateAsync: submit, isPending } = useSubmitContactMessage();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactCategory>(CONTACT_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Prefill once for a signed-in user, without overwriting what they already typed.
  const prefilled = useRef(false);
  useEffect(() => {
    if (!user || prefilled.current) return;
    prefilled.current = true;
    setName((current) => current || `${user.firstName} ${user.lastName}`.trim());
    setEmail((current) => current || user.email);
  }, [user]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await submit({
        name: name.trim(),
        email: email.trim(),
        category,
        message,
        honeypot,
        language: i18n.language?.startsWith('en') ? 'en' : 'sr',
      });
      setSent(true);
    } catch (err: unknown) {
      setError(errorMessage(err));
    }
  };

  const handleSendAnother = () => {
    setMessage('');
    setHoneypot('');
    setSent(false);
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className="eyebrow-rule">{t('contact.eyebrow')}</div>
        <h1 className={styles.title}>{t('contact.title')}</h1>

        {sent ? (
          <div className={styles.success} role="status">
            <h2 className={styles.successTitle}>{t('contact.successTitle')}</h2>
            <p>{t('contact.successText')}</p>
            <button type="button" className="btn btn-secondary" onClick={handleSendAnother}>
              {t('contact.sendAnother')}
            </button>
          </div>
        ) : (
          <>
            <p className={styles.intro}>{t('contact.intro')}</p>
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="contact-name">
                  {t('contact.name')}
                </label>
                <input
                  id="contact-name"
                  className="form-input"
                  type="text"
                  required
                  maxLength={MAX_CONTACT_NAME_LENGTH}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="contact-email">
                  {t('contact.email')}
                </label>
                <input
                  id="contact-email"
                  className="form-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="contact-category">
                  {t('contact.category')}
                </label>
                <select
                  id="contact-category"
                  className="form-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ContactCategory)}
                >
                  {CONTACT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`contact.categories.${c}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="contact-message">
                  {t('contact.message')}
                </label>
                <textarea
                  id="contact-message"
                  className={`form-input ${styles.textarea}`}
                  required
                  minLength={MIN_CONTACT_MESSAGE_LENGTH}
                  maxLength={MAX_CONTACT_MESSAGE_LENGTH}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <span className={styles.counter}>
                  {message.length} / {MAX_CONTACT_MESSAGE_LENGTH}
                </span>
              </div>

              {/* Honeypot: hidden from users and assistive tech; bots fill it in. */}
              <div className={styles.honeypot} aria-hidden="true">
                <input
                  type="text"
                  name="honeypot"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {error && (
                <div className="error-box" role="alert">
                  {error}
                </div>
              )}

              <div className={styles.actions}>
                <button type="submit" className="btn btn-primary" disabled={isPending}>
                  {isPending ? t('contact.sending') : t('contact.send')}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
