import { test, expect } from '@playwright/test';

async function openKontaktModal(page: import('@playwright/test').Page) {
  await page.goto('/dashboard/saker', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const sidebarNav = page.getByRole('navigation', { name: 'Dashbordmeny' }).first();
  await sidebarNav.getByRole('button', { name: 'Kontakt oss' }).click();
  await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toBeVisible();
}

test.describe('Kontakt oss-modal', () => {
  test.setTimeout(120_000);
  test('sidebar-knapp åpner modal i lys og mørk modus', async ({ page }) => {
    await openKontaktModal(page);
    await expect(page.getByLabel('Navn')).toBeVisible();
    await expect(page.getByLabel('Melding')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toHaveCount(0);
  });

  test('validerer for kort melding', async ({ page }) => {
    await openKontaktModal(page);
    await page.getByLabel('Navn').fill('Test Bruker');
    await page.getByLabel('E-post').fill('test@example.com');
    await page.getByLabel('Melding').fill('kort');
    await page.getByRole('button', { name: 'Send melding' }).click();
    const validationMessage = await page.getByLabel('Melding').evaluate(
      (element: HTMLTextAreaElement) => element.validationMessage,
    );
    expect(validationMessage.length).toBeGreaterThan(0);
  });
});