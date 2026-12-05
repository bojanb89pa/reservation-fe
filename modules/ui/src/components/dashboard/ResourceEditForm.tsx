import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ResourceErrorCode } from '@fe/domain';
import type { Resource } from '@fe/domain';
import { useUpdateResource } from '../../hooks/useResources';
import { ResourceNotificationEmailField } from './ResourceNotificationEmailField';
import { isOwnerRequiredError } from './ownerRequiredError';

interface Props {
  businessId: string;
  resource: Resource;
  onDone: () => void;
}

export function ResourceEditForm({ businessId, resource, onDone }: Props) {
  const { t } = useTranslation();
  const { mutateAsync: updateResource, isPending } = useUpdateResource(businessId);
  const [name, setName] = useState(resource.name);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !resource.id) return;
    setError(null);
    try {
      await updateResource({
        id: resource.id,
        command: { name: name.trim(), notificationEmail: email.trim() || null },
      });
      onDone();
    } catch (err: unknown) {
      const invalid =
        err instanceof Error && err.message.includes(ResourceErrorCode.NOTIFICATION_EMAIL_INVALID);
      setError(
        isOwnerRequiredError(err)
          ? t('businessOwnerRequired.message')
          : invalid
            ? t('dashboardBusiness.notificationEmailInvalid')
            : t('dashboardBusiness.resourceSaveError'),
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={t('dashboardBusiness.editResourceForm', { name: resource.name })}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '0 20px 14px' }}
    >
      <input
        className="form-input"
        aria-label={t('dashboardBusiness.resourceNameLabel')}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <ResourceNotificationEmailField
        businessId={businessId}
        excludeResourceId={resource.id ?? undefined}
        value={email}
        onChange={setEmail}
        errorMessage={error}
      />
      <button type="submit" className="btn btn-secondary btn-sm" disabled={isPending}>
        {t('dashboardBusiness.saveResource')}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
        {t('dashboardBusiness.cancelEdit')}
      </button>
    </form>
  );
}
