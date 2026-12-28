import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/publiseringsstudio-flow';

test.describe('Publiseringsstudio 2B flyt (uten iframe)', () => {
  test('genererer ukentlig utkast, mock Postiz og kortlenke', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_FLOW !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_FLOW=1 (CI fm-admin).',
    );

    await page.goto(E2E_PATH);
    await expect(page.getByTestId('publiseringsstudio-flow-e2e')).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);

    await page.getByRole('button', { name: 'Generer ukens utkast' }).click();
    await expect(page.getByTestId('weekly-nl-html-preview')).toBeVisible();
    await expect(page.getByTestId('weekly-nl-status')).toContainText('generert');

    await page.getByRole('button', { name: 'Lagre som utkast' }).click();
    await expect(page.getByTestId('weekly-nl-status')).toContainText('Lagret');

    await page.getByTestId('flow-postiz-send').click();
    await expect(page.getByTestId('flow-postiz-status')).toContainText('Postiz');

    await page.getByTestId('publiseringsstudio-short-link').click();
    await expect(page.getByTestId('publiseringsstudio-short-link')).toContainText('kopiert');
  });
});