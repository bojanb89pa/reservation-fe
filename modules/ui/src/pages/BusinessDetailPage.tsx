import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../hooks/useBusinesses';
import { useResources } from '../hooks/useResources';
import { useBusinessServices } from '../hooks/useBusinessServices';
import { useBusinessLocations, businessTimezone } from '../hooks/useBusinessLocations';
import { useCreateReservation } from '../hooks/useReservations';
import { useAuth } from '../hooks/useAuth';
import { useInvalidateResourceSlots } from '../hooks/useResourceSlots';
import { BookingWidget } from '../components/booking/BookingWidget';
import type { BookingSelection } from '../components/booking/BookingWidget';
import type { Resource } from '@fe/domain';
import {
  DEFAULT_CATEGORY_COLOR,
  ReservationErrorCode,
  ReservationSlotTakenError,
  UnprocessableEntityError,
} from '@fe/domain';
import { ErrorState } from '../components/ErrorState';
import { BusinessImage } from '../components/business/BusinessImage';
import { BusinessLocationsList } from '../components/business/BusinessLocationsList';
import styles from './BusinessDetailPage.module.css';

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { status?: number }).status === 404
  );
}

export function BusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, initiateLogin } = useAuth();
  const { t } = useTranslation();

  const {
    data: business,
    isLoading: bLoading,
    isError: bError,
    error: bErrorValue,
    refetch: refetchBusiness,
    isRefetching: refetchingBusiness,
  } = useBusiness(id!);
  const { data: resourcesPage, isLoading: rLoading } = useResources(id!);
  const { data: servicesPage } = useBusinessServices(id!);
  const { data: locations } = useBusinessLocations(id!);

  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [slotTakenMessage, setSlotTakenMessage] = useState<string | null>(null);
  const [reservationError, setReservationError] = useState(false);
  const [startInPast, setStartInPast] = useState(false);
  const invalidateSlots = useInvalidateResourceSlots();
  const timezone = businessTimezone(locations);

  const { mutateAsync: createReservation, isPending } = useCreateReservation(
    selectedResource?.id ?? '',
  );

  const handleConfirm = async (selection: BookingSelection) => {
    if (!isAuthenticated) {
      initiateLogin();
      return;
    }
    setSlotTakenMessage(null);
    setReservationError(false);
    setStartInPast(false);
    let reservation;
    try {
      reservation = await createReservation({
        resourceId: selection.resource.id!,
        serviceId: selection.service.id,
        startTime: selection.startTime,
        endTime: selection.endTime,
      });
    } catch (err: unknown) {
      if (err instanceof ReservationSlotTakenError) {
        setSlotTakenMessage(err.message);
        await invalidateSlots(selection.resource.id!);
        return;
      }
      if (
        err instanceof UnprocessableEntityError &&
        err.code === ReservationErrorCode.START_IN_PAST
      ) {
        setStartInPast(true);
        await invalidateSlots(selection.resource.id!);
        return;
      }
      setReservationError(true);
      return;
    }
    navigate(`/reservation/${reservation.id}/held`, {
      state: { reservation, business, resource: selection.resource, service: selection.service },
    });
  };

  if (bLoading || rLoading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
      </div>
    );
  }

  // The backend answers a missing business with 404, so an unknown id is its own state.
  if (bError || !business) {
    const isMissing = !bError || isNotFoundError(bErrorValue);
    return (
      <div className={styles.page}>
        {isMissing ? (
          <div className="error-box">{t('businessDetail.notFound')}</div>
        ) : (
          <ErrorState
            message={t('businessDetail.loadError')}
            onRetry={refetchBusiness}
            isRetrying={refetchingBusiness}
          />
        )}
      </div>
    );
  }

  const resources = resourcesPage?.content ?? [];
  const services = servicesPage ?? [];

  return (
    <>
      <div className={styles.detailHead}>
        <div className="eyebrow-rule">{t('businessDetail.eyebrow')}</div>
        <div className={styles.hero}>
          <BusinessImage
            name={business.name}
            imageUrl={business.imageUrl}
            seed={business.id}
            variant="hero"
          >
            {business.category && (
              <span
                className={styles.heroCategory}
                style={{ backgroundColor: business.category.color ?? DEFAULT_CATEGORY_COLOR }}
              >
                {business.category.symbol && <span>{business.category.symbol}</span>}
                {business.category.name}
              </span>
            )}
            <h1 className={styles.detailTitle}>{business.name}</h1>
          </BusinessImage>
        </div>
        <div className={styles.detailMeta}>
          <div className={styles.tags}>
            {resources.map((r) => (
              <span key={r.id} className="tag">
                {t(`resourceType.${r.type}`)}
              </span>
            ))}
          </div>
          <BusinessLocationsList locations={locations} />
        </div>
      </div>

      <div className={styles.bookingWrap}>
        {slotTakenMessage && (
          <div className="error-box" role="alert">
            {slotTakenMessage} {t('slotTaken.hint')}
          </div>
        )}
        {startInPast && (
          <div className="error-box" role="alert">
            {t('businessDetail.startInPastError')}
          </div>
        )}
        {reservationError && (
          <div className="error-box" role="alert">
            {t('businessDetail.reservationError')}
          </div>
        )}
        <BookingWidget
          services={services}
          resources={resources}
          selectedResource={selectedResource}
          onResourceChange={setSelectedResource}
          onConfirm={handleConfirm}
          isLoading={isPending}
          timezone={timezone}
        />
      </div>
    </>
  );
}
