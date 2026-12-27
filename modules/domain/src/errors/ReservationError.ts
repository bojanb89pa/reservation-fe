import { DomainError } from './DomainError';

export enum ReservationErrorCode {
  /** BE `ErrorResponse.code` for a 409 on an occupied time slot. */
  RESERVATION_SLOT_TAKEN = 'RESERVATION_SLOT_TAKEN',
  /**
   * BE `ErrorResponse.code` for a 422 on reservation create (client booking and
   * partner/widget) when the start has already passed in the location's time zone.
   */
  START_IN_PAST = 'error.reservation.start_in_past',
}

/**
 * The requested slot is occupied: the business disallows overlapping PENDING
 * reservations, or a CONFIRMED reservation already covers it. `message` is the
 * localized text from the backend.
 */
export class ReservationSlotTakenError extends DomainError {
  constructor(message: string = ReservationErrorCode.RESERVATION_SLOT_TAKEN) {
    super(message, ReservationErrorCode.RESERVATION_SLOT_TAKEN);
    this.name = 'ReservationSlotTakenError';
  }
}

export enum ReservationCalendarErrorCode {
  /** BE `ErrorResponse.code` for a 404: no such reservation, or it is not the caller's. */
  RESERVATION_NOT_FOUND = 'error.reservation.not_found',
  /** BE `ErrorResponse.code` for a 409 when the current status has no calendar file. */
  CALENDAR_NOT_AVAILABLE = 'error.reservation.calendar_not_available',
}

/**
 * The reservation has no `.ics` file in its current status: only a CONFIRMED reservation,
 * or one CANCELLED after being confirmed, has it. `message` is the localized text from the backend.
 */
export class ReservationCalendarNotAvailableError extends DomainError {
  constructor(message: string = ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE) {
    super(message, ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE);
    this.name = 'ReservationCalendarNotAvailableError';
  }
}

export enum BusinessErrorCode {
  /**
   * BE message key for a 403 when the caller is neither an OWNER of the business nor
   * an ADMIN (EMPLOYEE included). Was 409 before BE#433; since BE#459 it is returned by
   * every resource-service mutation of a business or its parts (resources,
   * availability rules, locations, location resources/services, place, confirm,
   * services, category, image, removing employees/owners).
   */
  OWNER_REQUIRED = 'error.business.owner_required',
  /** BE message key for a 422 when the deadline is outside 1..43200 minutes. */
  CANCELLATION_MIN_NOTICE_INVALID = 'error.business.cancellation_min_notice_invalid',
}

/**
 * A caller who is neither OWNER of the business nor ADMIN called an owner-only
 * business route or mutation (HTTP 403, `code: error.business.owner_required`).
 */
export class BusinessOwnerRequiredError extends DomainError {
  constructor(message: string = BusinessErrorCode.OWNER_REQUIRED) {
    super(message, BusinessErrorCode.OWNER_REQUIRED);
    this.name = 'BusinessOwnerRequiredError';
  }
}

export enum ReservationCancellationErrorCode {
  /** BE message key for a 422 when a reservation is cancelled after the business deadline. */
  CANCELLATION_DEADLINE_PASSED = 'error.reservation.cancellation_deadline_passed',
}
