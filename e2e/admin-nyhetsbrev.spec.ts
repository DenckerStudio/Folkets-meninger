import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/admin-nyhetsbrev';

test.describe('fm-admin Nyhetsbrev', () => {
  test('remove, add and approve flow @390px', async ({ page }) => {
    test.skip(
      process.env.FM_ADMIN_NYHETSBREV_E2E !== '1',
      'Krever FM_ADMIN_NYHETSBREV_E2E=1 (CI fm-admin).',
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    const root = page.getByTestId('nyhetsbrev-admin');
    await expect(root).toBeVisible();
    await page.screenshot({
      path: '/opt/cursor/artifacts/nyhetsbrev-admin-390px.png',
      fullPage: true,
    });

    await expect(page.getByTestId('nyhetsbrev-block-blogg')).toBeVisible();
    await expect(page.getByTestId('nyhetsbrev-block-stortinget')).toHaveCount(0);
    const preview = page.getByTestId('nyhetsbrev-email-preview');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('Ukens blogginnlegg');
    await expect(preview).not.toContainText('Viktige saker og voteringer på Stortinget');
    await page.getByRole('button', { name: 'Fjern' }).first().click();
    await page.getByPlaceholder('Søk …').fill('e2e');
    await page.getByRole('button', { name: 'Søk' }).click();
    await page.getByRole('button', { name: 'Legg til' }).click();

    await page.getByRole('button', { name: 'Lagre utkast' }).click();
    await page.getByTestId('nyhetsbrev-godkjenn').click();
    await expect(page.getByTestId('nyhetsbrev-late-confirm')).toBeVisible();
    await page.getByRole('button', { name: 'Bekreft planlagt sending' }).click();
  });

  test('desktop layout', async ({ page }) => {
    test.skip(
      process.env.FM_ADMIN_NYHETSBREV_E2E !== '1',
      'Krever FM_ADMIN_NYHETSBREV_E2E=1 (CI fm-admin).',
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(E2E_PATH);
    await expect(page.getByTestId('nyhetsbrev-admin')).toBeVisible();
    await page.screenshot({
      path: '/opt/cursor/artifacts/nyhetsbrev-admin-desktop.png',
      fullPage: true,
    });
    await expect(page.getByTestId('nyhetsbrev-history')).toBeVisible();
    await expect(page.getByTestId('nyhetsbrev-send-plan')).toBeVisible();
    await expect(page.getByTestId('nyhetsbrev-source-warnings')).toBeVisible();
    await expect(page.getByTestId('nyhetsbrev-email-preview')).toBeVisible();
    await expect(page.getByTestId('nyhetsbrev-block-stortinget')).toHaveCount(0);
  });

  test('reject clears late confirm and keeps message', async ({ page }) => {
    test.skip(
      process.env.FM_ADMIN_NYHETSBREV_E2E !== '1',
      'Krever FM_ADMIN_NYHETSBREV_E2E=1 (CI fm-admin).',
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    await expect(page.getByTestId('nyhetsbrev-admin')).toBeVisible();
    await page.getByTestId('nyhetsbrev-godkjenn').click();
    await expect(page.getByTestId('nyhetsbrev-late-confirm')).toBeVisible();
    await page.getByTestId('nyhetsbrev-avvis').click();
    await expect(page.getByTestId('nyhetsbrev-late-confirm')).toHaveCount(0);
    await expect(page.getByText('Utkast avvist.')).toBeVisible();
  });
});