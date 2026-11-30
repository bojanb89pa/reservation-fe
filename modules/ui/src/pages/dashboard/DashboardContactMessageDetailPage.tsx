import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MAX_CONTACT_ADMIN_NOTE_LENGTH, MAX_CONTACT_REPLY_BODY_LENGTH } from '@fe/domain';
import type { UpdateContactMessageCommand } from '@fe/domain';
import { useContactMessage, useUpdateContactMessage } from '../../hooks/useContactMessages';
import { useContactReplies, useSendContactReply } from '../../hooks/useContactReplies';
import { useAdminUserMessages } from '../../hooks/useAdminUserMessages';
import { ErrorState } from '../../components/ErrorState';
import styles from './DashboardContactMessageDetailPage.module.css';

export function DashboardContactMessageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { errorMessage } = useAdminUserMessages();

  const { data: message, isLoading, isError, refetch, isRefetching } = useContactMessage(id);
  const { mutateAsync: update, isPending } = useUpdateContactMessage();

  const { data: replies, isError: repliesError } = useContactReplies(id);
  const { mutateAsync: sendReply, isPending: isSending } = useSendContactReply();

  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replyNotice, setReplyNotice] = useState<string | null>(null);

  // The history is shown oldest first regardless of the order the API returns.
  const sortedReplies = [...(replies ?? [])].sort(
    (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
  );

  const submitReply = async (body: string) => {
    if (!id) return;
    setError(null);
    setReplyNotice(null);
    try {
      const reply = await sendReply({ id, command: { body } });
      if (reply.deliveryStatus === 'SENT') {
        setReplyBody('');
      } else {
        // FAILED is a 201 too: keep the text and show the notice; the entry itself shows the error.
        setReplyBody(body);
        setReplyNotice(t('dashboardContactMessageDetail.replyFailedNotice'));
      }
    } catch (err: unknown) {
      setError(errorMessage(err));
    }
  };

  const savedNote = message?.adminNote ?? '';
  useEffect(() => {
    setNote(savedNote);
  }, [savedNote]);

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(iso),
    );

  const run = async (command: UpdateContactMessageCommand) => {
    if (!id) return;
    setError(null);
    try {
      await update({ id, command });
    } catch (err: unknown) {
      setError(errorMessage(err));
    }
  };

  if (isLoading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t('dashboardContactMessageDetail.loadError')}
        onRetry={refetch}
        isRetrying={isRefetching}
      />
    );
  }

  if (!message) {
    return <div className="error-box">{t('dashboardContactMessageDetail.notFound')}</div>;
  }

  return (
    <div>
      <div className={styles.topbar}>
        <Link to="/dashboard/contact-messages" className={styles.breadcrumb}>
          {t('dashboardContactMessageDetail.back')}
        </Link>
        <h1 className={styles.pageTitle}>{t('dashboardContactMessageDetail.title')}</h1>
      </div>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <section className={styles.card}>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.name')}</span>
          <span className={styles.infoValue}>{message.name}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.email')}</span>
          <span className={styles.infoValue}>{message.email}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.category')}</span>
          <span className={styles.infoValue}>{t(`contact.categories.${message.category}`)}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.status')}</span>
          <span className={styles.infoValue}>
            {t(`dashboardContactMessages.status.${message.status}`)}
          </span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.received')}</span>
          <span className={styles.infoValue}>{formatDate(message.createdAt)}</span>
        </div>
        {message.answeredAt && (
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>{t('dashboardContactMessageDetail.answered')}</span>
            <span className={styles.infoValue}>{formatDate(message.answeredAt)}</span>
          </div>
        )}
        {message.answeredBy && (
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>
              {t('dashboardContactMessageDetail.answeredBy')}
            </span>
            <span className={styles.infoValue}>{message.answeredBy}</span>
          </div>
        )}

        <p className={styles.body}>{message.message}</p>

        <div className={styles.noteField}>
          <label className={styles.noteLabel} htmlFor="contact-message-note">
            {t('dashboardContactMessageDetail.note')}
          </label>
          <textarea
            id="contact-message-note"
            className={`form-input ${styles.textarea}`}
            maxLength={MAX_CONTACT_ADMIN_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className={styles.counter}>
            {note.length} / {MAX_CONTACT_ADMIN_NOTE_LENGTH}
          </span>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={isPending || note === savedNote}
            onClick={() => run({ adminNote: note })}
          >
            {t('dashboardContactMessageDetail.saveNote')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isPending || message.status === 'ANSWERED'}
            onClick={() => run({ status: 'ANSWERED' })}
          >
            {t('dashboardContactMessageDetail.markAnswered')}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={isPending || message.status === 'ARCHIVED'}
            onClick={() => run({ status: 'ARCHIVED' })}
          >
            {t('dashboardContactMessageDetail.archive')}
          </button>
        </div>

        <div className={styles.replySection}>
          <h2 className={styles.noteLabel}>{t('dashboardContactMessageDetail.replyHistory')}</h2>
          {repliesError && (
            <div className="error-box" role="alert">
              {t('dashboardContactMessageDetail.replyLoadError')}
            </div>
          )}
          {!repliesError && sortedReplies.length === 0 && (
            <p className={styles.counter}>{t('dashboardContactMessageDetail.replyEmpty')}</p>
          )}
          <ul className={styles.replyList}>
            {sortedReplies.map((reply) => (
              <li key={reply.id} className={styles.reply} data-testid="contact-reply">
                <div className={styles.replyMeta}>
                  <span>{formatDate(reply.sentAt)}</span>
                  <span
                    className={reply.deliveryStatus === 'FAILED' ? styles.replyFailed : undefined}
                  >
                    {reply.deliveryStatus === 'SENT'
                      ? t('dashboardContactMessageDetail.replySent')
                      : t('dashboardContactMessageDetail.replyFailed')}
                  </span>
                </div>
                <p className={styles.replyBody}>{reply.body}</p>
                {reply.deliveryStatus === 'FAILED' && (
                  <>
                    {reply.error && <p className={styles.replyFailed}>{reply.error}</p>}
                    <div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isSending}
                        onClick={() => submitReply(reply.body)}
                      >
                        {t('dashboardContactMessageDetail.replyRetry')}
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>

          {replyNotice && (
            <div className="error-box" role="alert">
              {replyNotice}
            </div>
          )}
          <div className={styles.noteField}>
            <label className={styles.noteLabel} htmlFor="contact-message-reply">
              {t('dashboardContactMessageDetail.replyLabel')}
            </label>
            <textarea
              id="contact-message-reply"
              className={`form-input ${styles.textarea}`}
              maxLength={MAX_CONTACT_REPLY_BODY_LENGTH}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
            />
            <span className={styles.counter}>
              {replyBody.length} / {MAX_CONTACT_REPLY_BODY_LENGTH}
            </span>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isSending || replyBody.trim().length === 0}
              onClick={() => submitReply(replyBody)}
            >
              {isSending
                ? t('dashboardContactMessageDetail.replySending')
                : t('dashboardContactMessageDetail.replySend')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
