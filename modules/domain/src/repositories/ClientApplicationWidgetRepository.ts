import type { ClientApplicationWidgetConfig, WidgetLocale } from '../entities/ClientApplicationWidget';
import type {
  ClientApplicationReservation,
  CreateClientApplicationReservationCommand,
} from '../entities/ClientApplicationReservation';

export interface ClientApplicationWidgetRepository {
  /** Public, no auth. Rejects with `NotFoundError` for an unknown partner. */
  getWidgetConfig(clientApplicationId: string): Promise<ClientApplicationWidgetConfig>;
  /**
   * Books with the partner access token from token exchange, never the Reserva user session.
   * Rejects with `ReservationSlotTakenError` (409), `UnprocessableEntityError` (422; code
   * `CLIENT_APPLICATION_LOCATION_CONSENT_NOT_APPROVED` when consent is missing), `NotFoundError` (404).
   */
  createReservation(
    partnerAccessToken: string,
    command: CreateClientApplicationReservationCommand,
  ): Promise<ClientApplicationReservation>;
  /**
   * `POST /client-applications/reservations/{id}/cancel`, no body; needs scope `reservation:cancel:own`.
   * Rejects with `NotFoundError` (404; also for another partner's/user's reservation),
   * `UnprocessableEntityError` (422; code `RESERVATION_CANCELLATION_NOT_ALLOWED`); 403 without the scope.
   */
  cancelReservation(
    partnerAccessToken: string,
    reservationId: string,
  ): Promise<ClientApplicationReservation>;
  /**
   * The `.ics` file of the partner user's own reservation; needs scope `reservation:read:own`.
   * `locale` is the widget language, used for the text inside the file and for error messages.
   * Rejects with `NotFoundError` (404; also for someone else's reservation) and
   * `ReservationCalendarNotAvailableError` (409); 403 without the scope.
   */
  downloadPartnerReservationCalendar(
    partnerAccessToken: string,
    reservationId: string,
    locale: WidgetLocale,
  ): Promise<Blob>;
}
