import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/formbricks';

test.describe('Formbricks admin-panel', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_FORMBRICKS_E2E !== '1',
      'Krever FM_FORMBRICKS_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('desktop: liste, detaljer, status og utkast', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH);
    await expect(page.getByRole('button', { name: 'Hva savner du på forsiden?' })).toBeVisible();

    await page.getByRole('button', { name: 'Hva savner du på forsiden?' }).click();
    await expect(page.getByText('Svar i perioden')).toBeVisible();
    await expect(page.getByText('Fordeling per spørsmål')).toBeVisible();

    await page.getByRole('button', { name: '7 dager' }).click();
    await expect(page.getByText('Svar i perioden')).toBeVisible();

    await page.getByRole('button', { name: 'Oppsummer temaer' }).click();
    await expect(page.getByText('Bloggutkast').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Tilbake til liste' }).click();
    await expect(page.getByRole('button', { name: 'Nytt utkast' })).toBeVisible();
  });

  test('mobil: opprette undersøkelsesutkast (mock)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    await page.getByRole('button', { name: 'Nytt utkast' }).click();
    await page.getByLabel('Navn').fill('E2E testundersøkelse');
    await page.getByRole('button', { name: 'Opprett utkast i Formbricks' }).click();
    await expect(page.getByRole('button', { name: 'Nytt utkast' })).toBeVisible();
  });

  test('mobil: endre status med bekreftelse', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    await page.getByRole('button', { name: 'Hva savner du på forsiden?' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByText('Status:')).toBeVisible();
  });
});