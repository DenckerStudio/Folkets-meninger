import { test, expect } from '@playwright/test';

test.describe('Rybbit analytics documentation', () => {
  test('personvernerklæringen beskriver Rybbit og maskert session replay', async ({ page }) => {
    await page.goto('/personvern');
    await expect(page.getByRole('heading', { name: 'Rybbit-analyse og maskert session replay' })).toBeVisible();
    const rybbitBlock = page
      .getByRole('heading', { name: 'Rybbit-analyse og maskert session replay' })
      .locator('..');
    await expect(rybbitBlock).toContainText('Vi bruker self-hostet Rybbit-analyse på server hos oss i Norge');
    await expect(rybbitBlock).toContainText('session replay');
    await expect(rybbitBlock).toContainText('masker');
  });
});