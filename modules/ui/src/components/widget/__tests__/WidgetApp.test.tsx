import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ReservationCalendarNotAvailableError,
  ReservationErrorCode,
  UnprocessableEntityError,
  WIDGET_PROTOCOL_VERSION,
  WidgetMessageType,
} from '@fe/domain';
import type { WidgetConfig } from '@fe/domain';
import '../../../i18n';
import { businessToday } from '../../booking/businessToday';

const PARTNER = 'https://partner.test';

const mocks = vi.hoisted(() => ({
  getWidgetConfig: vi.fn(),
  exchange: vi.fn(),
  createReservation: vi.fn(),
  downloadCalendar: vi.fn(),
  slots: [] as unknown[],
}));

// "Now" is frozen at midday so the 23:00 slot is always in the future, whatever the runner's clock.
// Only `Date` is faked: real timers keep `findBy*`, `waitFor` and `userEvent` working.
const FROZEN_NOW = new Date(2026, 5, 15, 10, 0, 0);

// Derived per test (after the clock is frozen): the calendar's "today" is the business date
// (Europe/Belgrade), and the slot is created for that same date.
let TODAY: Date;
let TODAY_ISO: string;

vi.mock('../../../app/container', () => ({
  env: { appSiteUrl: 'http://reserva.test/' },
  getWidgetConfigUseCase: { execute: mocks.getWidgetConfig },
  exchangeIdentityTokenUseCase: { execute: mocks.exchange },
  createClientApplicationReservationUseCase: { execute: mocks.createReservation },
  downloadPartnerReservationCalendarUseCase: { execute: mocks.downloadCalendar },
  // Plain functions (not vi.fn) so `vi.restoreAllMocks()` cannot reset them.
  getAllResourcesUseCase: {
    execute: () =>
      Promise.resolve({
        content: [{ id: 'res-1', businessId: 'b-1', type: 'ROOM', name: 'Room 1' }],
      }),
  },
  listBusinessServicesUseCase: {
    execute: () =>
      Promise.resolve([
        {
          id: 'svc-1',
          name: 'Massage',
          minDuration: 60,
          maxDuration: 60,
          durationUnit: 'MINUTES',
          durationStep: 15,
          fixedDuration: true,
        },
      ]),
  },
  getResourceSlotsUseCase: { execute: () => Promise.resolve(mocks.slots) },
  getAvailabilityBlocksUseCase: { execute: () => Promise.resolve([]) },
}));

import { WidgetApp } from '../WidgetApp';

function config(overrides: Partial<WidgetConfig> = {}): WidgetConfig {
  return {
    clientApplicationId: 'client-1',
    allowedOrigins: [PARTNER],
    enabled: true,
    locations: [
      { locationId: 'loc-1', locationName: 'Studio', businessId: 'b-1', businessName: 'Biz' },
    ],
    ...overrides,
  };
}

function identity(idToken: string | null) {
  window.dispatchEvent(
    new MessageEvent('message', {
      origin: PARTNER,
      source: window.parent,
      data: { v: WIDGET_PROTOCOL_VERSION, type: WidgetMessageType.IDENTITY, idToken },
    }),
  );
}

let clientSeq = 0;

describe('WidgetApp', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FROZEN_NOW);
    TODAY = businessToday(null);
    TODAY_ISO = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}-${String(TODAY.getDate()).padStart(2, '0')}`;
    mocks.slots = [
      { startTime: `${TODAY_ISO}T23:00:00`, endTime: `${TODAY_ISO}T23:59:00`, status: 'AVAILABLE' },
    ];
    window.history.replaceState(
      null,
      '',
      // A distinct clientId per test: the app's QueryClient is a module singleton and would
      // otherwise serve the previous test's cached widget-config.
      `/widget/?clientId=client-${++clientSeq}&locationId=loc-1&locale=en&origin=${encodeURIComponent(PARTNER)}`,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    mocks.getWidgetConfig.mockReset();
    mocks.exchange.mockReset();
    mocks.createReservation.mockReset();
    mocks.downloadCalendar.mockReset();
  });

  it('tells the loader the partner is disabled and shows no booking UI', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config({ enabled: false }));
    const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(<WidgetApp />);

    expect(await screen.findByTestId('widget-alert')).toHaveTextContent(
      'Booking through this website is currently switched off.',
    );
    expect(postMessage).toHaveBeenCalledWith(
      {
        v: WIDGET_PROTOCOL_VERSION,
        type: WidgetMessageType.UNAVAILABLE,
        reason: 'PARTNER_DISABLED',
      },
      PARTNER,
    );
  });

  it('reports a location outside the partner scope', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config({ locations: [] }));
    const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(<WidgetApp />);

    await screen.findByTestId('widget-alert');
    expect(postMessage).toHaveBeenCalledWith(
      {
        v: WIDGET_PROTOCOL_VERSION,
        type: WidgetMessageType.UNAVAILABLE,
        reason: 'LOCATION_OUT_OF_SCOPE',
      },
      PARTNER,
    );
  });

  it('refuses to talk to an embedding origin outside allowedOrigins', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config({ allowedOrigins: ['https://other.test'] }));
    const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(<WidgetApp />);

    expect(await screen.findByTestId('widget-alert')).toHaveTextContent(
      'This website is not allowed to show the booking widget.',
    );
    expect(postMessage).not.toHaveBeenCalled();
  });

  /** Answers the widget's `need-identity` the way the loader would, with the current `token`. */
  function connectLoader() {
    const loader = { token: null as string | null };
    const postMessage = vi
      .spyOn(window.parent, 'postMessage')
      .mockImplementation((message: unknown) => {
        if ((message as { type?: string }).type === WidgetMessageType.NEED_IDENTITY) {
          setTimeout(() => act(() => identity(loader.token)), 0);
        }
      });
    return { loader, postMessage };
  }

  async function pickSlot() {
    await userEvent.click(await screen.findByRole('tab', { name: /Room 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: String(TODAY.getDate()) }));
    await userEvent.click(await screen.findByRole('button', { name: '23:00' }));
  }

  it('shows the watermark link in every state', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config({ enabled: false }));
    vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(<WidgetApp />);

    expect(screen.getByTestId('widget-watermark')).toHaveAttribute('href', 'http://reserva.test/');
    await screen.findByTestId('widget-alert');
    expect(screen.getByTestId('widget-watermark')).toHaveAttribute('target', '_blank');
  });

  it('lets a guest pick a slot and shows the confirm button', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config());
    connectLoader();
    render(<WidgetApp />);

    await pickSlot();

    expect(await screen.findByRole('button', { name: 'Confirm reservation' })).toBeEnabled();
    expect(screen.queryByTestId('booking-confirm-notice')).toBeNull();
  });

  it('remembers the guest choice, asks for sign-in and completes after identity', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config());
    mocks.exchange.mockResolvedValue({ accessToken: 'partner-token', expiresIn: 600 });
    mocks.createReservation.mockResolvedValue({
      id: 'r-1',
      status: 'PENDING_APPROVAL',
      startTime: `${TODAY_ISO}T23:00:00`,
      endTime: `${TODAY_ISO}T23:59:00`,
    });
    const { loader, postMessage } = connectLoader();
    render(<WidgetApp />);

    await pickSlot();
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm reservation' }));

    expect(await screen.findByTestId('widget-sign-in-pending')).toHaveTextContent(
      'Sign in to confirm your reservation',
    );
    expect(postMessage).toHaveBeenCalledWith(
      { v: WIDGET_PROTOCOL_VERSION, type: WidgetMessageType.SIGN_IN_REQUIRED },
      PARTNER,
    );
    expect(mocks.createReservation).not.toHaveBeenCalled();

    loader.token = 'id-token';
    act(() => identity('id-token'));

    expect(await screen.findByTestId('widget-reservation-created')).toBeInTheDocument();
    expect(mocks.createReservation).toHaveBeenCalledWith(
      'partner-token',
      expect.objectContaining({
        resourceId: 'res-1',
        serviceId: 'svc-1',
        startTime: `${TODAY_ISO}T23:00:00`,
      }),
    );
  });

  it('returns to the booking form when the guest cancels', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config());
    connectLoader();
    render(<WidgetApp />);

    await pickSlot();
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm reservation' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.queryByTestId('widget-sign-in-pending')).toBeNull();
    expect(await screen.findByRole('tab', { name: /Room 1/ })).toBeInTheDocument();
  });

  it('shows the translated start-in-past message on 422 START_IN_PAST', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config());
    mocks.exchange.mockResolvedValue({ accessToken: 'partner-token', expiresIn: 600 });
    mocks.createReservation.mockRejectedValue(
      new UnprocessableEntityError('past', ReservationErrorCode.START_IN_PAST),
    );
    const { loader } = connectLoader();
    loader.token = 'id-token';
    render(<WidgetApp />);

    await pickSlot();
    act(() => identity('id-token'));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm reservation' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The reservation start time has already passed. Please pick another time.',
    );
  });

  it('shows the confirm button for a signed-in user', async () => {
    mocks.getWidgetConfig.mockResolvedValue(config());
    const { loader } = connectLoader();
    loader.token = 'id-token';
    render(<WidgetApp />);

    await userEvent.click(await screen.findByRole('tab', { name: /Room 1/ }));
    act(() => identity('id-token'));

    expect(await screen.findByRole('button', { name: 'Confirm reservation' })).toBeInTheDocument();
    expect(screen.queryByTestId('booking-confirm-notice')).toBeNull();
  });

  async function book(status: 'CONFIRMED' | 'PENDING_APPROVAL', expiresIn = 600) {
    mocks.getWidgetConfig.mockResolvedValue(config());
    mocks.exchange.mockResolvedValue({ accessToken: 'partner-token', expiresIn });
    mocks.createReservation.mockResolvedValue({
      id: 'r-1',
      status,
      startTime: `${TODAY_ISO}T23:00:00`,
      endTime: `${TODAY_ISO}T23:59:00`,
    });
    const { loader } = connectLoader();
    loader.token = 'id-token';
    render(<WidgetApp />);

    await pickSlot();
    act(() => identity('id-token'));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm reservation' }));
    await screen.findByTestId('widget-reservation-created');
    return loader;
  }

  /** jsdom has no object URLs and cannot navigate on an anchor click. */
  function spyOnDownload() {
    const saved: string[] = [];
    URL.createObjectURL = vi.fn(() => 'blob:calendar');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    return saved;
  }

  it('downloads the calendar of a confirmed reservation with the partner token', async () => {
    mocks.downloadCalendar.mockResolvedValue(new Blob(['ics']));
    await book('CONFIRMED');
    const saved = spyOnDownload();

    await userEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

    await waitFor(() => expect(saved).toEqual(['reservation-r-1.ics']));
    expect(mocks.downloadCalendar).toHaveBeenCalledWith('partner-token', 'r-1', 'en');
    expect(mocks.exchange).toHaveBeenCalledTimes(1);
  });

  it('offers no calendar while the reservation waits for approval', async () => {
    await book('PENDING_APPROVAL');

    expect(screen.queryByRole('button', { name: 'Add to calendar' })).toBeNull();
  });

  it('exchanges an expired partner token again before downloading', async () => {
    mocks.downloadCalendar.mockResolvedValue(new Blob(['ics']));
    // Shorter than the expiry margin: the cached token is already considered expired.
    await book('CONFIRMED', 10);
    spyOnDownload();
    mocks.exchange.mockResolvedValue({ accessToken: 'fresh-token', expiresIn: 600 });

    await userEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

    await waitFor(() =>
      expect(mocks.downloadCalendar).toHaveBeenCalledWith('fresh-token', 'r-1', 'en'),
    );
    expect(mocks.exchange).toHaveBeenCalledTimes(2);
  });

  it('keeps the confirmation visible when the calendar is not available', async () => {
    mocks.downloadCalendar.mockRejectedValue(new ReservationCalendarNotAvailableError('409'));
    await book('CONFIRMED');

    await userEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The calendar is not available for the current reservation status.',
    );
    expect(screen.getByTestId('widget-reservation-created')).toBeInTheDocument();
  });

  it('asks a signed-out user to sign in before downloading', async () => {
    const loader = await book('CONFIRMED', 10);
    loader.token = null;

    await userEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sign in on the partner website to download the calendar.',
    );
    expect(screen.getByTestId('widget-reservation-created')).toBeInTheDocument();
    expect(mocks.downloadCalendar).not.toHaveBeenCalled();
  });
});
