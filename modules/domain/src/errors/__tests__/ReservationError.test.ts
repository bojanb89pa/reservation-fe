import { describe, expect, it } from 'vitest';
import { ReservationErrorCode, ReservationSlotTakenError } from '../../index';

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
