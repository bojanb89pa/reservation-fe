import { describe, it, expect, vi } from 'vitest';
import { ReservationCalendarNotAvailableError } from '@fe/domain';
import type { ReservationRepository } from '@fe/domain';
import { DownloadReservationCalendarUseCaseImpl } from '../reservation/DownloadReservationCalendarUseCaseImpl';

const repoWith = (download: ReservationRepository['downloadReservationCalendar']): ReservationRepository =>
  ({ downloadReservationCalendar: download }) as unknown as ReservationRepository;

describe('DownloadReservationCalendarUseCaseImpl', () => {
  it('delegates the reservation id to the repository and returns the blob', async () => {
    const blob = new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' });
    const download = vi.fn().mockResolvedValue(blob);

    const result = await new DownloadReservationCalendarUseCaseImpl(repoWith(download)).execute('res-1');

    expect(download).toHaveBeenCalledWith('res-1');
    expect(result).toBe(blob);
  });

  it('propagates ReservationCalendarNotAvailableError', async () => {
    const error = new ReservationCalendarNotAvailableError('Nema kalendara');
    const download = vi.fn().mockRejectedValue(error);

    await expect(new DownloadReservationCalendarUseCaseImpl(repoWith(download)).execute('res-1')).rejects.toBe(error);
  });
});
