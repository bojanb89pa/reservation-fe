import type { Reservation, CreateReservationCommand } from '../entities/Reservation';

export interface ReservationRepository {
  getAll(): Promise<Reservation[]>;
  getById(id: string): Promise<Reservation>;
  create(resourceId: string, command: CreateReservationCommand): Promise<Reservation>;
  approve(resourceId: string, id: string): Promise<Reservation>;
  reject(resourceId: string, id: string): Promise<Reservation>;
  cancel(resourceId: string, id: string): Promise<Reservation>;
  /**
   * The `.ics` file of the user's own reservation. `Blob` as the return type was approved in the
   * discussion on ticket #627. Rejects with `NotFoundError` (404; also for someone else's
   * reservation) and `ReservationCalendarNotAvailableError` (409).
   */
  downloadReservationCalendar(reservationId: string): Promise<Blob>;
}
