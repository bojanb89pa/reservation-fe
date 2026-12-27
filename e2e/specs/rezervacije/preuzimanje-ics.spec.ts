// epic:156 · Preuzimanje `.ics` za postojeću rezervaciju (aplikacija i partnerske rute)
//
// Pokriveno: vlasnik preuzima `.ics` (ruta i dugme u „Moje rezervacije“), tuđa rezervacija 404,
// statusi bez kalendara 409, otkazana potvrđena daje CANCEL, isti UID/SEQUENCE/vreme kao u mejlu.
// Dugme u widget-u je u `widget-booking.spec.ts` (treba mu `widget` projekat).

import { readFile } from 'node:fs/promises';
import type { APIResponse, Page } from '@playwright/test';
import type { Reservation, ReservationCalendarErrorCode } from '@fe/domain';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, type Credentials } from '../../fixtures/api';
import {
  approveReservation,
  calendarFileName,
  calendarPath,
  eventLine,
  icsDurationMinutes,
  icsLine,
  icsValue,
  makeEmployee,
  partnerCalendarPath,
  waitForCalendarInvite,
  withoutDtstamp,
} from '../../fixtures/calendar';
import {
  approveConsent,
  assertStatus,
  createBookableLocation,
  exchangeAssertion,
  fetchUserId,
  generatePartnerKey,
  partnerApi,
  partnerKeyIntegrationBody,
  partnerReservationBody,
  registerPartner,
  saveIntegration,
  signPartnerAssertion,
  uniquePartnerIssuer,
  uniqueSubject,
  type BookableLocation,
  type PartnerApi,
} from '../../fixtures/partners';

test.describe.configure({ timeout: 120_000 });

const NOT_FOUND: `${ReservationCalendarErrorCode.RESERVATION_NOT_FOUND}` = 'error.reservation.not_found';
const NOT_AVAILABLE: `${ReservationCalendarErrorCode.CALENDAR_NOT_AVAILABLE}` =
  'error.reservation.calendar_not_available';

interface Setup {
  adminApi: ApiClient;
  /** Vlasnik biznisa, ujedno zaposleni koji potvrđuje. */
  staffApi: ApiClient;
  customer: Credentials;
  customerApi: ApiClient;
  bookable: BookableLocation;
}

async function setUp(): Promise<Setup> {
  const adminApi = await ApiClient.as(adminCredentials());
  const owner = await createActivatedUser();
  const staffApi = await ApiClient.as(owner);
  const customer = await createActivatedUser();
  const customerApi = await ApiClient.as(customer);
  const bookable = await createBookableLocation(adminApi, await fetchUserId(adminApi, owner.email));
  await makeEmployee(adminApi, staffApi, bookable.business.id, owner);
  return { adminApi, staffApi, customer, customerApi, bookable };
}

async function tearDown(setup: Setup): Promise<void> {
  await setup.customerApi.dispose();
  await setup.staffApi.dispose();
  await setup.adminApi.dispose();
}

async function book({ customerApi, bookable }: Setup): Promise<string> {
  const created = await customerApi.post(`/resources/${bookable.resourceId}/reservations`, {
    data: {
      id: null,
      userId: null,
      resourceId: bookable.resourceId,
      serviceId: bookable.serviceId,
      startTime: bookable.startTime,
      endTime: bookable.endTime,
    },
  });
  await assertStatus(created, 200, 'POST reservations');
  const { id } = (await created.json()) as Reservation;
  if (!id) throw new Error('kreirana rezervacija nema id');
  return id;
}

async function cancel({ customerApi, bookable }: Setup, reservationId: string): Promise<void> {
  await assertStatus(
    await customerApi.post(`/resources/${bookable.resourceId}/reservations/${reservationId}/cancel`),
    200,
    'POST .../cancel',
  );
}

/** Isti jezik koji šalje aplikacija u testu (browser `en-US`). */
const LANGUAGE = { headers: { 'Accept-Language': 'en' } };

async function calendarText(response: APIResponse, reservationId: string): Promise<string> {
  await assertStatus(response, 200, 'GET calendar.ics');
  expect(response.headers()['content-type']).toMatch(/^text\/calendar;\s*charset=utf-8$/i);
  expect(response.headers()['content-disposition']).toBe(
    `attachment; filename="${calendarFileName(reservationId)}"`,
  );
  return response.text();
}

async function expectError(response: APIResponse, status: number, code: string): Promise<void> {
  await assertStatus(response, status, 'GET calendar.ics');
  expect(((await response.json()) as { code: string }).code).toBe(code);
}

/** Klik na „Add to calendar“; vraća ime i sadržaj preuzetog fajla. */
async function downloadFromPage(page: Page): Promise<{ name: string; content: string }> {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  const download = await downloading;
  return { name: download.suggestedFilename(), content: await readFile(await download.path(), 'utf8') };
}

test.describe('epic:156 preuzimanje .ics rezervacije', () => {
  test('„Moje rezervacije“: dugme preuzima .ics sa istim UID, SEQUENCE i vremenom kao pozivnica u mejlu', async ({
    page,
    loginAs,
  }) => {
    // Mejl o potvrdi stiže tek kad auth-service preuzme obaveštenje.
    test.setTimeout(300_000);
    const setup = await setUp();
    try {
      const id = await book(setup);
      await approveReservation(setup.staffApi, setup.bookable.resourceId, id);

      await loginAs(setup.customer);
      await page.goto('/my-reservations');
      await expect(page.getByText('Confirmed')).toBeVisible();
      const file = await downloadFromPage(page);
      await expect(page.getByRole('alert')).toHaveCount(0);

      expect(file.name).toBe(calendarFileName(id));
      expect(icsValue(file.content, 'METHOD')).toBe('REQUEST');
      expect(icsDurationMinutes(file.content)).toBe(30);
      const fromApi = await calendarText(await setup.customerApi.get(calendarPath(id), LANGUAGE), id);
      expect(withoutDtstamp(file.content)).toEqual(withoutDtstamp(fromApi));

      const invite = await waitForCalendarInvite(setup.customer.email);
      expect(icsLine(file.content, 'UID')).toBe(icsLine(invite, 'UID'));
      for (const property of ['SEQUENCE', 'DTSTART', 'DTEND']) {
        expect(eventLine(file.content, property)).toBe(eventLine(invite, property));
      }
    } finally {
      await tearDown(setup);
    }
  });

  test('dugme ne postoji za rezervaciju na čekanju ni za otkazanu', async ({ page, loginAs }) => {
    const setup = await setUp();
    try {
      const id = await book(setup);
      await loginAs(setup.customer);
      await page.goto('/my-reservations');
      await expect(page.getByText('Pending approval')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to calendar' })).toHaveCount(0);

      await approveReservation(setup.staffApi, setup.bookable.resourceId, id);
      await cancel(setup, id);
      await page.reload();
      await expect(page.getByText('Cancelled')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add to calendar' })).toHaveCount(0);
    } finally {
      await tearDown(setup);
    }
  });

  test('ruta: 409 dok nije potvrđena; potvrđena daje REQUEST; otkazana potvrđena CANCEL sa istim UID', async () => {
    const setup = await setUp();
    try {
      const id = await book(setup);
      await expectError(await setup.customerApi.get(calendarPath(id)), 409, NOT_AVAILABLE);

      await approveReservation(setup.staffApi, setup.bookable.resourceId, id);
      const confirmed = await calendarText(await setup.customerApi.get(calendarPath(id)), id);
      expect(icsValue(confirmed, 'METHOD')).toBe('REQUEST');

      await cancel(setup, id);
      const cancelled = await calendarText(await setup.customerApi.get(calendarPath(id)), id);
      expect(icsValue(cancelled, 'METHOD')).toBe('CANCEL');
      expect(icsLine(cancelled, 'UID')).toBe(icsLine(confirmed, 'UID'));
      // RFC 5546: CANCEL ne sme imati manji SEQUENCE od pozivnice koju poništava.
      expect(Number(eventLine(cancelled, 'SEQUENCE').split(':')[1])).toBeGreaterThanOrEqual(
        Number(eventLine(confirmed, 'SEQUENCE').split(':')[1]),
      );
    } finally {
      await tearDown(setup);
    }
  });

  test('ruta: otkazana pre potvrde nema kalendar (409)', async () => {
    const setup = await setUp();
    try {
      const id = await book(setup);
      await cancel(setup, id);
      await expectError(await setup.customerApi.get(calendarPath(id)), 409, NOT_AVAILABLE);
    } finally {
      await tearDown(setup);
    }
  });

  test('ruta: tuđa rezervacija je 404, bez tokena 401', async ({ user, anonymousApi }) => {
    const setup = await setUp();
    const stranger = await ApiClient.as(user);
    try {
      const id = await book(setup);
      await approveReservation(setup.staffApi, setup.bookable.resourceId, id);

      await expectError(await stranger.get(calendarPath(id)), 404, NOT_FOUND);
      await assertStatus(await anonymousApi.get(calendarPath(id)), 401, 'GET calendar.ics bez tokena');
      await assertStatus(await anonymousApi.get(partnerCalendarPath(id)), 401, 'GET partnerski .ics bez tokena');
    } finally {
      await stranger.dispose();
      await tearDown(setup);
    }
  });

  test('partnerska ruta: svoju preuzima; tuđa je 404; bez reservation:read:own ili sa Reserva tokenom 403', async () => {
    const setup = await setUp();
    const apis: PartnerApi[] = [];
    try {
      const partner = await registerPartner(setup.adminApi, [setup.bookable.location.id], 'E2E Partner ics');
      const issuer = uniquePartnerIssuer();
      const key = generatePartnerKey();
      await saveIntegration(setup.adminApi, partner.id, partnerKeyIntegrationBody(issuer, key));
      await approveConsent(setup.staffApi, partner.id);

      const apiFor = async (subject: string, extra: Record<string, string> = {}) => {
        const assertion = signPartnerAssertion({ key, iss: issuer, sub: subject });
        const exchange = await exchangeAssertion(partner.id, assertion, extra);
        expect(exchange.status, JSON.stringify(exchange.body)).toBe(200);
        const api = await partnerApi(exchange.body.access_token ?? '');
        apis.push(api);
        return api;
      };
      const subject = uniqueSubject();
      const own = await apiFor(subject);
      const other = await apiFor(uniqueSubject());
      const withoutRead = await apiFor(subject, { scope: 'reservation:create' });

      const created = await own.post('/client-applications/reservations', partnerReservationBody(setup.bookable));
      await assertStatus(created, 200, 'POST /client-applications/reservations');
      const { id } = (await created.json()) as { id: string };
      await expectError(await own.get(partnerCalendarPath(id)), 409, NOT_AVAILABLE);
      await approveReservation(setup.staffApi, setup.bookable.resourceId, id);

      const file = await calendarText(await own.get(partnerCalendarPath(id)), id);
      expect(icsValue(file, 'METHOD')).toBe('REQUEST');
      expect(icsDurationMinutes(file)).toBe(30);
      await expectError(await other.get(partnerCalendarPath(id)), 404, NOT_FOUND);
      await assertStatus(await withoutRead.get(partnerCalendarPath(id)), 403, 'bez reservation:read:own');
      await assertStatus(await setup.customerApi.get(partnerCalendarPath(id)), 403, 'Reserva token na partnerskoj ruti');
      await assertStatus(await own.get(calendarPath(id)), 403, 'partnerski token na ruti aplikacije');
    } finally {
      for (const api of apis) await api.dispose();
      await tearDown(setup);
    }
  });
});
