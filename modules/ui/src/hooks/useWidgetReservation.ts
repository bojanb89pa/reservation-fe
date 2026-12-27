import { useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import type {
  CreateClientApplicationReservationCommand,
  IdentityTokenType,
  WidgetLocale,
} from '@fe/domain';
import {
  createClientApplicationReservationUseCase,
  downloadPartnerReservationCalendarUseCase,
  exchangeIdentityTokenUseCase,
} from '../app/container';
import { saveReservationCalendar } from './reservationCalendarFile';

/** The partner's user is a guest (or the loader did not answer): nothing to exchange. */
export class WidgetSignInRequiredError extends Error {
  constructor() {
    super('Sign-in on the partner website is required');
    this.name = 'WidgetSignInRequiredError';
  }
}

// The partner token lives ~10 minutes and cannot be refreshed; refresh a bit early.
const EXPIRY_MARGIN_MS = 30_000;

interface Options {
  clientApplicationId: string;
  /** Asks the loader for a fresh ID token (`null` = guest). */
  requestIdentity: () => Promise<string | null>;
  /** Latest identity pushed by the loader; `null` drops the cached partner token. */
  identityToken: string | null | undefined;
  /** Type of the latest identity token; `undefined` means `id_token`. */
  getIdentityTokenType?: () => IdentityTokenType | undefined;
}

/**
 * Returns a getter for the partner access token. The token is kept in memory only; when it is
 * missing or about to expire the loader is asked for a new ID token, which is exchanged again.
 */
export function useWidgetPartnerToken({
  clientApplicationId,
  requestIdentity,
  identityToken,
  getIdentityTokenType,
}: Options) {
  const partnerTokenRef = useRef<{ token: string; expiresAt: number } | null>(null);

  useEffect(() => {
    if (identityToken === null) partnerTokenRef.current = null;
  }, [identityToken]);

  return async function getPartnerToken(): Promise<string> {
    const cached = partnerTokenRef.current;
    if (cached && cached.expiresAt > Date.now()) return cached.token;

    const idToken = await requestIdentity();
    if (idToken === null) throw new WidgetSignInRequiredError();
    const result = await exchangeIdentityTokenUseCase.execute({
      clientApplicationId,
      idToken,
      subjectTokenType: getIdentityTokenType?.(),
    });
    partnerTokenRef.current = {
      token: result.accessToken,
      expiresAt: Date.now() + result.expiresIn * 1000 - EXPIRY_MARGIN_MS,
    };
    return result.accessToken;
  };
}

type GetPartnerToken = ReturnType<typeof useWidgetPartnerToken>;

/** Books with the partner access token. */
export function useWidgetReservation(getPartnerToken: GetPartnerToken) {
  return useMutation({
    mutationFn: async (command: CreateClientApplicationReservationCommand) =>
      createClientApplicationReservationUseCase.execute(await getPartnerToken(), command),
  });
}

/** Saves the calendar file of a reservation booked through the widget. */
export function useWidgetCalendarDownload(getPartnerToken: GetPartnerToken, locale: WidgetLocale) {
  return useMutation({
    mutationFn: async (reservationId: string) => {
      const calendar = await downloadPartnerReservationCalendarUseCase.execute(
        await getPartnerToken(),
        reservationId,
        locale,
      );
      saveReservationCalendar(calendar, reservationId);
    },
  });
}
