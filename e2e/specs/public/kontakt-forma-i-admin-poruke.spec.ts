// E2E · Kontakt stranica sa formom i admin inbox „Poruke“ (epic 128)
//
// Gost i ulogovani korisnik šalju poruku sa /contact, honeypot i ograničenje po
// IP-u, 403 za ne-admina, lista/filter/promena statusa, Footer i pravne stranice.
// Ograničenje po IP-u (5/sat) bi se brzo potrošilo na zajedničkoj CI adresi, pa
// svaki test šalje sopstveni `X-Forwarded-For`.

import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import {
  adminCredentials,
  ApiClient,
  createActivatedUser,
  uniqueName,
} from '../../fixtures/api';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  category: string;
  message: string;
  userId: string | null;
  status: 'NEW' | 'ANSWERED' | 'ARCHIVED';
  answeredAt: string | null;
  answeredBy: string | null;
  adminNote: string | null;
}

interface MessagePage {
  content: ContactMessage[];
  totalElements: number;
}

let ipCounter = 0;
/** Jedinstvena (dokumentaciona, 198.51.100.0/24 + 203.0.113.0/24) IP adresa po testu. */
function uniqueIp(): string {
  ipCounter += 1;
  const a = Math.floor(Math.random() * 250) + 1;
  const b = (Date.now() + ipCounter) % 250;
  return `203.0.${a}.${b + 1}`;
}

function senderEmail(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.reserva.test`;
}

async function postContact(
  ip: string,
  data: Record<string, unknown>,
): Promise<APIResponse> {
  const api = await ApiClient.anonymous();
  try {
    return await api.auth.post('contact', { data, headers: { 'X-Forwarded-For': ip } });
  } finally {
    await api.dispose();
  }
}

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    name: uniqueName('Posiljalac'),
    email: senderEmail(),
    category: 'GENERAL',
    message: `Poruka za proveru ${uniqueName('tekst')}`,
    honeypot: '',
    ...overrides,
  };
}

async function listMessages(admin: ApiClient, status?: string): Promise<ContactMessage[]> {
  const res = await admin.auth.get('admin/contact-messages', {
    params: { ...(status ? { status } : {}), page: 0, size: 100 },
  });
  expect(res.status()).toBe(200);
  return ((await res.json()) as MessagePage).content;
}

async function findByMessage(
  admin: ApiClient,
  message: string,
  status?: string,
): Promise<ContactMessage | undefined> {
  return (await listMessages(admin, status)).find((m) => m.message === message);
}

/** Svaki POST na /auth/contact iz browsera ide sa sopstvenom IP adresom. */
async function spoofIp(page: Page, ip: string) {
  await page.route(/\/auth\/contact$/, (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': ip } });
  });
}

async function fillAndSend(page: Page, name: string, email: string, message: string) {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Message').fill(message);
  await page.getByRole('button', { name: 'Send message' }).click();
}

test.describe('kontakt forma', () => {
  test('gost šalje poruku sa /contact i admin je vidi kao NEW', async ({ page }) => {
    await spoofIp(page, uniqueIp());
    const name = uniqueName('Gost');
    const email = senderEmail();
    const message = `Poruka gosta ${uniqueName('tekst')}`;

    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1, name: 'Contact' })).toBeVisible();
    await page.getByLabel('Topic').selectOption('BUG');
    await fillAndSend(page, name, email, message);
    await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();

    const admin = await ApiClient.as(adminCredentials());
    try {
      await expect
        .poll(async () => (await findByMessage(admin, message))?.status)
        .toBe('NEW');
      const stored = await findByMessage(admin, message);
      expect(stored).toMatchObject({ name, email, category: 'BUG', userId: null });
    } finally {
      await admin.dispose();
    }
  });

  test('ulogovani korisnik ima popunjeno ime i email, a poruka nosi user_id', async ({
    page,
    loginAs,
  }) => {
    const firstName = uniqueName('Kontakt').replace(/\s+/g, '');
    const user = await createActivatedUser({ firstName, lastName: 'Ulogovani' });
    await loginAs(user);
    await spoofIp(page, uniqueIp());
    const message = `Poruka ulogovanog ${uniqueName('tekst')}`;

    await page.goto('/contact');
    await expect(page.getByLabel('Name')).toHaveValue(`${firstName} Ulogovani`);
    await expect(page.getByLabel('Email')).toHaveValue(user.email);
    await page.getByLabel('Message').fill(message);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();

    const admin = await ApiClient.as(adminCredentials());
    try {
      await expect
        .poll(async () => (await findByMessage(admin, message))?.userId ?? null)
        .not.toBeNull();
      const stored = await findByMessage(admin, message);
      expect(stored?.status).toBe('NEW');
      expect(stored?.email).toBe(user.email);
    } finally {
      await admin.dispose();
    }
  });

  test('forma prikazuje grešku kad BE odbije poruku (429)', async ({ page }) => {
    await page.route(/\/auth\/contact$/, (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 429,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'error.contact_message.rate_limit_exceeded' }),
          })
        : route.continue(),
    );
    await page.goto('/contact');
    await fillAndSend(page, uniqueName('Gost'), senderEmail(), 'Dovoljno duga poruka za test');
    await expect(
      page.getByRole('alert').filter({ hasText: 'You have sent too many messages' }),
    ).toBeVisible();
  });

  test('honeypot: popunjeno polje vraća 2xx, ali se poruka ne čuva', async () => {
    const ip = uniqueIp();
    const trap = validBody({ honeypot: 'http://spam.example' });
    const legit = validBody();

    const trapRes = await postContact(ip, trap);
    expect(trapRes.status()).toBe(204);
    const legitRes = await postContact(ip, legit);
    expect(legitRes.status()).toBe(204);

    const admin = await ApiClient.as(adminCredentials());
    try {
      await expect.poll(async () => (await findByMessage(admin, legit.message))?.status).toBe('NEW');
      expect(await findByMessage(admin, trap.message)).toBeUndefined();
    } finally {
      await admin.dispose();
    }
  });

  test('ograničenje po IP-u: šesta poruka u satu dobija 429', async () => {
    const ip = uniqueIp();
    for (let i = 0; i < 5; i += 1) {
      const res = await postContact(ip, validBody());
      expect(res.status()).toBe(204);
    }
    const sixth = await postContact(ip, validBody());
    expect(sixth.status()).toBe(429);

    // druga adresa nije pogođena
    const other = await postContact(uniqueIp(), validBody());
    expect(other.status()).toBe(204);
  });

  test('nevalidno telo vraća 400', async () => {
    const ip = uniqueIp();
    expect((await postContact(ip, validBody({ message: 'kratko' }))).status()).toBe(400);
    expect((await postContact(ip, validBody({ email: 'nije-email' }))).status()).toBe(400);
    expect((await postContact(ip, validBody({ name: 'x'.repeat(101) }))).status()).toBe(400);
  });
});

test.describe('admin poruke: autorizacija', () => {
  test('ne-admin dobija 403, anonimac 401', async ({ user }) => {
    const ip = uniqueIp();
    const body = validBody();
    expect((await postContact(ip, body)).status()).toBe(204);
    const admin = await ApiClient.as(adminCredentials());
    let id: string;
    try {
      await expect.poll(async () => (await findByMessage(admin, body.message))?.id).toBeTruthy();
      id = (await findByMessage(admin, body.message))!.id;
    } finally {
      await admin.dispose();
    }

    const regular = await ApiClient.as(user);
    try {
      expect((await regular.auth.get('admin/contact-messages')).status()).toBe(403);
      expect((await regular.auth.get('admin/contact-messages/count?status=NEW')).status()).toBe(403);
      expect((await regular.auth.get(`admin/contact-messages/${id}`)).status()).toBe(403);
      const patch = await regular.auth.patch(`admin/contact-messages/${id}`, {
        data: { status: 'ANSWERED' },
      });
      expect(patch.status()).toBe(403);
    } finally {
      await regular.dispose();
    }

    const anonymous = await ApiClient.anonymous();
    try {
      expect((await anonymous.auth.get('admin/contact-messages')).status()).toBe(401);
    } finally {
      await anonymous.dispose();
    }
  });
});

test.describe('admin poruke: API', () => {
  test('lista, filter i prelaz statusa postavljaju answeredAt/answeredBy', async () => {
    const body = validBody();
    expect((await postContact(uniqueIp(), body)).status()).toBe(204);
    const admin = await ApiClient.as(adminCredentials());
    try {
      await expect.poll(async () => (await findByMessage(admin, body.message, 'NEW'))?.id).toBeTruthy();
      const created = (await findByMessage(admin, body.message, 'NEW'))!;
      expect(created.answeredAt).toBeNull();

      const detail = await admin.auth.get(`admin/contact-messages/${created.id}`);
      expect(detail.status()).toBe(200);
      expect(((await detail.json()) as ContactMessage).message).toBe(body.message);

      const patch = await admin.auth.patch(`admin/contact-messages/${created.id}`, {
        data: { status: 'ANSWERED', adminNote: 'Odgovoreno telefonom' },
      });
      expect(patch.status()).toBe(200);
      const updated = (await patch.json()) as ContactMessage;
      expect(updated.status).toBe('ANSWERED');
      expect(updated.adminNote).toBe('Odgovoreno telefonom');
      expect(updated.answeredAt).not.toBeNull();
      expect(updated.answeredBy).toBeTruthy();
      expect(updated.answeredBy).not.toContain('@');

      expect(await findByMessage(admin, body.message, 'NEW')).toBeUndefined();
      expect((await findByMessage(admin, body.message, 'ANSWERED'))?.id).toBe(created.id);

      const missing = await admin.auth.get('admin/contact-messages/00000000-0000-0000-0000-000000000000');
      expect(missing.status()).toBe(404);
    } finally {
      await admin.dispose();
    }
  });
});

test.describe('admin poruke: dashboard', () => {
  test('admin filtrira listu, otvara detalj, čuva belešku, označava odgovoreno i arhivira', async ({
    page,
    loginAs,
  }) => {
    const body = validBody();
    expect((await postContact(uniqueIp(), body)).status()).toBe(204);

    await loginAs(adminCredentials());
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: /Messages/ })).toBeVisible();
    await page.getByRole('link', { name: /Messages/ }).click();
    await page.waitForURL('**/dashboard/contact-messages');

    const row = page.getByTestId('contact-message-row').filter({ hasText: body.message });
    await expect(row).toBeVisible();
    await row.getByRole('link', { name: body.name }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Message' })).toBeVisible();
    await expect(page.getByText(body.message, { exact: true })).toBeVisible();

    await page.getByLabel('Note').fill('Beleška admina');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('button', { name: 'Save note' })).toBeDisabled();

    await page.getByRole('button', { name: 'Mark as answered' }).click();
    await expect(page.getByRole('button', { name: 'Mark as answered' })).toBeDisabled();
    await expect(page.getByText('Answered by (ID)')).toBeVisible();

    await page.getByRole('link', { name: '← Back to messages' }).click();
    // podrazumevani filter je „Unanswered“ — poruka više nije tu
    await expect(page.getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible();
    await expect(page.getByTestId('contact-message-row').filter({ hasText: body.message })).toHaveCount(0);

    await page.getByLabel('Status').selectOption('ANSWERED');
    const answeredRow = page.getByTestId('contact-message-row').filter({ hasText: body.message });
    await expect(answeredRow).toBeVisible();
    await answeredRow.getByRole('link', { name: body.name }).click();

    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('button', { name: 'Archive' })).toBeDisabled();
    await page.getByRole('link', { name: '← Back to messages' }).click();
    await page.getByLabel('Status').selectOption('ARCHIVED');
    await expect(
      page.getByTestId('contact-message-row').filter({ hasText: body.message }),
    ).toBeVisible();
  });

  test('običan korisnik ne vidi stavku „Messages“ i ne dobija listu', async ({ page, loginAs, user }) => {
    await loginAs(user);
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: /Messages/ })).toHaveCount(0);
  });
});

test.describe('navigacija ka kontakt formi', () => {
  test('@smoke Footer prikazuje „Contact“ i vodi na /contact', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'Help' })).toHaveCount(0);
    await footer.getByRole('link', { name: 'Contact' }).click();
    await page.waitForURL('**/contact');
    await expect(page.getByLabel('Message')).toBeVisible();
  });

  for (const path of ['/privacy', '/terms']) {
    test(`@smoke ${path} vodi na kontakt formu i ne prikazuje email adresu`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
      await page.getByRole('link', { name: 'Send us a message through the contact form' }).click();
      await page.waitForURL('**/contact');
      await expect(page.getByLabel('Message')).toBeVisible();
    });
  }
});
