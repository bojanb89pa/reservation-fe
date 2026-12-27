import { ReservationCalendarNotAvailableError } from '@fe/domain';

/** Saves the `.ics` blob as `reservation-<id>.ics`, unchanged. */
export function saveReservationCalendar(calendar: Blob, reservationId: string): void {
  const url = URL.createObjectURL(calendar);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reservation-${reservationId}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** i18n key of the message shown when the calendar download fails. */
export function calendarErrorKey(error: unknown): string {
  return error instanceof ReservationCalendarNotAvailableError
    ? 'calendar.errorNotAvailable'
    : 'calendar.errorGeneric';
}
