import { test, expect } from '@playwright/test';

test.describe('Offentlig sammenligning', () => {
  test('redirect /sammenlign og utlogget tilgang uten innloggingsvegg', async ({ page }) => {
    const res = await page.goto('/sammenlign');
    expect(res?.status()).toBeLessThan(500);
    await expect(page).toHaveURL(/\/dashboard\/sammenlign/);
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByRole('heading', { name: /^Sammenlign$/i })).toBeVisible();
  });

  test('delbar URL for partier og politikere uten konsollfeil', async ({ page }) => {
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

    await page.goto('/dashboard/sammenlign?mode=partier&ids=A,H');
    await expect(page.getByTestId('sammenlign-root')).toBeVisible();
    await expect(page.getByText('Enighet i felles voteringer')).toBeVisible({ timeout: 150_000 });

    await page.goto('/dashboard/sammenlign?mode=politikere&ids=GEIRAJ,JGS');
    await expect(page.getByTestId('sammenlign-root')).toBeVisible();
    await expect(page.getByText('Enighet i felles voteringer')).toBeVisible({ timeout: 150_000 });

    await page.waitForTimeout(800);
    expect(consoleErrors).toEqual([]);
  });
});