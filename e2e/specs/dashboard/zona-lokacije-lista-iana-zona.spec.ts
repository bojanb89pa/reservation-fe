// epic:133 · Zona lokacije kao lista IANA zona
//
// Polje "Timezone" u formi za dodavanje lokacije (dashboard → biznis) je
// pretraživa lista IANA zona, podrazumevano `Europe/Belgrade`, i ne dozvoljava
// nepostojeću zonu. Forma se ne može poslati do kraja jer traži izbor mesta
// preko Google Places (GOOGLE_PLACES_API_KEY=e2e-unused u compose.e2e.yml),
// pa se proverava samo polje: podrazumevana vrednost, ponuđene zone i poruka
// o grešci za nepoznatu zonu. Kriterijum o kalendaru u zoni biznisa pokriva
// unit test (BookingWidget.timezone.test.tsx); zavisi od radnog vremena i
// slotova pa nije pokriven ovde.
//
// Kontrolni tiket: https://github.com/bojanb89pa/reservation-agents/issues/133

import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, uniqueName } from '../../fixtures/api';

interface PageResponseDto<T> {
  content: T[];
}

async function expectOk(response: APIResponse, label: string): Promise<void> {
  expect(response.ok(), `${label}: HTTP ${response.status()} ${await response.text()}`).toBe(true);
}

async function fetchOwnerId(adminApi: ApiClient, email: string): Promise<string> {
  const response = await adminApi.auth.get('users/admin/accounts', { params: { search: email } });
  await expectOk(response, `GET /auth/users/admin/accounts?search=${email}`);
  const page = (await response.json()) as PageResponseDto<{ id: string; email: string }>;
  const match = page.content.find((u) => u.email === email);
  if (!match) {
    throw new Error(`korisnik ${email} nije pronađen u admin pretrazi (/auth/users/admin/accounts)`);
  }
  return match.id;
}

async function createOwnedBusiness() {
  const owner = await createActivatedUser();
  const adminApi = await ApiClient.as(adminCredentials());
  try {
    const ownerId = await fetchOwnerId(adminApi, owner.email);
    const created = await adminApi.post('/businesses/admin', {
      data: {
        name: uniqueName('E2E Zona'),
        ownerId,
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
    await expectOk(created, 'POST /businesses/admin');
    const business = (await created.json()) as { id: string; name: string };
    return { owner, business };
  } finally {
    await adminApi.dispose();
  }
}

test.describe('epic:133 zona lokacije kao lista IANA zona', () => {
  test.describe.configure({ timeout: 90_000 });

  test('polje zone je podrazumevano Europe/Belgrade, nudi IANA zone i odbija nepoznatu zonu', async ({
    page,
    loginAs,
  }) => {
    const { owner, business } = await createOwnedBusiness();
    await loginAs(owner);
    await page.goto(`/dashboard/businesses/${business.id}`);

    await page.getByRole('button', { name: '+ Add location' }).click();

    const timezone = page.getByLabel('Timezone', { exact: true });
    const invalidMessage = page.getByText('Pick a time zone from the list.');
    await expect(timezone).toHaveValue('Europe/Belgrade');
    await expect(invalidMessage).not.toBeVisible();

    // Lista zona (datalist) sadrži IANA zone, uključujući podrazumevanu.
    const zoneOption = (zone: string) =>
      page.locator(`#location-timezone-options option[value="${zone}"]`);
    await expect(zoneOption('Europe/Belgrade')).toBeAttached();
    await expect(zoneOption('America/New_York')).toBeAttached();

    await timezone.fill('Not/AZone');
    await expect(invalidMessage).toBeVisible();

    await timezone.fill('America/New_York');
    await expect(invalidMessage).not.toBeVisible();

    // Prazno polje je dozvoljeno (šalje se Europe/Belgrade).
    await timezone.fill('');
    await expect(invalidMessage).not.toBeVisible();
  });
});
