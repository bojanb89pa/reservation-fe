import { describe, expect, it } from 'vitest';
import type { AxiosError } from 'axios';
import {
  BusinessErrorCode,
  BusinessOwnerRequiredError,
  DomainError,
  PasswordErrorCode,
  ReservationErrorCode,
  ReservationSlotTakenError,
  UnauthorizedError,
  UnprocessableEntityError,
  UserErrorCode,
  NotFoundError,
  ReservationCalendarErrorCode,
  ReservationCalendarNotAvailableError,
} from '@fe/domain';
import { ApiError, normalizeAxiosError, readBlobErrorBody, type ApiErrorBody } from '../apiError';

function make(
  method: string,
  url: string,
  status: number,
  data: ApiErrorBody,
): AxiosError<ApiErrorBody> {
  return {
    message: 'Request failed',
    config: { method, url },
    response: { status, data },
  } as unknown as AxiosError<ApiErrorBody>;
}

describe('normalizeAxiosError RESERVATION_SLOT_TAKEN', () => {
  const body = { message: 'Termin je zauzet', code: 'RESERVATION_SLOT_TAKEN' };

  it.each([
    '/resources/r1/reservations',
    '/resources/r1/reservations/x1/approve',
    '/client-applications/reservations',
  ])('maps 409 on POST %s', (url) => {
    const result = normalizeAxiosError(make('post', url, 409, body));
    expect(result).toBeInstanceOf(ReservationSlotTakenError);
    expect(result.message).toBe('Termin je zauzet');
  });

  it('does not map other statuses', () => {
    const result = normalizeAxiosError(make('post', '/resources/r1/reservations', 400, body));
    expect(result).toBeInstanceOf(ApiError);
  });

  it('maps owner_required 403 on the setting route to BusinessOwnerRequiredError', () => {
    const result = normalizeAxiosError(
      make('patch', '/businesses/b1/overlapping-pending-reservations', 403, {
        message: 'error.business.owner_required',
        code: 'error.business.owner_required',
      }),
    );
    expect(result).toBeInstanceOf(BusinessOwnerRequiredError);
    expect((result as BusinessOwnerRequiredError).code).toBe(BusinessErrorCode.OWNER_REQUIRED);
  });
});

describe('normalizeAxiosError password policy codes', () => {
  const cases = [
    ['register', 'post', '/users/register'],
    ['admin create', 'post', '/users/admin/accounts'],
    ['admin reset password', 'post', '/users/admin/accounts/u1/reset-password'],
  ] as const;

  describe.each(cases)('%s', (_name, method, url) => {
    it.each([PasswordErrorCode.TOO_SHORT, PasswordErrorCode.TOO_LONG])(
      'maps 400 with code %s to an error carrying that code',
      (code) => {
        const result = normalizeAxiosError(make(method, url, 400, { message: 'bad', code }));
        expect(result).toBeInstanceOf(DomainError);
        expect((result as DomainError).code).toBe(code);
      },
    );
  });

  it('keeps 400 without a code as before on the register route', () => {
    const result = normalizeAxiosError(make('post', '/users/register', 400, { message: 'empty' }));
    expect(result).toBeInstanceOf(ApiError);
  });
});

describe('normalizeAxiosError language_unsupported', () => {
  it.each([
    ['patch', '/users/me'],
    ['post', '/users/register'],
    ['post', '/users/admin/accounts'],
  ])('maps 400 on %s %s to an error carrying the code', (method, url) => {
    const result = normalizeAxiosError(
      make(method, url, 400, { message: 'bad', code: UserErrorCode.LANGUAGE_UNSUPPORTED }),
    );
    expect(result).toBeInstanceOf(DomainError);
    expect((result as DomainError).code).toBe(UserErrorCode.LANGUAGE_UNSUPPORTED);
  });
});

describe('normalizeAxiosError START_IN_PAST', () => {
  const body = {
    message: 'Početak rezervacije je u prošlosti',
    code: ReservationErrorCode.START_IN_PAST,
  };

  it.each(['/resources/r1/reservations', '/client-applications/reservations'])(
    'maps 422 on POST %s to UnprocessableEntityError with the code',
    (url) => {
      const result = normalizeAxiosError(make('post', url, 422, body));
      expect(result).toBeInstanceOf(UnprocessableEntityError);
      expect((result as UnprocessableEntityError).code).toBe(ReservationErrorCode.START_IN_PAST);
      expect(result.message).toBe('Početak rezervacije je u prošlosti');
    },
  );

  it('still maps 409 RESERVATION_SLOT_TAKEN to ReservationSlotTakenError', () => {
    const result = normalizeAxiosError(
      make('post', '/resources/r1/reservations', 409, {
        message: 'Termin je zauzet',
        code: ReservationErrorCode.RESERVATION_SLOT_TAKEN,
      }),
    );
    expect(result).toBeInstanceOf(ReservationSlotTakenError);
  });
});

describe('normalizeAxiosError adding a business member', () => {
  const body = {
    message: 'Only an owner of the business can perform this action',
    code: 'error.business.owner_required',
  };

  it.each(['/businesses/b1/owners', '/businesses/b1/employees'])(
    'maps 403 on POST %s to UnauthorizedError',
    (url) => {
      expect(normalizeAxiosError(make('post', url, 403, body))).toBeInstanceOf(UnauthorizedError);
    },
  );

  it('keeps 409 (already a member) as ApiError', () => {
    const conflict = normalizeAxiosError(make('post', '/businesses/b1/owners', 409, body));
    expect(conflict).toBeInstanceOf(ApiError);
  });

  it.each(['/businesses/b1/owners/u1', '/businesses/b1/employees/u1'])(
    'maps owner_required 403 on DELETE %s to BusinessOwnerRequiredError',
    (url) => {
      const result = normalizeAxiosError(make('delete', url, 403, body));
      expect(result).toBeInstanceOf(BusinessOwnerRequiredError);
      expect(result.message).toBe(body.message);
    },
  );
});

describe('normalizeAxiosError owner_required on business mutations', () => {
  const body = { message: 'Samo vlasnik ili admin', code: 'error.business.owner_required' };

  it.each([
    ['post', '/businesses/b1/resources'],
    ['post', '/resources/r1/availability-rules'],
    ['delete', '/resources/r1/availability-rules/a1'],
    ['post', '/businesses/b1/locations'],
    ['post', '/businesses/b1/locations/l1/resources'],
    ['delete', '/businesses/b1/locations/l1/resources/r1'],
    ['post', '/businesses/b1/locations/l1/services'],
    ['delete', '/businesses/b1/locations/l1/services/s1'],
    ['put', '/businesses/b1/locations/l1/place'],
    ['post', '/businesses/b1/locations/l1/confirm'],
    ['post', '/businesses/b1/services'],
    ['put', '/businesses/b1/services/s1'],
    ['delete', '/businesses/b1/services/s1'],
    ['put', '/businesses/b1/category'],
    ['put', '/businesses/b1/image'],
    ['delete', '/businesses/b1/image'],
  ])('maps 403 on %s %s to BusinessOwnerRequiredError keeping the BE message', (method, url) => {
    const result = normalizeAxiosError(make(method, url, 403, body));
    expect(result).toBeInstanceOf(BusinessOwnerRequiredError);
    expect((result as BusinessOwnerRequiredError).code).toBe(BusinessErrorCode.OWNER_REQUIRED);
    expect(result.message).toBe(body.message);
  });

  it('keeps 403 without a code as ApiError (business-categories need ADMIN)', () => {
    for (const [method, url] of [
      ['post', '/business-categories'],
      ['put', '/business-categories/c1'],
      ['delete', '/business-categories/c1'],
      ['put', '/business-categories/c1/translations/sr'],
      ['patch', '/business-categories/c1/appearance'],
    ]) {
      const result = normalizeAxiosError(make(method, url, 403, { message: 'Forbidden' }));
      expect(result).toBeInstanceOf(ApiError);
      expect((result as ApiError).status).toBe(403);
    }
  });
});

describe('normalizeAxiosError reservation calendar with a Blob body', () => {
  async function normalizeBlob(url: string, status: number, text: string) {
    const error = make('get', url, status, new Blob([text]) as unknown as ApiErrorBody);
    await readBlobErrorBody(error);
    return normalizeAxiosError(error);
  }

  describe.each([
    '/reservations/x1/calendar.ics',
    '/client-applications/reservations/x1/calendar.ics',
  ])('GET %s', (url) => {
    it('maps 404 not_found to NotFoundError', async () => {
      const body = { message: 'x', code: ReservationCalendarErrorCode.RESERVATION_NOT_FOUND };
      const result = await normalizeBlob(url, 404, JSON.stringify(body));
      expect(result).toBeInstanceOf(NotFoundError);
      expect(result.message).toContain('x1');
    });

    it('maps 409 calendar_not_available keeping the BE message', async () => {
      const body = {
        message: 'Kalendar nije dostupan',
        code: ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE,
      };
      const result = await normalizeBlob(url, 409, JSON.stringify(body));
      expect(result).toBeInstanceOf(ReservationCalendarNotAvailableError);
      expect(result.message).toBe('Kalendar nije dostupan');
    });

    it('falls back to the status when the body is not JSON', async () => {
      expect(await normalizeBlob(url, 404, '<html>')).toBeInstanceOf(NotFoundError);
      const conflict = await normalizeBlob(url, 409, '<html>');
      expect(conflict).toBeInstanceOf(ReservationCalendarNotAvailableError);
      expect(conflict.message).toBe(ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE);
    });

    it.each([401, 403])('keeps %i as ApiError', async (status) => {
      const result = await normalizeBlob(url, status, '{"message":"no","code":null}');
      expect(result).toBeInstanceOf(ApiError);
      expect((result as ApiError).status).toBe(status);
      expect(result.message).toBe('no');
    });
  });
});

describe('normalizeAxiosError cancellation deadline', () => {
  it('maps owner_required 403 on PUT/DELETE cancellation-deadline to BusinessOwnerRequiredError', () => {
    for (const method of ['put', 'delete']) {
      const result = normalizeAxiosError(
        make(method, '/businesses/b1/cancellation-deadline', 403, {
          message: 'Samo vlasnik',
          code: 'error.business.owner_required',
        }),
      );
      expect(result).toBeInstanceOf(BusinessOwnerRequiredError);
      expect((result as BusinessOwnerRequiredError).code).toBe(BusinessErrorCode.OWNER_REQUIRED);
      expect(result.message).toBe('Samo vlasnik');
    }
  });

  it('maps invalid min notice 422 to UnprocessableEntityError with the BE code', () => {
    const result = normalizeAxiosError(
      make('put', '/businesses/b1/cancellation-deadline', 422, {
        message: 'Rok van opsega',
        code: 'error.business.cancellation_min_notice_invalid',
      }),
    );
    expect(result).toBeInstanceOf(UnprocessableEntityError);
    expect(result.message).toBe('Rok van opsega');
    expect((result as UnprocessableEntityError).code).toBe(
      'error.business.cancellation_min_notice_invalid',
    );
  });

  it('maps deadline passed 422 on reservation cancel with the BE code', () => {
    const result = normalizeAxiosError(
      make('post', '/resources/r1/reservations/x1/cancel', 422, {
        message: 'Rok je istekao',
        code: 'error.reservation.cancellation_deadline_passed',
      }),
    );
    expect(result).toBeInstanceOf(UnprocessableEntityError);
    expect(result.message).toBe('Rok je istekao');
    expect((result as UnprocessableEntityError).code).toBe(
      'error.reservation.cancellation_deadline_passed',
    );
  });

  it('keeps other cancel 422 as UnprocessableEntityError', () => {
    const result = normalizeAxiosError(
      make('post', '/resources/r1/reservations/x1/cancel', 422, { message: 'x' }),
    );
    expect(result).toBeInstanceOf(UnprocessableEntityError);
  });
});
