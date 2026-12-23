import { test, expect } from '@playwright/test';

test.describe('PR-pakke 3 — offentlig valgomat og søk', () => {
  test('utlogget besøkende når /dashboard/valgomat uten innlogging', async ({ page }) => {
    await page.goto('/dashboard/valgomat');
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByRole('heading', { name: 'Valgomat', level: 1 })).toBeVisible();
  });

  test('forsiden har søkeinngang i headeren', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Åpne søk' })).toBeVisible();
    await page.getByRole('button', { name: 'Åpne søk' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Søk', level: 2 })).toBeVisible();
  });
});