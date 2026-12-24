import { test, expect } from '@playwright/test';

test.describe('Offentlig partikartet', () => {
  test('side laster uten innloggingsvegg og viser enighetskart', async ({ page }) => {
    test.setTimeout(180_000);

    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        consoleErrors.push(text);
        return;
      }
      if (/Failed to load resource|favicon/i.test(text)) return;
      consoleErrors.push(text);
    });

    await page.goto('/dashboard/partikartet');
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByRole('heading', { name: /^Partikartet$/i }).first()).toBeVisible();
    await expect(page.getByTestId('partikartet-root')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Enighetskart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Allianser og motpoler' })).toBeVisible();

    await expect(
      page.getByTestId('partikartet-matrix').or(page.getByTestId('partikartet-matrix-mobile')),
    ).toBeVisible({ timeout: 150_000 });

    await page.waitForTimeout(800);
    expect(consoleErrors).toEqual([]);
  });
});