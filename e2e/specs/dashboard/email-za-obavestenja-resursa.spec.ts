// E2E epic #154 · Opciona email adresa za obaveštenja na resursu
//
// Pokriva kriterijume prihvatanja:
//  - vlasnik postavlja, menja i briše email resursa; neispravan email vraća 400 sa kodom greške;
//  - javni odgovori ne sadrže `notificationEmail`;
//  - forma nudi predloge redom: adrese sa drugih resursa (najskorije prvo), pa članovi biznisa,
//    i dozvoljava novu adresu; polje se može obrisati.
//
// Napomena: javne rute ne vraćaju email (fe-brief #450), pa se postavljena vrednost proverava
// iz odgovora create/update rute (management oblik), a brisanje iz zahteva koji forma šalje.

import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { ApiClient, adminCredentials, createActivatedUser, uniqueEmail, uniqueName } from '../../fixtures/api';
import type { Credentials } from '../../fixtures/api';

interface BusinessDto {
  id: string;
  name: string;
}

interface ManagementResourceDto {
  id: string;
  name: string;
  notificationEmail: string | null;
}

async function expectStatus(response: APIResponse, expected: number, label: string): Promise<void> {
  expect(
    response.status(),
    `${label}: očekivan HTTP ${expected}, stiglo ${response.status()} ${await response.text()}`,
  ).toBe(expected);
}

async function fetchUserId(adminApi: ApiClient, email: string): Promise<string> {
  const response = await adminApi.auth.get('users/admin/accounts', { params: { search: email } });
  await expectStatus(response, 200, `GET /auth/users/admin/accounts?search=${email}`);
  const page = (await response.json()) as { content: { id: string; email: string }[] };
  const match = page.content.find((u) => u.email === email);
  if (!match) throw new Error(`korisnik ${email} nije pronađen u admin pretrazi`);
  return match.id;
}

async function createOwnedBusiness(): Promise<{ owner: Credentials; business: BusinessDto }> {
  const owner = await createActivatedUser();
  const adminApi = await ApiClient.as(adminCredentials());
  try {
    const ownerId = await fetchUserId(adminApi, owner.email);
    const created = await adminApi.post('/businesses/admin', {
      data: {
        name: uniqueName('E2E Email resursa'),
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
    await expectStatus(created, 200, 'POST /businesses/admin');
    return { owner, business: (await created.json()) as BusinessDto };
  } finally {
    await adminApi.dispose();
  }
}

test.describe('Email za obaveštenja resursa', () => {
  test.describe.configure({ timeout: 120_000 });

  test('vlasnik postavlja, menja i briše email; neispravan email vraća 400 sa kodom', async () => {
    const { owner, business } = await createOwnedBusiness();
    const ownerApi = await ApiClient.as(owner);
    try {
      const local = uniqueEmail('marko').split('@')[0]!.toLowerCase();
      const created = await ownerApi.post(`/businesses/${business.id}/resources`, {
        data: { type: 'EMPLOYEE', name: uniqueName('E2E Resurs'), notificationEmail: `  ${local}@EXAMPLE.Test  ` },
      });
      await expectStatus(created, 200, 'POST resources sa emailom');
      const resource = (await created.json()) as ManagementResourceDto;
      // Normalizacija: trim + domen malim slovima.
      expect(resource.notificationEmail).toBe(`${local}@example.test`);

      const changedEmail = `${local}-nova@example.test`;
      const changed = await ownerApi.put(`/resources/${resource.id}`, {
        data: { name: resource.name, notificationEmail: changedEmail },
      });
      await expectStatus(changed, 200, 'PUT /resources/{id} promena');
      expect(((await changed.json()) as ManagementResourceDto).notificationEmail).toBe(changedEmail);

      const invalid = await ownerApi.put(`/resources/${resource.id}`, {
        data: { name: resource.name, notificationEmail: 'nije-email' },
      });
      await expectStatus(invalid, 400, 'PUT /resources/{id} neispravan email');
      expect(((await invalid.json()) as { code?: string }).code).toBe('error.resource.notification_email_invalid');

      const invalidCreate = await ownerApi.post(`/businesses/${business.id}/resources`, {
        data: { type: 'EMPLOYEE', name: uniqueName('E2E Resurs'), notificationEmail: 'a@' },
      });
      await expectStatus(invalidCreate, 400, 'POST resources neispravan email');
      expect(((await invalidCreate.json()) as { code?: string }).code).toBe(
        'error.resource.notification_email_invalid',
      );

      const cleared = await ownerApi.put(`/resources/${resource.id}`, {
        data: { name: resource.name, notificationEmail: null },
      });
      await expectStatus(cleared, 200, 'PUT /resources/{id} brisanje');
      expect(((await cleared.json()) as ManagementResourceDto).notificationEmail).toBeNull();
    } finally {
      await ownerApi.dispose();
    }
  });

  test('javni odgovori ne sadrže notificationEmail', async ({ anonymousApi }) => {
    const { owner, business } = await createOwnedBusiness();
    const ownerApi = await ApiClient.as(owner);
    try {
      const email = uniqueEmail('tajna');
      const created = await ownerApi.post(`/businesses/${business.id}/resources`, {
        data: { type: 'EMPLOYEE', name: uniqueName('E2E Resurs'), notificationEmail: email },
      });
      await expectStatus(created, 200, 'POST resources');
      const resource = (await created.json()) as ManagementResourceDto;
      expect(resource.notificationEmail).toBe(email);

      for (const api of [anonymousApi, ownerApi]) {
        const list = await api.get(`/businesses/${business.id}/resources`);
        await expectStatus(list, 200, 'GET /businesses/{id}/resources');
        const listBody = await list.text();
        expect(listBody).toContain(resource.id);
        expect(listBody).not.toContain('notificationEmail');
        expect(listBody).not.toContain('notification_email');
        expect(listBody).not.toContain(email);

        // GET /resources/{id} zahteva prijavljenog korisnika (fe-brief #450): anonimni dobija 401.
        const single = await api.get(`/resources/${resource.id}`);
        if (api === anonymousApi) {
          await expectStatus(single, 401, 'GET /resources/{id} anonimno');
          expect(await single.text()).not.toContain(email);
          continue;
        }
        await expectStatus(single, 200, 'GET /resources/{id}');
        const singleBody = await single.text();
        expect(singleBody).not.toContain('notificationEmail');
        expect(singleBody).not.toContain(email);
      }
    } finally {
      await ownerApi.dispose();
    }
  });

  test('forma nudi predloge redom: drugi resursi (najskorije prvo), pa članovi; dozvoljava novu adresu', async ({
    page,
    loginAs,
  }) => {
    const { owner, business } = await createOwnedBusiness();
    const employee = await createActivatedUser({ email: uniqueEmail('zaposleni') });
    const ownerApi = await ApiClient.as(owner);
    try {
      // Vlasnik biznisa kreiranog preko admin rute ne mora imati zapis u listi vlasnika,
      // pa se saradnik-vlasnik dodaje eksplicitno.
      const coOwner = await createActivatedUser({ email: uniqueEmail('vlasnik') });
      const ownerAdded = await ownerApi.post(`/businesses/${business.id}/owners`, { data: { email: coOwner.email } });
      await expectStatus(ownerAdded, 200, 'POST owners');
      const added = await ownerApi.post(`/businesses/${business.id}/employees`, { data: { email: employee.email } });
      await expectStatus(added, 200, 'POST employees');
      // Pozvani član koji još nema nalog takođe mora biti ponuđen.
      const invited = uniqueEmail('pozvani');
      const invitedRes = await ownerApi.post(`/businesses/${business.id}/employees`, { data: { email: invited } });
      await expectStatus(invitedRes, 200, 'POST employees (pozvani)');

      await loginAs(owner);
      await page.goto(`/dashboard/businesses/${business.id}`);

      const emailInput = page.getByLabel('Notification email (optional)');
      const suggestions = () =>
        page.locator('datalist option').evaluateAll((o) => o.map((e) => (e as HTMLOptionElement).value));

      const addResource = async (name: string, email: string) => {
        await page.getByPlaceholder('Resource name (e.g. Anna–Stylist)').fill(name);
        await emailInput.fill(email);
        await page.getByRole('button', { name: '+ Add resource' }).click();
        await expect(page.getByText(name, { exact: true })).toBeVisible();
        await expect(emailInput).toHaveValue('');
      };

      const first = uniqueEmail('prvi');
      const second = uniqueEmail('drugi');
      await addResource(uniqueName('E2E Resurs A'), first);
      await addResource(uniqueName('E2E Resurs B'), second);

      await expect
        .poll(suggestions, { message: 'predlozi: resursi (najskorije prvo), pa članovi' })
        .toEqual([second, first, coOwner.email, employee.email, invited]);
    } finally {
      await ownerApi.dispose();
    }
  });

  test('izmena resursa u formi: nova adresa se šalje, prazno polje briše adresu', async ({ page, loginAs }) => {
    const { owner, business } = await createOwnedBusiness();
    const ownerApi = await ApiClient.as(owner);
    try {
      const name = uniqueName('E2E Resurs');
      const created = await ownerApi.post(`/businesses/${business.id}/resources`, {
        data: { type: 'EMPLOYEE', name },
      });
      await expectStatus(created, 200, 'POST resources');
      const resource = (await created.json()) as ManagementResourceDto;
      expect(resource.notificationEmail).toBeNull();

      await loginAs(owner);
      await page.goto(`/dashboard/businesses/${business.id}`);
      await page.getByRole('button', { name: `Edit ${name}` }).click();
      const form = page.getByRole('form', { name: `Edit resource ${name}` });
      await expect(form.getByText(/calendar/i)).toBeVisible();

      const newEmail = uniqueEmail('nova');
      await form.getByLabel('Notification email (optional)').fill(newEmail);
      const setRequest = page.waitForRequest(
        (r) => r.method() === 'PUT' && r.url().endsWith(`/resources/${resource.id}`),
      );
      await form.getByRole('button', { name: 'Save' }).click();
      expect((await setRequest).postDataJSON()).toMatchObject({ name, notificationEmail: newEmail });
      await expect(form).toHaveCount(0);

      await page.getByRole('button', { name: `Edit ${name}` }).click();
      const clearForm = page.getByRole('form', { name: `Edit resource ${name}` });
      await clearForm.getByLabel('Notification email (optional)').fill('');
      const clearRequest = page.waitForRequest(
        (r) => r.method() === 'PUT' && r.url().endsWith(`/resources/${resource.id}`),
      );
      await clearForm.getByRole('button', { name: 'Save' }).click();
      expect((await clearRequest).postDataJSON()).toMatchObject({ name, notificationEmail: null });
      await expect(clearForm).toHaveCount(0);
    } finally {
      await ownerApi.dispose();
    }
  });
});
