import type {
  ClientApplicationWidgetRepository,
  DownloadPartnerReservationCalendarUseCase,
  WidgetLocale,
} from '@fe/domain';

export class DownloadPartnerReservationCalendarUseCaseImpl implements DownloadPartnerReservationCalendarUseCase {
  constructor(private readonly widgetRepository: ClientApplicationWidgetRepository) {}

  execute(partnerAccessToken: string, reservationId: string, locale: WidgetLocale): Promise<Blob> {
    return this.widgetRepository.downloadPartnerReservationCalendar(partnerAccessToken, reservationId, locale);
  }
}
