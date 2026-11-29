// E2E · Politika privatnosti: biznis vidi ime i kontakt email klijenta (epic 158)
//
// Read-only: samo otvara javnu stranicu /privacy na oba jezika.

import { expect, test } from '../../fixtures/auth';

test.describe('politika privatnosti — šta vidi biznis', () => {
  test('@smoke EN: sekcija navodi da biznis vidi ime i kontakt email, a partner ne dobija email', async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('lang', 'en'));
    await page.goto('/privacy');

    await expect(page.getByRole('heading', { name: 'What the business sees' })).toBeVisible();
    await expect(page.getByText(/owner and staff of the business/)).toContainText(
      'can see your name and contact email with that reservation',
    );
    await expect(page.getByText(/in reservation emails/)).toBeVisible();
    await expect(page.getByText(/guest email you enter on a partner website/)).toBeVisible();
    await expect(page.getByText(/which still does not get your email address/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What partners receive' })).toBeVisible();
  });

  test('@smoke SR: sekcija „Šta vidi biznis“ navodi ime i kontakt email', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('lang', 'sr'));
    await page.goto('/privacy');

    await expect(page.getByRole('heading', { name: 'Šta vidi biznis' })).toBeVisible();
    await expect(page.getByText(/vlasnik i zaposleni biznisa/)).toContainText(
      'vide vaše ime i prezime i kontakt email uz tu rezervaciju',
    );
    await expect(page.getByText(/u mejlovima o rezervaciji/)).toBeVisible();
    await expect(page.getByText(/guest email koji unesete na partnerskom sajtu/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Šta dobijaju partneri' })).toBeVisible();
  });
});
