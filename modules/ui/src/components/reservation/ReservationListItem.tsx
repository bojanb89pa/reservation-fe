import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { ReservationCancellationErrorCode } from '@fe/domain';
import type { Reservation, User } from '@fe/domain';
import {
  useApproveReservation,
  useRejectReservation,
  useCancelReservation,
  useDownloadReservationCalendar,
} from '../../hooks/useReservations';
import { calendarErrorKey } from '../../hooks/reservationCalendarFile';
import { useIsBusinessMember } from '../../hooks/useBusinessMembers';
import { useCurrentUserId } from '../../hooks/useCurrentRoles';
import { ReservationOriginBadge } from './ReservationOriginBadge';
import { UserBadge } from '../UserBadge';
import styles from './ReservationListItem.module.css';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isDeadlinePassed(err: unknown): boolean {
  return (
    err instanceof Error &&
    ((err as { code?: string }).code === ReservationCancellationErrorCode.CANCELLATION_DEADLINE_PASSED ||
      err.message === ReservationCancellationErrorCode.CANCELLATION_DEADLINE_PASSED)
  );
}

function truncate(id: string) {
  return `${id.slice(0, 8)}…`;
}

// Podrazumevana cancellation policy (isti default za sve biznise, kontrolni tiket #30) —
// nema još Business polja/endpointa za ovo, pa se ovde ponavlja BE default dok se ne doda.
const CANCELLABLE_STATUSES: ReadonlySet<Reservation['status']> = new Set(['PENDING_APPROVAL', 'CONFIRMED']);

interface Props {
  reservation: Reservation;
  showUserId?: boolean;
  showActions?: boolean;
  /** Resolved once for the whole list via a single batch lookup; `undefined` if the id was left out of it. */
  user?: User;
}

export function ReservationListItem({ reservation, showUserId, showActions, user }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { mutate: approve, isPending: approving, error: approveError } = useApproveReservation();
  const { mutate: reject, isPending: rejecting, error: rejectError } = useRejectReservation();
  const { mutate: cancel, isPending: cancelling, error: cancelError } = useCancelReservation();

  const {
    mutate: downloadCalendar,
    isPending: downloading,
    error: downloadError,
  } = useDownloadReservationCalendar();

  const canManage = useIsBusinessMember(reservation.business?.id);
  const currentUserId = useCurrentUserId();
  const isOwnReservation = !!reservation.userId && reservation.userId === currentUserId;
  const isPending = reservation.status === 'PENDING_APPROVAL';
  const isCancellable = CANCELLABLE_STATUSES.has(reservation.status);
  const canAddToCalendar =
    isOwnReservation && reservation.status === 'CONFIRMED' && !!reservation.id;
  const busy = approving || rejecting || cancelling;
  const error = approveError ?? rejectError ?? cancelError;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['reservations'] });

  const handleApprove = () =>
    approve({ resourceId: reservation.resourceId, id: reservation.id! }, { onSuccess: invalidate });

  const handleReject = () =>
    reject({ resourceId: reservation.resourceId, id: reservation.id! }, { onSuccess: invalidate });

  // WARNING: no dedicated confirm-dialog component exists yet, so native window.confirm is used — verify before merging
  const handleCancel = () => {
    if (!window.confirm(t('reservationCard.cancelConfirm'))) return;
    cancel({ resourceId: reservation.resourceId, id: reservation.id! }, { onSuccess: invalidate });
  };

  return (
    <div className={styles.item} data-testid="reservation-list-item">
      <div className={styles.header}>
        <span className={`${styles.badge} ${styles[reservation.status]}`}>
          {t(`reservationStatus.${reservation.status}`)}
        </span>
        <span className={styles.dates}>
          {formatDateTime(reservation.startTime)} → {formatDateTime(reservation.endTime)}
        </span>
        <ReservationOriginBadge origin={reservation.origin} originClient={reservation.originClient} />
      </div>

      <div className={styles.meta}>
        <span className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('reservationList.labelService')}</span>
          <span className={styles.metaValue}>
            {reservation.service
              ? `${reservation.service.name} · ${reservation.service.duration} ${reservation.service.durationUnit.toLowerCase()}`
              : truncate(reservation.serviceId)}
          </span>
        </span>
        <span className={styles.metaItem}>
          <span className={styles.metaLabel}>{t('reservationList.labelResource')}</span>
          <span className={styles.metaValue}>
            {reservation.resource?.name ?? truncate(reservation.resourceId)}
          </span>
        </span>
        {reservation.business && (
          <span className={styles.metaItem}>
            <span className={styles.metaLabel}>{t('reservationList.labelBusiness')}</span>
            <span className={styles.metaValue}>{reservation.business.name}</span>
          </span>
        )}
        {(showUserId || canManage) && reservation.userId && (
          <span className={styles.metaItem}>
            <span className={styles.metaLabel}>{t('reservationList.labelUser')}</span>
            <UserBadge userId={reservation.userId} user={user} />
          </span>
        )}
      </div>

      {showActions && isPending && canManage && (
        <div className={styles.actions}>
          <button className="btn btn-primary" onClick={handleApprove} disabled={busy}>
            {approving ? t('reservationCard.approving') : t('reservationCard.approve')}
          </button>
          <button className="btn btn-ghost" onClick={handleReject} disabled={busy}>
            {rejecting ? t('reservationCard.rejecting') : t('reservationCard.reject')}
          </button>
        </div>
      )}

      {isOwnReservation && isCancellable && (
        <div className={styles.actions}>
          {canAddToCalendar && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => downloadCalendar(reservation.id!)}
              disabled={downloading}
            >
              {downloading ? t('calendar.adding') : t('calendar.add')}
            </button>
          )}
          <button className="btn btn-ghost" onClick={handleCancel} disabled={busy}>
            {cancelling ? t('reservationCard.cancelling') : t('reservationCard.cancel')}
          </button>
        </div>
      )}

      {canAddToCalendar && downloadError && (
        <div className={styles.error} role="alert">
          {t(calendarErrorKey(downloadError))}
        </div>
      )}

      {error && (
        <div className={styles.error} role="alert">
          {isDeadlinePassed(error)
            ? t('reservationCard.errorDeadlinePassed')
            : error instanceof Error
              ? error.message
              : t('reservationCard.actionError')}
        </div>
      )}
    </div>
  );
}
