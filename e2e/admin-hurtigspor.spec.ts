import { test, expect } from '@playwright/test';

test.describe('fm-admin hurtigspor @390x844', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('viser skygge-modus og deaktiverte publiseringsknapper', async ({ page }) => {
    test.skip(process.env.FM_ADMIN_HURTIGSPOR_E2E !== '1', 'Krever FM_ADMIN_HURTIGSPOR_E2E=1');

    await page.goto('/e2e/admin-hurtigspor');
    await expect(page.getByTestId('hurtigspor-page')).toBeVisible();
    await expect(page.getByTestId('hurtigspor-settings')).toBeVisible();
    await expect(page.getByTestId('hurtigspor-item-held')).toBeVisible();
    await expect(page.getByTestId('hurtigspor-stop')).toBeDisabled();
    await expect(page.getByTestId('hurtigspor-publish-now')).toBeDisabled();

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });
});