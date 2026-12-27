import type { DownloadReservationCalendarUseCase, ReservationRepository } from '@fe/domain';

export class DownloadReservationCalendarUseCaseImpl implements DownloadReservationCalendarUseCase {
  constructor(private readonly reservationRepository: ReservationRepository) {}

  execute(reservationId: string): Promise<Blob> {
    return this.reservationRepository.downloadReservationCalendar(reservationId);
  }
}
