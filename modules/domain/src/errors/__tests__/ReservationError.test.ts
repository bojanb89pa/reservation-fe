import { describe, expect, it } from 'vitest';
import {
  DomainError,
  ReservationCalendarErrorCode,
  ReservationCalendarNotAvailableError,
  ReservationErrorCode,
  ReservationSlotTakenError,
} from '../../index';

describe('ReservationErrorCode', () => {
  it('mirrors the BE code for a reservation start in the past', () => {
    expect(ReservationErrorCode.START_IN_PAST).toBe('error.reservation.start_in_past');
  });

  it('keeps the slot-taken code on ReservationSlotTakenError', () => {
    const error = new ReservationSlotTakenError('Taken');
    expect(error.code).toBe(ReservationErrorCode.RESERVATION_SLOT_TAKEN);
    expect(error.message).toBe('Taken');
  });
});

describe('ReservationCalendarErrorCode', () => {
  it('mirrors the BE codes of the calendar routes', () => {
    expect(ReservationCalendarErrorCode.RESERVATION_NOT_FOUND).toBe('error.reservation.not_found');
    expect(ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE).toBe(
      'error.reservation.calendar_not_available',
    );
  });

  it('keeps the code and the BE message on ReservationCalendarNotAvailableError', () => {
    const error = new ReservationCalendarNotAvailableError('Nema kalendara');
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE);
    expect(error.message).toBe('Nema kalendara');
  });
});
