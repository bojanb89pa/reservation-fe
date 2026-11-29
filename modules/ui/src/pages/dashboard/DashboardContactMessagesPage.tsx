import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CONTACT_MESSAGE_STATUSES } from '@fe/domain';
import type { ContactMessageStatus } from '@fe/domain';
import { useContactMessagesList } from '../../hooks/useContactMessages';
import { ErrorState } from '../../components/ErrorState';
import styles from './DashboardContactMessagesPage.module.css';

const PAGE_SIZE = 20;

export function DashboardContactMessagesPage() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<ContactMessageStatus | ''>('NEW');
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch, isRefetching } = useContactMessagesList(
    { status: status || undefined },
    { page, size: PAGE_SIZE },
  );

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(iso),
    );

  const handleStatusChange = (value: ContactMessageStatus | '') => {
    setStatus(value);
    setPage(0);
  };

  return (
    <div>
      <div className={styles.topbar}>
        <div className={styles.eyebrow}>{t('dashboard.eyebrow')}</div>
        <h1 className={styles.pageTitle}>{t('dashboardContactMessages.title')}</h1>
      </div>

      <div className={styles.filters}>
        <label htmlFor="contact-message-status-filter">
          {t('dashboardContactMessages.filterLabel')}
        </label>
        <select
          id="contact-message-status-filter"
          className="form-input"
          value={status}
          onChange={(e) => handleStatusChange(e.target.value as ContactMessageStatus | '')}
        >
          <option value="">{t('dashboardContactMessages.statusAll')}</option>
          {CONTACT_MESSAGE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`dashboardContactMessages.status.${s}`)}
            </option>
          ))}
        </select>
      </div>

      {isLoading && (
        <div className="page-loading">
          <div className="spinner" />
        </div>
      )}

      {isError && (
        <ErrorState
          message={t('dashboardContactMessages.loadError')}
          onRetry={refetch}
          isRetrying={isRefetching}
        />
      )}

      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('dashboardContactMessages.colDate')}</th>
                  <th>{t('dashboardContactMessages.colName')}</th>
                  <th>{t('dashboardContactMessages.colCategory')}</th>
                  <th>{t('dashboardContactMessages.colMessage')}</th>
                  <th>{t('dashboardContactMessages.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((m) => (
                  <tr key={m.id} data-testid="contact-message-row">
                    <td>{formatDate(m.createdAt)}</td>
                    <td>
                      <Link to={`/dashboard/contact-messages/${m.id}`} className={styles.link}>
                        {m.name}
                      </Link>
                    </td>
                    <td>{t(`contact.categories.${m.category}`)}</td>
                    <td className={styles.preview}>{m.message}</td>
                    <td>{t(`dashboardContactMessages.status.${m.status}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.content.length === 0 && (
              <div className={styles.empty}>{t('dashboardContactMessages.empty')}</div>
            )}
          </div>

          <div className={styles.pagination}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              {t('dashboardContactMessages.prevPage')}
            </button>
            <span className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-500)' }}>
              {t('dashboardContactMessages.pageOf', {
                page: page + 1,
                total: Math.max(data.totalPages, 1),
              })}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={page + 1 >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('dashboardContactMessages.nextPage')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
