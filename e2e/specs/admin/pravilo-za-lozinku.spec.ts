// Jedinstveno pravilo za lozinku: min 8 znakova (code points), max 72 UTF-8 bajta.
//
// BE: 400 + kod greške na registraciji, admin kreiranju i admin resetu.
// FE: RegisterPage, admin UserForm i ResetPasswordDialog prikazuju istu poruku.
// Svaki test pravi sopstvene podatke; admin je bootstrap `adminCredentials()`.
//
// Nije pokriveno: prijava sa postojećom KRATKOM lozinkom. Takav nalog se više ne
// može napraviti kroz API (sva tri endpointa odbijaju kratku lozinku), a pisanje
// u bazu nije dozvoljeno. Prijava se ne menja u kodu; pokrivaju je BE unit testovi.

import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import {
  ApiClient,
  adminCredentials,
  createActivatedUser,
  fetchAccessToken,
  uniqueEmail,
  uniqueName,
} from '../../fixtures/api';

const TOO_SHORT = 'error.user.password_too_short';
const TOO_LONG = 'error.user.password_too_long';

const SHORT_MESSAGE = 'Password must be at least 8 characters.';
const LONG_MESSAGE =
  'Password is too long (maximum 72 bytes; special characters count as more than one).';

// [naziv, lozinka, očekivani kod (null = prihvaćena)]
const CASES: ReadonlyArray<readonly [string, string, string | null]> = [
  ['7 znakova', 'Abcdef1', TOO_SHORT],
  ['8 znakova', 'Abcdef12', null],
  ['4 emoji (4 znaka, 16 bajtova)', '😀😀😀😀', TOO_SHORT],
  ['72 bajta ASCII', 'a'.repeat(72), null],
  ['73 bajta ASCII', 'a'.repeat(73), TOO_LONG],
  ['36 dvobajtnih znakova (72 bajta)', 'č'.repeat(36), null],
  ['37 dvobajtnih znakova (74 bajta)', 'č'.repeat(37), TOO_LONG],
  ['18 emoji (72 bajta)', '😀'.repeat(18), null],
  ['19 emoji (76 bajtova)', '😀'.repeat(19), TOO_LONG],
];

const canLogin = (credentials: { email: string; password: string }) =>
  fetchAccessToken(credentials).then(
    () => true,
    () => false,
  );

async function findAccountId(api: ApiClient, email: string): Promise<string> {
  const res = await api.auth.get('users/admin/accounts', { params: { search: email, size: 5 } });
  expect(res.status(), await res.text()).toBe(200);
  const body = (await res.json()) as { content: Array<{ id: string; email: string }> };
  const account = body.content.find((u) => u.email === email);
  expect(account, `nalog ${email} nije nađen`).toBeDefined();
  return account!.id;
}

async function expectRejected(
  res: { status(): number; text(): Promise<string> },
  code: string,
): Promise<void> {
  const text = await res.text();
  expect(res.status(), text).toBe(400);
  expect((JSON.parse(text) as { code?: string }).code, text).toBe(code);
}

test.describe('pravilo za lozinku — BE', () => {
  for (const [name, password, code] of CASES) {
    test(`registracija: ${name}`, async () => {
      const api = await ApiClient.anonymous();
      try {
        const res = await api.auth.post('users/register', {
          data: { email: uniqueEmail('lozinka'), password, firstName: 'E2E', lastName: 'Lozinka' },
        });
        if (code) await expectRejected(res, code);
        else expect(res.status(), await res.text()).toBe(200);
      } finally {
        await api.dispose();
      }
    });

    test(`admin kreiranje: ${name}`, async () => {
      const api = await ApiClient.as(adminCredentials());
      try {
        const res = await api.auth.post('users/admin/accounts', {
          data: {
            email: uniqueEmail('lozinka-admin'),
            password,
            firstName: 'E2E',
            lastName: 'Lozinka',
            roles: ['ROLE_USER'],
          },
        });
        if (code) await expectRejected(res, code);
        else expect(res.status(), await res.text()).toBe(200);
      } finally {
        await api.dispose();
      }
    });

    test(`admin reset: ${name}`, async () => {
      const target = await createActivatedUser({ email: uniqueEmail('lozinka-reset') });
      const api = await ApiClient.as(adminCredentials());
      try {
        const id = await findAccountId(api, target.email);
        const res = await api.auth.post(`users/admin/accounts/${id}/reset-password`, {
          data: { newPassword: password },
        });
        if (code) {
          await expectRejected(res, code);
          // stara lozinka i dalje važi
          expect(await canLogin(target)).toBe(true);
        } else {
          expect(res.status(), await res.text()).toBe(200);
          await expect.poll(() => canLogin({ email: target.email, password })).toBe(true);
        }
      } finally {
        await api.dispose();
      }
    });
  }
});

test.describe('pravilo za lozinku — FE forme', () => {
  test('RegisterPage: prekratka i predugačka lozinka prikazuju poruku', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('First name').fill(uniqueName('Ana'));
    await page.getByLabel('Last name').fill('Test');
    await page.getByLabel('Email').fill(uniqueEmail('forma'));

    await page.getByLabel('Password').fill('Abcdef1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByTestId('register-error')).toHaveText(SHORT_MESSAGE);

    await page.getByLabel('Password').fill('č'.repeat(37));
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByTestId('register-error')).toHaveText(LONG_MESSAGE);
  });

  test('UserForm: prekratka i predugačka lozinka prikazuju poruku, validna kreira korisnika', async ({
    page,
    loginAs,
  }) => {
    await loginAs(adminCredentials());
    await page.goto('/dashboard/users');
    await page.getByRole('button', { name: '+ New user' }).click();

    const email = uniqueEmail('forma-admin');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('First name').fill('E2E');
    await page.getByLabel('Last name').fill('Forma');
    await page.getByLabel('User', { exact: true }).check();

    await page.getByLabel('Password').fill('Abcdef1');
    await page.getByRole('button', { name: 'Create user' }).click();
    await expect(page.getByText(SHORT_MESSAGE)).toBeVisible();

    await page.getByLabel('Password').fill('😀'.repeat(19));
    await page.getByRole('button', { name: 'Create user' }).click();
    await expect(page.getByText(LONG_MESSAGE)).toBeVisible();

    await page.getByLabel('Password').fill('Abcdef12');
    await page.getByRole('button', { name: 'Create user' }).click();
    // lista je paginirana, pa se novi korisnik traži preko pretrage
    await page.getByPlaceholder('Search by name or email…').fill(email);
    await expect(page.getByRole('row', { name: new RegExp(email) })).toBeVisible();
  });

  test('ResetPasswordDialog: prekratka i predugačka lozinka prikazuju poruku', async ({
    page,
    loginAs,
  }) => {
    const firstName = uniqueName('Reset').replace(/\s+/g, '');
    const target = await createActivatedUser({ email: uniqueEmail('forma-reset'), firstName });

    await loginAs(adminCredentials());
    await page.goto('/dashboard/users');
    await page.getByPlaceholder('Search by name or email…').fill(target.email);
    await page
      .getByRole('row', { name: new RegExp(target.email) })
      .getByRole('link', { name: firstName })
      .click();
    await page.getByRole('button', { name: 'Reset password' }).click();

    const newPassword = page.getByLabel('New password');
    const confirm = page.getByLabel('Confirm password');
    await newPassword.fill('Abcdef1');
    await confirm.fill('Abcdef1');
    await page.getByRole('button', { name: 'Reset password' }).click();
    await expect(page.getByText(SHORT_MESSAGE)).toBeVisible();

    await newPassword.fill('č'.repeat(37));
    await confirm.fill('č'.repeat(37));
    await expect(page.getByText(LONG_MESSAGE)).toBeVisible();
  });
});
