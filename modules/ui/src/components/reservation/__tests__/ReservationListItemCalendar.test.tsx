import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReservationCalendarNotAvailableError } from '@fe/domain';
import type { Reservation } from '@fe/domain';
import { ReservationListItem } from '../ReservationListItem';
import '../../../i18n';

const downloadExecute = vi.fn();

vi.mock('../../../app/container', () => ({
  AUTH_SESSION_EXPIRED_EVENT: 'auth:session-expired',
  tokenStorage: { getAccessToken: () => null },
  cancelReservationUseCase: { execute: vi.fn() },
  approveReservationUseCase: { execute: vi.fn() },
  rejectReservationUseCase: { execute: vi.fn() },
  downloadReservationCalendarUseCase: { execute: (...a: unknown[]) => downloadExecute(...a) },
}));

vi.mock('../../../hooks/useCurrentRoles', () => ({ useCurrentUserId: () => 'user-1' }));
vi.mock('../../../hooks/useBusinessMembers', () => ({ useIsBusinessMember: () => false }));
vi.mock('../ReservationOriginBadge', () => ({ ReservationOriginBadge: () => null }));
vi.mock('../../UserBadge', () => ({ UserBadge: () => null }));

function renderItem(overrides: Partial<Reservation> = {}) {
  const reservation = {
    id: 'res-1',
    userId: 'user-1',
    resourceId: 'resource-1',
    serviceId: 'service-1',
    status: 'CONFIRMED',
    startTime: '2030-01-01T10:00:00Z',
    endTime: '2030-01-01T11:00:00Z',
    ...overrides,
  } as unknown as Reservation;
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ReservationListItem reservation={reservation} />
    </QueryClientProvider>,
  );
}

const addButton = () => screen.queryByRole('button', { name: 'Add to calendar' });

describe('ReservationListItem calendar', () => {
  const saved: string[] = [];

  beforeEach(() => {
    downloadExecute.mockReset();
    saved.length = 0;
    // jsdom has no object URLs and cannot navigate on an anchor click.
    URL.createObjectURL = vi.fn(() => 'blob:calendar');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('offers the calendar for an own confirmed reservation', () => {
    renderItem();
    expect(addButton()).toBeEnabled();
  });

  it.each(['PENDING_APPROVAL', 'REJECTED', 'CANCELLED'] as const)(
    'offers no calendar for a %s reservation',
    (status) => {
      renderItem({ status });
      expect(addButton()).toBeNull();
    },
  );

  it("offers no calendar for someone else's reservation", () => {
    renderItem({ userId: 'user-2' });
    expect(addButton()).toBeNull();
  });

  it('saves the downloaded file under the reservation id', async () => {
    const calendar = new Blob(['ics']);
    downloadExecute.mockResolvedValue(calendar);
    renderItem();

    fireEvent.click(addButton()!);

    await waitFor(() => expect(saved).toEqual(['reservation-res-1.ics']));
    expect(downloadExecute).toHaveBeenCalledWith('res-1');
    expect(URL.createObjectURL).toHaveBeenCalledWith(calendar);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:calendar');
  });

  it('disables the button while downloading', async () => {
    downloadExecute.mockReturnValue(new Promise(() => undefined));
    renderItem();

    fireEvent.click(addButton()!);

    expect(await screen.findByRole('button', { name: 'Downloading…' })).toBeDisabled();
  });

  it.each([
    [
      new ReservationCalendarNotAvailableError('409'),
      'The calendar is not available for the current reservation status.',
    ],
    [new Error('boom'), 'Could not download the calendar. Please try again.'],
  ])('shows a message when the download fails with %s', async (error, message) => {
    downloadExecute.mockRejectedValue(error);
    renderItem();

    fireEvent.click(addButton()!);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });
});
