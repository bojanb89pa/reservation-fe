// Epic #126 · BUSINESS_OWNER_REQUIRED vraća 403 umesto 409 (resource-service)
//
// Pokriva kriterijume iz kontrolnog tiketa reservation-agents#126:
//  - PATCH overlapping-pending-reservations i PUT|DELETE cancellation-deadline vraćaju 403
//    sa `code: error.business.owner_required` za člana koji nije vlasnik; vlasnik radi;
//  - admin koji nije vlasnik biznisa takođe dobija 403 (odluka vlasnika projekta, 2026-12-02:
//    ova podešavanja menja samo vlasnik; BE nikad nije propuštao admina);
//  - notify-membership u auth-service-u vraća 403 za isti slučaj;
//  - FE u obe sekcije prikazuje poruku „samo vlasnik“ za 403.

import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, uniqueEmail, uniqueName } from '../../fixtures/api';
import type { Credentials } from '../../fixtures/api';

interface BusinessDto {
  id: string;
  name: string;
  minNoticeMinutes: number | null;
  allowOverlappingPendingReservations: boolean;
}

interface ErrorDto {
  code?: string;
}

interface UserSummaryDto {
  id: string;
  email: string;
}

interface PageResponseDto<T> {
  content: T[];
}

const OWNER_REQUIRED_CODE = 'error.business.owner_required';
const OWNER_REQUIRED_MESSAGE = 'Only the business owner can change this setting.';

async function expectStatus(response: APIResponse, expected: number, label: string): Promise<void> {
  expect(
    response.status(),
    `${label}: očekivan HTTP ${expected}, stiglo ${response.status()} ${await response.text()}`,
  ).toBe(expected);
}

async function expectOwnerRequired(response: APIResponse, label: string): Promise<void> {
  await expectStatus(response, 403, label);
  expect(((await response.json()) as ErrorDto).code, `${label}: code`).toBe(OWNER_REQUIRED_CODE);
}

async function createOwnedBusiness(): Promise<{ owner: Credentials; ownerId: string; business: BusinessDto }> {
  const owner = await createActivatedUser({ email: uniqueEmail('samo-vlasnik') });
  const adminApi = await ApiClient.as(adminCredentials());
  try {
    const accounts = await adminApi.auth.get('users/admin/accounts', { params: { search: owner.email } });
    await expectStatus(accounts, 200, 'GET /auth/users/admin/accounts');
    const found = ((await accounts.json()) as PageResponseDto<UserSummaryDto>).content.find(
      (u) => u.email === owner.email,
    );
    if (!found) throw new Error(`korisnik ${owner.email} nije pronađen u admin pretrazi`);
    const created = await adminApi.post('/businesses/admin', {
      data: {
        name: uniqueName('E2E SamoVlasnik'),
        ownerId: found.id,
        location: {
          name: uniqueName('Lokacija'),
          addressLine1: uniqueName('Ulica'),
          city: 'Novi Sad',
          postalCode: '21000',
          countryCode: 'RS',
          latitude: 45.2671,
          longitude: 19.8335,
        },
      },
    });
    await expectStatus(created, 200, 'POST /businesses/admin');
    return { owner, ownerId: found.id, business: (await created.json()) as BusinessDto };
  } finally {
    await adminApi.dispose();
  }
}

const overlappingPath = (id: string) => `/businesses/${id}/overlapping-pending-reservations`;
const deadlinePath = (id: string) => `/businesses/${id}/cancellation-deadline`;

test.describe('BUSINESS_OWNER_REQUIRED vraća 403', () => {
  test.describe.configure({ timeout: 120_000 });

  test('API: zaposleni i tuđi korisnik dobijaju 403 owner_required na sve tri rute, podešavanja ostaju', async () => {
    const { owner, business } = await createOwnedBusiness();
    const employee = await createActivatedUser({ email: uniqueEmail('samo-vlasnik-zaposleni') });
    const outsider = await createActivatedUser({ email: uniqueEmail('samo-vlasnik-tudji') });

    const ownerApi = await ApiClient.as(owner);
    const employeeApi = await ApiClient.as(employee);
    const outsiderApi = await ApiClient.as(outsider);
    try {
      await expectStatus(
        await ownerApi.post(`/businesses/${business.id}/employees`, { data: { email: employee.email } }),
        200,
        'vlasnik dodaje zaposlenog',
      );
      await expectStatus(
        await ownerApi.put(deadlinePath(business.id), { data: { minNoticeMinutes: 60 } }),
        200,
        'vlasnik postavlja rok',
      );

      for (const [who, api] of [
        ['zaposleni', employeeApi],
        ['tuđi korisnik', outsiderApi],
      ] as const) {
        await expectOwnerRequired(
          await api.patch(overlappingPath(business.id), { data: { allowOverlappingPendingReservations: false } }),
          `${who}, PATCH overlapping-pending-reservations`,
        );
        await expectOwnerRequired(
          await api.put(deadlinePath(business.id), { data: { minNoticeMinutes: 120 } }),
          `${who}, PUT cancellation-deadline`,
        );
        await expectOwnerRequired(
          await api.delete(deadlinePath(business.id)),
          `${who}, DELETE cancellation-deadline`,
        );
      }

      const after = await ownerApi.get(`/businesses/${business.id}`);
      await expectStatus(after, 200, 'GET /businesses/:id');
      const state = (await after.json()) as BusinessDto;
      expect(state.minNoticeMinutes).toBe(60);
      expect(state.allowOverlappingPendingReservations).toBe(true);
    } finally {
      await ownerApi.dispose();
      await employeeApi.dispose();
      await outsiderApi.dispose();
    }
  });

  test('API: vlasnik menja podešavanja (200), admin koji nije vlasnik dobija 403', async () => {
    const { owner, business } = await createOwnedBusiness();
    const ownerApi = await ApiClient.as(owner);
    const adminApi = await ApiClient.as(adminCredentials());
    try {
      await expectStatus(
        await ownerApi.patch(overlappingPath(business.id), { data: { allowOverlappingPendingReservations: false } }),
        200,
        'vlasnik, PATCH overlapping',
      );
      await expectStatus(
        await ownerApi.put(deadlinePath(business.id), { data: { minNoticeMinutes: 30 } }),
        200,
        'vlasnik, PUT deadline',
      );
      await expectOwnerRequired(
        await adminApi.patch(overlappingPath(business.id), { data: { allowOverlappingPendingReservations: true } }),
        'admin, PATCH overlapping',
      );
      await expectOwnerRequired(
        await adminApi.put(deadlinePath(business.id), { data: { minNoticeMinutes: 45 } }),
        'admin, PUT deadline',
      );
      await expectOwnerRequired(await adminApi.delete(deadlinePath(business.id)), 'admin, DELETE deadline');

      const afterAdmin = await ownerApi.get(`/businesses/${business.id}`);
      await expectStatus(afterAdmin, 200, 'GET /businesses/:id');
      const state = (await afterAdmin.json()) as BusinessDto;
      expect(state.minNoticeMinutes).toBe(30);
      expect(state.allowOverlappingPendingReservations).toBe(false);

      await expectStatus(await ownerApi.delete(deadlinePath(business.id)), 200, 'vlasnik, DELETE deadline');
    } finally {
      await ownerApi.dispose();
      await adminApi.dispose();
    }
  });

  test('API: notify-membership vraća 403 owner_required za zaposlenog i tuđeg vlasnika', async () => {
    const { owner, business } = await createOwnedBusiness();
    const { owner: otherOwner } = await createOwnedBusiness();
    const employee = await createActivatedUser({ email: uniqueEmail('samo-vlasnik-notify') });

    const ownerApi = await ApiClient.as(owner);
    const otherOwnerApi = await ApiClient.as(otherOwner);
    const employeeApi = await ApiClient.as(employee);
    try {
      await expectStatus(
        await ownerApi.post(`/businesses/${business.id}/employees`, { data: { email: employee.email } }),
        200,
        'vlasnik dodaje zaposlenog',
      );
      const body = { data: { businessId: business.id, email: employee.email } };
      // auth-service ErrorResponse nosi samo `message` (bez `code`), pa se proverava status 403.
      await expectStatus(
        await employeeApi.auth.post('users/notify-membership', body),
        403,
        'zaposleni, notify-membership',
      );
      await expectStatus(
        await otherOwnerApi.auth.post('users/notify-membership', body),
        403,
        'tuđi vlasnik, notify-membership',
      );
    } finally {
      await ownerApi.dispose();
      await otherOwnerApi.dispose();
      await employeeApi.dispose();
    }
  });

  test('UI: vlasniku kome je vlasništvo oduzeto posle učitavanja strane obe sekcije prikazuju poruku „samo vlasnik“', async ({
    page,
    loginAs,
  }) => {
    const { owner, ownerId, business } = await createOwnedBusiness();
    const coOwner = await createActivatedUser({ email: uniqueEmail('samo-vlasnik-savlasnik') });

    const adminApi = await ApiClient.as(adminCredentials());
    try {
      await expectStatus(
        await adminApi.post(`/businesses/${business.id}/owners`, { data: { email: coOwner.email } }),
        200,
        'admin dodaje drugog vlasnika',
      );

      await loginAs(owner);
      await page.goto(`/dashboard/businesses/${business.id}`);
      const overlappingSwitch = page.getByRole('switch', { name: 'Allow overlapping pending reservations' });
      await expect(overlappingSwitch).toBeVisible();
      await expect(page.getByRole('button', { name: 'Save deadline' })).toBeVisible();

      // Prvom vlasniku se oduzima vlasništvo dok je strana već otvorena (sekcije su i dalje prikazane).
      const removed = await adminApi.delete(`/businesses/${business.id}/owners/${ownerId}`);
      expect(removed.ok(), `admin uklanja prvog vlasnika: HTTP ${removed.status()}`).toBe(true);

      await overlappingSwitch.click();
      const overlappingSection = page
        .locator('section')
        .filter({ has: page.getByRole('heading', { name: 'Pending reservations', exact: true }) });
      await expect(overlappingSection.getByRole('alert')).toHaveText(OWNER_REQUIRED_MESSAGE);

      const deadlineSection = page
        .locator('section')
        .filter({ has: page.getByRole('heading', { name: 'Cancellation deadline', exact: true }) });
      await deadlineSection.getByLabel('Cancel at the latest').fill('2');
      await deadlineSection.getByRole('button', { name: 'Save deadline' }).click();
      await expect(deadlineSection.getByRole('alert')).toHaveText(OWNER_REQUIRED_MESSAGE);
    } finally {
      await adminApi.dispose();
    }
  });
});
