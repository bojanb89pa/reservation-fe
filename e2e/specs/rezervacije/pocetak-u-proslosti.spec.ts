// Kontrolni tiket #132 (epic:132) · Zabrana rezervacije sa početkom u prošlosti (u zoni lokacije)
//
// `POST /resources/:id/reservations` vraća 422 `error.reservation.start_in_past` kad je početak
// pre "sada" u zoni lokacije. Usluge u danima (`DAYS`, FE šalje `yyyy-MM-ddT00:00:00`) odbijaju
// samo datum pre današnjeg. Lokacija se pravi sa `Europe/Belgrade`, a "danas"/"juče" se računa u
// toj zoni (ne u zoni CI runnera). Svaki test pravi svoj biznis, uslugu, resurs i kupca.
//
// Nije pokriveno ovde: MCP `create_reservation` i `POST /client-applications/reservations`
// (traže partnersku aplikaciju / MCP OAuth tok); granica 09:59/10:01 pokrivena je BE testovima
// sa fiksnim Clock-om (E2E ne može da zamrzne vreme).

import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, uniqueName } from '../../fixtures/api';

type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

const DAYS_ORDERED: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

const START_IN_PAST_CODE = 'error.reservation.start_in_past';
const LOCATION_ZONE = 'Europe/Belgrade';

interface ErrorDto {
  message?: string;
  code?: string;
}

async function expectOk(response: APIResponse, label: string): Promise<void> {
  expect(response.ok(), `${label}: HTTP ${response.status()} ${await response.text()}`).toBe(true);
}

/** Datum (yyyy-MM-dd) i dan u nedelji za "danas + offset dana" u zoni lokacije. */
function dateInZone(offsetDays: number): { dateStr: string; dayOfWeek: DayOfWeek } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LOCATION_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  // Kalendarska aritmetika u UTC-u nad datumom iz zone lokacije (bez DST problema).
  const date = new Date(Date.UTC(get('year'), get('month') - 1, get('day') + offsetDays));
  const dateStr = date.toISOString().slice(0, 10);
  return { dateStr, dayOfWeek: DAYS_ORDERED[(date.getUTCDay() + 6) % 7]! };
}

async function fetchUserId(adminApi: ApiClient, email: string): Promise<string> {
  const response = await adminApi.auth.get('users/admin/accounts', { params: { search: email } });
  await expectOk(response, `GET /auth/users/admin/accounts?search=${email}`);
  const page = (await response.json()) as { content: { id: string; email: string }[] };
  const match = page.content.find((u) => u.email === email);
  if (!match) throw new Error(`korisnik ${email} nije pronađen u admin pretrazi`);
  return match.id;
}

interface Setup {
  serviceId: string;
  resourceId: string;
}

/** Biznis u Beogradskoj zoni + usluga + resurs sa pravilom dostupnosti za zadate dane u nedelji. */
async function createBookable(
  durationUnit: 'MINUTES' | 'DAYS',
  days: DayOfWeek[],
): Promise<Setup> {
  const owner = await createActivatedUser();
  const adminApi = await ApiClient.as(adminCredentials());
  try {
    const ownerId = await fetchUserId(adminApi, owner.email);

    const createdBusiness = await adminApi.post('/businesses/admin', {
      data: {
        name: uniqueName('E2E Prošlost'),
        ownerId,
        location: {
          name: 'E2E lokacija',
          addressLine1: 'Knez Mihailova 1',
          city: 'Beograd',
          postalCode: '11000',
          countryCode: 'RS',
          latitude: 44.8176,
          longitude: 20.4569,
          timezone: LOCATION_ZONE,
        },
      },
    });
    await expectOk(createdBusiness, 'POST /businesses/admin');
    const business = (await createdBusiness.json()) as { id: string };

    const createdService = await adminApi.post(`/businesses/${business.id}/services`, {
      data:
        durationUnit === 'DAYS'
          ? {
              name: uniqueName('E2E Usluga'),
              minDuration: 1,
              maxDuration: 1,
              durationUnit,
              durationStep: 1,
            }
          : {
              name: uniqueName('E2E Usluga'),
              minDuration: 30,
              maxDuration: 30,
              durationUnit,
              durationStep: 15,
            },
    });
    await expectOk(createdService, `POST /businesses/${business.id}/services`);
    const service = (await createdService.json()) as { id: string };

    const createdResource = await adminApi.post(`/businesses/${business.id}/resources`, {
      data: { id: null, businessId: business.id, type: 'EMPLOYEE', name: uniqueName('E2E Resurs') },
    });
    await expectOk(createdResource, `POST /businesses/${business.id}/resources`);
    const resource = (await createdResource.json()) as { id: string };

    for (const dayOfWeek of days) {
      const rule = await adminApi.post(`/resources/${resource.id}/availability-rules`, {
        data: {
          id: null,
          resourceId: resource.id,
          dayOfWeek,
          startTime: durationUnit === 'DAYS' ? '00:00' : '08:00',
          endTime: durationUnit === 'DAYS' ? '23:59' : '20:00',
        },
      });
      await expectOk(rule, `POST /resources/${resource.id}/availability-rules`);
    }

    return { serviceId: service.id, resourceId: resource.id };
  } finally {
    await adminApi.dispose();
  }
}

function book(api: ApiClient, ctx: Setup, startTime: string, endTime: string) {
  return api.post(`/resources/${ctx.resourceId}/reservations`, {
    data: {
      id: null,
      userId: null,
      resourceId: ctx.resourceId,
      serviceId: ctx.serviceId,
      startTime,
      endTime,
    },
  });
}

test.describe('E2E epic 132 · rezervacija sa početkom u prošlosti', () => {
  test.describe.configure({ timeout: 120_000 });

  test('termin u minutima juče u 10:00 se odbija sa 422 error.reservation.start_in_past', async () => {
    const yesterday = dateInZone(-1);
    const ctx = await createBookable('MINUTES', [yesterday.dayOfWeek]);
    const customer = await createActivatedUser();
    const customerApi = await ApiClient.as(customer);
    try {
      const response = await book(
        customerApi,
        ctx,
        `${yesterday.dateStr}T10:00:00`,
        `${yesterday.dateStr}T10:30:00`,
      );
      expect(response.status(), `HTTP ${response.status()} ${await response.text()}`).toBe(422);
      const body = (await response.json()) as ErrorDto;
      expect(body.code).toBe(START_IN_PAST_CODE);
      expect(body.message).toBeTruthy();
    } finally {
      await customerApi.dispose();
    }
  });

  test('termin u minutima za dva dana unapred prolazi', async () => {
    const future = dateInZone(2);
    const ctx = await createBookable('MINUTES', [future.dayOfWeek]);
    const customer = await createActivatedUser();
    const customerApi = await ApiClient.as(customer);
    try {
      const response = await book(
        customerApi,
        ctx,
        `${future.dateStr}T10:00:00`,
        `${future.dateStr}T10:30:00`,
      );
      await expectOk(response, 'POST reservations (budući termin)');
    } finally {
      await customerApi.dispose();
    }
  });

  test('usluga u danima: prijava za danas prolazi, za juče se odbija', async () => {
    const today = dateInZone(0);
    const yesterday = dateInZone(-1);
    const tomorrow = dateInZone(1);
    const ctx = await createBookable('DAYS', [today.dayOfWeek, yesterday.dayOfWeek]);
    const customer = await createActivatedUser();
    const customerApi = await ApiClient.as(customer);
    try {
      const past = await book(
        customerApi,
        ctx,
        `${yesterday.dateStr}T00:00:00`,
        `${today.dateStr}T00:00:00`,
      );
      expect(past.status(), `juče: HTTP ${past.status()} ${await past.text()}`).toBe(422);
      expect(((await past.json()) as ErrorDto).code).toBe(START_IN_PAST_CODE);

      const current = await book(
        customerApi,
        ctx,
        `${today.dateStr}T00:00:00`,
        `${tomorrow.dateStr}T00:00:00`,
      );
      await expectOk(current, 'POST reservations (usluga u danima, danas)');
    } finally {
      await customerApi.dispose();
    }
  });
});
