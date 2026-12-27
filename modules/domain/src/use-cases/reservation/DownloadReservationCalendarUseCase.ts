export interface DownloadReservationCalendarUseCase {
  /** Resolves with the `.ics` file of the signed-in user's own reservation. */
  execute(reservationId: string): Promise<Blob>;
}
