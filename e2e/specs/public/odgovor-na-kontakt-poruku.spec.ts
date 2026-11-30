// E2E · Odgovor na kontakt poruku iz admin panela (epic 130)
//
// Admin odgovara iz panela, auth-service šalje mejl pošiljaocu preko noreply
// naloga. Proverava se mejl u Mailpit-u (From, bez Reply-To/CC/BCC i bez
// adminovih podataka), prelaz u ANSWERED, istorija u panelu i 403 za ne-admina.
// Slanje na SMTP koji ne radi ne može da se izazove kroz API, pa je FAILED
// tok pokriven samo na nivou FE (odgovor BE-a je presretnut).

import type { APIResponse } from '@playwright/test';
import { expect, test } from '../../fixtures/auth';
import { env } from '../../env';
import { adminCredentials, ApiClient, uniqueName } from '../../fixtures/api';
import { waitForEmailMatching } from '../../fixtures/mailpit';

interface ContactMessage {
  id: string;
  message: string;
  status: 'NEW' | 'ANSWERED' | 'ARCHIVED';
  answeredAt: string | null;
  answeredBy: string | null;
}

interface ContactReply {
  id: string;
  body: string;
  sentAt: string;
  deliveryStatus: 'SENT' | 'FAILED';
  error: string | null;
}

let ipCounter = 0;
function uniqueIp(): string {
  ipCounter += 1;
  const a = Math.floor(Math.random() * 250) + 1;
  const b = (Date.now() + ipCounter) % 250;
  return `203.0.${a}.${b + 1}`;
}

function senderEmail(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.reserva.test`;
}

async function postContact(data: Record<string, unknown>): Promise<APIResponse> {
  const api = await ApiClient.anonymous();
  try {
    return await api.auth.post('contact', {
      data,
      headers: { 'X-Forwarded-For': uniqueIp() },
    });
  } finally {
    await api.dispose();
  }
}

/** Šalje poruku preko javne forme i vraća je onako kako je admin vidi. */
async function createMessage(language: 'sr' | 'en' = 'en') {
  const data = {
    name: uniqueName('Posiljalac'),
    email: senderEmail(),
    category: 'GENERAL',
    message: `Poruka za odgovor ${uniqueName('tekst')}`,
    honeypot: '',
    language,
  };
  const res = await postContact(data);
  expect(res.status()).toBe(204);
  const admin = await ApiClient.as(adminCredentials());
  try {
    let found: ContactMessage | undefined;
    await expect
      .poll(async () => {
        const list = await admin.auth.get('admin/contact-messages', {
          params: { page: 0, size: 100 },
        });
        found = ((await list.json()) as { content: ContactMessage[] }).content.find(
          (m) => m.message === data.message,
        );
        return found?.id;
      })
      .toBeTruthy();
    return { ...data, id: found!.id };
  } finally {
    await admin.dispose();
  }
}

test.describe('odgovor na kontakt poruku: API i mejl', () => {
  test('odgovor stiže pošiljaocu sa noreply From, bez adminovih podataka, a poruka postaje ANSWERED', async () => {
    const msg = await createMessage('en');
    const replyText = `Odgovor admina ${uniqueName('tekst')}`;
    const admin = await ApiClient.as(adminCredentials());
    try {
      const res = await admin.auth.post(`admin/contact-messages/${msg.id}/replies`, {
        data: { body: replyText },
      });
      expect(res.status()).toBe(201);
      const reply = (await res.json()) as ContactReply;
      expect(reply.deliveryStatus).toBe('SENT');
      expect(reply.error).toBeNull();

      const mail = await waitForEmailMatching(msg.email, (m) =>
        (m.Text || m.HTML).includes(replyText),
      );

      // Zaglavlja: noreply From, bez Reply-To/CC/BCC
      expect(mail.To.map((a) => a.Address)).toEqual([msg.email]);
      expect(mail.From.Address).not.toBe(env.adminEmail);
      expect(mail.From.Address.toLowerCase()).toContain('noreply');
      expect(mail.ReplyTo ?? []).toHaveLength(0);
      expect(mail.Cc ?? []).toHaveLength(0);
      expect(mail.Bcc ?? []).toHaveLength(0);
      expect(mail.Subject.startsWith('Re:')).toBe(true);

      // Telo: odgovor, citat originala, link na /contact, potpis „Reserva tim“
      const content = `${mail.Text}\n${mail.HTML}`;
      expect(content).toContain(replyText);
      expect(content).toContain(msg.message);
      expect(content).toContain('/contact');
      expect(content).toContain('Reserva');

      // Adminovi lični podaci se nigde ne pojavljuju
      const adminLocal = env.adminEmail.split('@')[0]!;
      expect(content).not.toContain(env.adminEmail);
      expect(content).not.toContain(adminLocal);
      expect(JSON.stringify([mail.From, mail.To, mail.ReplyTo, mail.Cc, mail.Bcc])).not.toContain(
        adminLocal,
      );

      // Prelaz statusa posle uspešnog slanja
      const detail = await admin.auth.get(`admin/contact-messages/${msg.id}`);
      const stored = (await detail.json()) as ContactMessage;
      expect(stored.status).toBe('ANSWERED');
      expect(stored.answeredAt).not.toBeNull();
      expect(stored.answeredBy).toBeTruthy();

      // Istorija sadrži poslati odgovor
      const history = await admin.auth.get(`admin/contact-messages/${msg.id}/replies`);
      expect(history.status()).toBe(200);
      const replies = (await history.json()) as ContactReply[];
      expect(replies).toHaveLength(1);
      expect(replies[0]).toMatchObject({ body: replyText, deliveryStatus: 'SENT' });
    } finally {
      await admin.dispose();
    }
  });

  test('mejl je na srpskom kad poruka nosi language=sr', async () => {
    const msg = await createMessage('sr');
    const replyText = `Odgovor ${uniqueName('tekst')}`;
    const admin = await ApiClient.as(adminCredentials());
    try {
      const res = await admin.auth.post(`admin/contact-messages/${msg.id}/replies`, {
        data: { body: replyText },
      });
      expect(res.status()).toBe(201);
      const mail = await waitForEmailMatching(msg.email, (m) =>
        (m.Text || m.HTML).includes(replyText),
      );
      expect(`${mail.Text}\n${mail.HTML}`).toContain('Reserva tim');
    } finally {
      await admin.dispose();
    }
  });

  test('nevalidno telo i nepostojeća poruka', async () => {
    const msg = await createMessage();
    const admin = await ApiClient.as(adminCredentials());
    try {
      const blank = await admin.auth.post(`admin/contact-messages/${msg.id}/replies`, {
        data: { body: '   ' },
      });
      expect(blank.status()).toBe(400);
      const missing = await admin.auth.post(
        'admin/contact-messages/00000000-0000-0000-0000-000000000000/replies',
        { data: { body: 'Tekst' } },
      );
      expect(missing.status()).toBe(404);
      const detail = await admin.auth.get(`admin/contact-messages/${msg.id}`);
      expect(((await detail.json()) as ContactMessage).status).toBe('NEW');
    } finally {
      await admin.dispose();
    }
  });

  test('nepodržan language vraća 400', async () => {
    const res = await postContact({
      name: uniqueName('Posiljalac'),
      email: senderEmail(),
      category: 'GENERAL',
      message: `Poruka ${uniqueName('tekst')}`,
      honeypot: '',
      language: 'de',
    });
    expect(res.status()).toBe(400);
  });

  test('ne-admin dobija 403, anonimac 401', async ({ user }) => {
    const msg = await createMessage();
    const regular = await ApiClient.as(user);
    try {
      const post = await regular.auth.post(`admin/contact-messages/${msg.id}/replies`, {
        data: { body: 'Pokušaj' },
      });
      expect(post.status()).toBe(403);
      expect((await regular.auth.get(`admin/contact-messages/${msg.id}/replies`)).status()).toBe(
        403,
      );
    } finally {
      await regular.dispose();
    }
    const anonymous = await ApiClient.anonymous();
    try {
      const post = await anonymous.auth.post(`admin/contact-messages/${msg.id}/replies`, {
        data: { body: 'Pokušaj' },
      });
      expect(post.status()).toBe(401);
    } finally {
      await anonymous.dispose();
    }
    // poruka je ostala netaknuta
    const admin = await ApiClient.as(adminCredentials());
    try {
      const detail = await admin.auth.get(`admin/contact-messages/${msg.id}`);
      expect(((await detail.json()) as ContactMessage).status).toBe('NEW');
    } finally {
      await admin.dispose();
    }
  });
});

test.describe('odgovor na kontakt poruku: admin panel', () => {
  test('admin šalje odgovor iz detalja, vidi ga u istoriji i poruka postaje Answered', async ({
    page,
    loginAs,
  }) => {
    const msg = await createMessage('en');
    const replyText = `Odgovor iz panela ${uniqueName('tekst')}`;

    await loginAs(adminCredentials());
    await page.goto(`/dashboard/contact-messages/${msg.id}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Message' })).toBeVisible();
    await expect(page.getByText('No replies sent yet.')).toBeVisible();

    await page.getByLabel('Reply', { exact: true }).fill(replyText);
    await page.getByRole('button', { name: 'Send reply' }).click();

    const entry = page.getByTestId('contact-reply').filter({ hasText: replyText });
    await expect(entry).toBeVisible();
    await expect(entry.getByText('Sent', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Reply', { exact: true })).toHaveValue('');
    await expect(page.getByText('Answered by (ID)')).toBeVisible();

    const mail = await waitForEmailMatching(msg.email, (m) =>
      (m.Text || m.HTML).includes(replyText),
    );
    expect(mail.ReplyTo ?? []).toHaveLength(0);
    expect(mail.Cc ?? []).toHaveLength(0);
  });

  test('neuspela isporuka: tekst ostaje, greška je vidljiva i može da se pošalje ponovo', async ({
    page,
    loginAs,
  }) => {
    const msg = await createMessage('en');
    const replyText = `Odgovor koji pada ${uniqueName('tekst')}`;

    // Prvi POST je presretnut kao FAILED; ponovni POST ide pravom BE-u.
    let failedOnce = false;
    await page.route(/\/auth\/admin\/contact-messages\/[^/]+\/replies$/, async (route) => {
      if (route.request().method() !== 'POST' || failedOnce) return route.continue();
      failedOnce = true;
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: '11111111-1111-1111-1111-111111111111',
          body: replyText,
          sentAt: new Date().toISOString().replace('Z', ''),
          deliveryStatus: 'FAILED',
          error: 'SMTP nedostupan',
        }),
      });
    });

    await loginAs(adminCredentials());
    await page.goto(`/dashboard/contact-messages/${msg.id}`);
    await page.getByLabel('Reply', { exact: true }).fill(replyText);
    await page.getByRole('button', { name: 'Send reply' }).click();

    await expect(
      page.getByText('The reply was not delivered. Your text is kept, try again.'),
    ).toBeVisible();
    await expect(page.getByLabel('Reply', { exact: true })).toHaveValue(replyText);

    // Tekst je sačuvan u formi, pa se ponovno slanje radi direktno iz nje.
    await page.getByRole('button', { name: 'Send reply' }).click();
    const mail = await waitForEmailMatching(msg.email, (m) =>
      (m.Text || m.HTML).includes(replyText),
    );
    expect(mail.Subject.startsWith('Re:')).toBe(true);
    await expect(
      page
        .getByTestId('contact-reply')
        .filter({ hasText: replyText })
        .getByText('Sent', { exact: true }),
    ).toBeVisible();
  });
});
