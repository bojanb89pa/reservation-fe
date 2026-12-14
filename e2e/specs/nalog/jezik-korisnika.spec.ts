// Jezik korisnika (epic 167): polje „Jezik“ na registraciji, aktivacioni mejl na izabranom jeziku,
// jezik se čuva na nalogu (PATCH /auth/users/me) i važi posle prijave na drugom uređaju.
// Radi samo nad CI stackom sa Mailpit-om.

import type { Page } from '@playwright/test';
import { expect, loginInBrowser, test } from '../../fixtures/auth';
import { activateRegisteredUser, ApiClient, createActivatedUser, uniqueEmail } from '../../fixtures/api';
import { waitForEmail } from '../../fixtures/mailpit';
import { env } from '../../env';

interface MeBody {
  language: string | null;
}

/**
 * Čita jezik iz profila. Auth-service nema GET /users/me, pa se koristi PATCH /users/me
 * bez `language` (izostavljen jezik = ne menja se) sa istim imenom; odgovor je profil.
 */
async function fetchLanguage(
  api: ApiClient,
  names: { firstName: string; lastName: string } = { firstName: 'E2E', lastName: 'Korisnik' },
): Promise<string | null> {
  const response = await api.auth.patch('users/me', { data: names });
  expect(response.status()).toBe(200);
  return ((await response.json()) as MeBody).language;
}

/** Tekst mejla bez URL-ova (putanje linkova su na engleskom u oba jezika). */
function visibleText(message: { HTML: string; Text: string }): string {
  return `${message.Text}\n${message.HTML.replace(/<[^>]+>/g, ' ')}`.replace(/https?:\/\/\S+/g, ' ');
}

const REGISTERED_NAMES = { firstName: 'Jezik', lastName: 'Test' };

async function registerInBrowser(page: Page, email: string, language: 'sr' | 'en'): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('First name').fill(REGISTERED_NAMES.firstName);
  await page.getByLabel('Last name').fill(REGISTERED_NAMES.lastName);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(env.userPassword);
  await page.getByLabel('Language').selectOption(language);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByText(email)).toBeVisible();
}

test.describe('jezik korisnika', () => {
  test.describe.configure({ timeout: 90_000 });

  test('registracija sa jezikom „Srpski“ čuva jezik na nalogu i aktivacioni mejl stiže na srpskom', async ({
    page,
  }) => {
    const email = uniqueEmail('jezik-sr');
    await registerInBrowser(page, email, 'sr');

    const message = await waitForEmail(email);
    const text = visibleText(message);
    expect(text).toMatch(/nalog/i);
    expect(text).not.toMatch(/\baccount\b/i);
    expect(message.Subject).not.toMatch(/\baccount\b/i);

    await activateRegisteredUser(email);
    const api = await ApiClient.as({ email, password: env.userPassword });
    try {
      expect(await fetchLanguage(api, REGISTERED_NAMES)).toBe('sr');
    } finally {
      await api.dispose();
    }
  });

  test('registracija sa jezikom „English“ čuva jezik na nalogu i aktivacioni mejl stiže na engleskom', async ({
    page,
  }) => {
    const email = uniqueEmail('jezik-en');
    await registerInBrowser(page, email, 'en');

    const message = await waitForEmail(email);
    const text = visibleText(message);
    expect(text).toMatch(/account/i);
    expect(text).not.toMatch(/\bnalog/i);
    expect(message.Subject).not.toMatch(/\bnalog/i);

    await activateRegisteredUser(email);
    const api = await ApiClient.as({ email, password: env.userPassword });
    try {
      expect(await fetchLanguage(api, REGISTERED_NAMES)).toBe('en');
    } finally {
      await api.dispose();
    }
  });

  test('polje „Jezik“ na registraciji je unapred popunjeno jezikom pretraživača i menja jezik forme', async ({
    browser,
  }) => {
    const sr = await browser.newContext({ baseURL: env.baseUrl, locale: 'sr-RS' });
    const de = await browser.newContext({ baseURL: env.baseUrl, locale: 'de-DE' });
    try {
      const srPage = await sr.newPage();
      await srPage.goto('/register');
      await expect(srPage.getByLabel('Jezik')).toHaveValue('sr');

      const dePage = await de.newPage();
      await dePage.goto('/register');
      await expect(dePage.getByLabel('Language')).toHaveValue('en');
      await dePage.getByLabel('Language').selectOption('sr');
      await expect(dePage.getByLabel('Jezik')).toHaveValue('sr');
    } finally {
      await sr.close();
      await de.close();
    }
  });

  test('nepodržan jezik na registraciji i u PATCH /users/me vraća 400', async ({ anonymousApi, user }) => {
    const register = await anonymousApi.auth.post('users/register', {
      data: {
        email: uniqueEmail('jezik-xx'),
        password: env.userPassword,
        firstName: 'E2E',
        lastName: 'Korisnik',
        language: 'xx',
      },
    });
    expect(register.status()).toBe(400);
    expect(((await register.json()) as { code?: string }).code).toBe('error.user.language_unsupported');

    const api = await ApiClient.as(user);
    try {
      const patch = await api.auth.patch('users/me', {
        data: { firstName: 'E2E', lastName: 'Korisnik', language: 'xx' },
      });
      expect(patch.status()).toBe(400);
      expect(((await patch.json()) as { code?: string }).code).toBe('error.user.language_unsupported');
    } finally {
      await api.dispose();
    }
  });

  test('registracija bez language bira jezik iz Accept-Language zaglavlja', async ({ anonymousApi }) => {
    const email = uniqueEmail('jezik-hdr');
    const register = await anonymousApi.auth.post('users/register', {
      headers: { 'Accept-Language': 'de;q=0.5, sr;q=0.9' },
      data: { email, password: env.userPassword, firstName: 'E2E', lastName: 'Korisnik' },
    });
    expect(register.ok()).toBe(true);
    await activateRegisteredUser(email);
    const api = await ApiClient.as({ email, password: env.userPassword });
    try {
      expect(await fetchLanguage(api)).toBe('sr');
    } finally {
      await api.dispose();
    }
  });

  test('promena jezika prekidačem se pamti na nalogu i važi posle prijave na drugom uređaju', async ({
    page,
    browser,
    loginAs,
  }) => {
    const user = await createActivatedUser();
    await loginAs(user);
    await page.goto('/');
    await page.getByRole('button', { name: 'SR', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Pretraži', exact: true })).toBeVisible();

    const api = await ApiClient.as(user);
    try {
      await expect.poll(() => fetchLanguage(api)).toBe('sr');
    } finally {
      await api.dispose();
    }

    // „Drugi uređaj“: nov kontekst, prazan localStorage, pretraživač na engleskom.
    const other = await browser.newContext({ baseURL: env.baseUrl, locale: 'en-US' });
    try {
      const otherPage = await other.newPage();
      await loginInBrowser(otherPage, user);
      await otherPage.goto('/');
      await expect(otherPage.getByRole('link', { name: 'Pretraži', exact: true })).toBeVisible();
      await expect(otherPage.getByRole('link', { name: 'Browse', exact: true })).toHaveCount(0);
    } finally {
      await other.close();
    }
  });

  test('izbor jezika na stranici naloga se upisuje u profil', async ({ page, loginAs }) => {
    const user = await createActivatedUser();
    await loginAs(user);
    await page.goto('/account');
    await expect(page.getByRole('heading', { level: 1, name: 'Your account' })).toBeVisible();
    await page.getByLabel('Language').selectOption('sr');
    await expect(page.getByLabel('Jezik')).toHaveValue('sr');

    const api = await ApiClient.as(user);
    try {
      await expect.poll(() => fetchLanguage(api)).toBe('sr');
    } finally {
      await api.dispose();
    }
  });
});
