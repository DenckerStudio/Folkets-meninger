import { test, expect } from '@playwright/test';

async function openKontaktModal(page: import('@playwright/test').Page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/dashboard/saker', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const sidebarNav = page.getByRole('navigation', { name: 'Dashbordmeny' }).first();
  await expect(sidebarNav.getByRole('button', { name: 'Kontakt oss' })).toBeVisible({ timeout: 30_000 });
  await sidebarNav.getByRole('button', { name: 'Kontakt oss' }).click();
  await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toBeVisible();
}

test.describe('Kontakt oss-modal', () => {
  test.setTimeout(120_000);

  test('mobilmeny på forsiden åpner modal (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const openMenu = page.getByRole('navigation', { name: 'Hovednavigasjon' }).getByRole('button', {
      name: 'Åpne meny',
    });
    await expect(openMenu).toBeVisible({ timeout: 30_000 });
    await openMenu.click();
    const menu = page.getByRole('dialog', { name: 'Mobilmeny' });
    await expect(menu).toBeVisible({ timeout: 15_000 });
    await menu.getByRole('button', { name: 'Kontakt oss' }).click();
    await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toBeVisible();
    await expect(menu).toHaveCount(0);
  });

  test('mobilmeny på dashbord åpner modal (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard/saker', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    const openMenu = page.getByRole('navigation', { name: 'Hovednavigasjon' }).getByRole('button', {
      name: 'Åpne meny',
    });
    await expect(openMenu).toBeVisible({ timeout: 30_000 });
    await openMenu.click();
    const menu = page.getByRole('dialog', { name: 'Hovedmeny' });
    await expect(menu).toBeVisible({ timeout: 15_000 });
    await menu.getByRole('button', { name: 'Kontakt oss' }).click();
    await expect(page.getByRole('dialog', { name: 'Kontakt oss' })).toBeVisible();
    await expect(menu).toHaveCount(0);
  });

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