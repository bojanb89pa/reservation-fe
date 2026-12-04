import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_RESOURCE_NOTIFICATION_EMAIL_LENGTH } from '@fe/domain';
import { useBusinessMembers } from '../../hooks/useBusinessMembers';
import { useKnownResourceEmails } from '../../hooks/useResources';
import { mergeEmailSuggestions } from './mergeEmailSuggestions';
import styles from './ResourceNotificationEmailField.module.css';

interface Props {
  businessId: string;
  value: string;
  onChange: (value: string) => void;
  /** Resource being edited — its own address is not offered as a "other resource" suggestion. */
  excludeResourceId?: string;
  errorMessage?: string | null;
}

export function ResourceNotificationEmailField({
  businessId,
  value,
  onChange,
  excludeResourceId,
  errorMessage,
}: Props) {
  const { t } = useTranslation();
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const helpId = `${baseId}-help`;
  const errorId = `${baseId}-error`;
  const listId = `${baseId}-list`;

  const known = useKnownResourceEmails(businessId);
  const { data: owners } = useBusinessMembers(businessId, 'OWNER');
  const { data: employees } = useBusinessMembers(businessId, 'EMPLOYEE');

  // 1) other resources (most recent first), 2) members incl. invited without account.
  const otherResourceEmails = Object.entries(known)
    .filter(([id]) => id !== excludeResourceId)
    .map(([, email]) => email)
    .reverse();
  const memberEmails = [...(owners ?? []), ...(employees ?? [])].map((m) => m.email);
  const suggestions = mergeEmailSuggestions(otherResourceEmails, memberEmails);

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {t('dashboardBusiness.notificationEmailLabel')}
      </label>
      <input
        id={inputId}
        type="email"
        className="form-input"
        list={listId}
        maxLength={MAX_RESOURCE_NOTIFICATION_EMAIL_LENGTH}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={errorMessage ? `${helpId} ${errorId}` : helpId}
        aria-invalid={errorMessage ? true : undefined}
      />
      <datalist id={listId}>
        {suggestions.map((email) => (
          <option key={email} value={email} />
        ))}
      </datalist>
      <p id={helpId} className={styles.hint}>
        {t('dashboardBusiness.notificationEmailHelp')}
      </p>
      {errorMessage && (
        <p id={errorId} role="alert" className={styles.error}>
          {errorMessage}
        </p>
      )}
    </div>
  );
}
