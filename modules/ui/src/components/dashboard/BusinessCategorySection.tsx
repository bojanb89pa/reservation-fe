import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Business } from '@fe/domain';
import { useBusinessCategories } from '../../hooks/useBusinessCategories';
import { useSetBusinessCategory } from '../../hooks/useBusinesses';
import { isOwnerRequiredError } from './ownerRequiredError';
import styles from './BusinessCategorySection.module.css';

interface Props {
  business: Business;
  /** Only an OWNER of the business or an ADMIN may change the category. */
  canManage: boolean;
}

export function BusinessCategorySection({ business, canManage }: Props) {
  const { t } = useTranslation();
  const { data: categories = [] } = useBusinessCategories();
  const { mutateAsync: setCategory, isPending, error } = useSetBusinessCategory(business.id!);
  const [selectedId, setSelectedId] = useState<string | null>(business.categoryId ?? null);

  useEffect(() => {
    setSelectedId(business.categoryId ?? null);
  }, [business.categoryId]);

  const isDirty = selectedId !== (business.categoryId ?? null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await setCategory(selectedId);
  };

  const currentName = business.category?.name ?? t('businessCategory.othersDefault');

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{t('businessCategory.title')}</h2>
        <span className={styles.sectionMeta}>{currentName}</span>
      </div>

      {canManage && (
        <form onSubmit={handleSave} className={styles.form}>
          <select
            className="form-input"
            aria-label={t('businessCategory.title')}
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(e.target.value || null)}
          >
            <option value="">{t('businessCategory.othersOption')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-secondary" disabled={isPending || !isDirty}>
            {t('businessCategory.save')}
          </button>
        </form>
      )}

      {canManage && error && (
        <div className={styles.error} role="alert">
          {isOwnerRequiredError(error)
            ? t('businessOwnerRequired.message')
            : error instanceof Error
              ? error.message
              : t('businessCategory.errorUpdate')}
        </div>
      )}
    </section>
  );
}
