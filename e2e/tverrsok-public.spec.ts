import { test, expect } from '@playwright/test';

test.describe('Offentlig tverrsøk', () => {
  test('utlogget besøkende når /dashboard/sok uten innlogging', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('Formbricks') || text.includes('web.umd.cjs') || text.includes('ORB')) {
        consoleErrors.push(text);
      }
    });

    const res = await page.goto('/dashboard/sok');
    expect(res?.status()).toBeLessThan(500);
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByLabel('Søk på tvers')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('/sok redirecter til /dashboard/sok', async ({ page }) => {
    await page.goto('/sok');
    await expect(page).toHaveURL(/\/dashboard\/sok/);
    await expect(page).not.toHaveURL(/auth\/login/);
  });
});