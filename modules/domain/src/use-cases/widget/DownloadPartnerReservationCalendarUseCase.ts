import type { WidgetLocale } from '../../entities/ClientApplicationWidget';

export interface DownloadPartnerReservationCalendarUseCase {
  /** Resolves with the `.ics` file of the partner user's own reservation, described in `locale`. */
  execute(partnerAccessToken: string, reservationId: string, locale: WidgetLocale): Promise<Blob>;
}
