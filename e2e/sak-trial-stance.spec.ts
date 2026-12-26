import { test, expect } from '@playwright/test';
const TRIAL_STANCE_STORAGE_KEY = 'fm.trial-stance.v1';
const SAK_WITH_VOTES = '200192';

test.describe('Sak prøvestemme uten innlogging', () => {
  test('lokal lagring, forhåndsvisning og innloggingslenke', async ({ page }) => {
    test.setTimeout(120_000);
    const res = await page.goto(`/dashboard/sak/${SAK_WITH_VOTES}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    test.skip(res?.status() === 404, `Sak ${SAK_WITH_VOTES} utilgjengelig`);

    const enig = page.getByRole('button', { name: 'Enig' });
    await expect(enig).toBeVisible({ timeout: 60_000 });
    await enig.click();

    await expect(page.locator('[data-trial-stance-preview]')).toBeVisible();
    await expect(page.getByText(/forhåndsvisning/i)).toBeVisible();

    const stored = await page.evaluate((key) => window.localStorage.getItem(key), TRIAL_STANCE_STORAGE_KEY);
    expect(stored).toBeTruthy();
    expect(stored).toContain('enig');

    const saveLink = page.locator('[data-save-trial-stance-cta]');
    await expect(saveLink).toBeVisible();
    const href = await saveLink.getAttribute('href');
    expect(href).toMatch(/auth\/login/);
    expect(href).toMatch(/lagreStemme=1/);

    await expect(page).not.toHaveURL(/auth\/login/);
  });

  test('innloggingsside har e-postkode og valgfri Google-knapp', async ({ page }) => {
    await page.goto('/auth/login?next=%2Fdashboard%2Fsak%2F1%3FlagreStemme%3D1');
    await expect(page.getByLabel('Jeg bekrefter at jeg er 16 år eller eldre')).toBeVisible();
    await expect(page.getByRole('button', { name: /Send 6-sifret kode/i })).toBeVisible();
    const google = page.locator('[data-google-oauth]');
    if (await google.count()) {
      await expect(google).toBeVisible();
    }
  });
});