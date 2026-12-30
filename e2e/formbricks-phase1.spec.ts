import { test, expect } from '@playwright/test';

const formbricksStorageKeys = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.toLowerCase().startsWith('formbricks') || key.toLowerCase().startsWith('fb-')) {
        keys.push(key);
      }
    }
    return keys;
  });

test.describe('Formbricks fase 1', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    test.skip(
      process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E !== '1',
      'Krever NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E=1',
    );
    await page.addInitScript(() => {
      window.localStorage.removeItem('fm-formbricks-feedback-consent');
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key?.startsWith('fm-formbricks-')) keys.push(key);
      }
      for (const key of keys) window.localStorage.removeItem(key);
    });
  });

  test('ingen Formbricks-lagring før samtykke', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/formbricks-e2e');
    await expect(page.getByTestId('formbricks-consent-banner')).toBeVisible();
    await page.screenshot({
      path: '/opt/cursor/artifacts/formbricks-consent-390px.png',
      fullPage: true,
    });
    expect(await formbricksStorageKeys(page)).toEqual([]);
    await expect(page.getByTestId('formbricks-blog-feedback')).toHaveCount(0);
  });

  test('blogg- og søkblokker etter samtykke @desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/formbricks-e2e');
    await page.getByRole('button', { name: 'Ja, det går fint' }).click();
    await expect(page.getByTestId('formbricks-consent-banner')).toHaveCount(0);
    await expect(page.getByTestId('formbricks-blog-feedback')).toBeVisible();
    await expect(page.getByTestId('formbricks-search-feedback')).toBeVisible();
    await page.screenshot({
      path: '/opt/cursor/artifacts/formbricks-consent-desktop.png',
      fullPage: true,
    });
    await page.locator('[data-testid="formbricks-blog-feedback"]').screenshot({
      path: '/opt/cursor/artifacts/formbricks-blog-block-desktop.png',
    });
    await page.locator('[data-testid="formbricks-search-feedback"]').screenshot({
      path: '/opt/cursor/artifacts/formbricks-search-block-desktop.png',
    });
  });

  test('blogg- og søkblokker etter samtykke @390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/formbricks-e2e');
    await page.getByRole('button', { name: 'Ja, det går fint' }).click();
    await expect(page.getByTestId('formbricks-blog-feedback')).toBeVisible();
    await expect(page.getByTestId('formbricks-search-feedback')).toBeVisible();
    await page.locator('[data-testid="formbricks-blog-feedback"]').screenshot({
      path: '/opt/cursor/artifacts/formbricks-blog-block-390px.png',
    });
    await page.locator('[data-testid="formbricks-search-feedback"]').screenshot({
      path: '/opt/cursor/artifacts/formbricks-search-block-390px.png',
    });
  });

  test('/embed laster ikke tilbakemeldingsbanner', async ({ page }) => {
    await page.goto('/embed/00000000-0000-0000-0000-000000000000');
    await expect(page.getByTestId('formbricks-consent-banner')).toHaveCount(0);
    expect(await formbricksStorageKeys(page)).toEqual([]);
  });

  test('tilbakekalling av samtykke fjerner Formbricks-lagring', async ({ page }) => {
    await page.goto('/formbricks-e2e');
    await page.getByRole('button', { name: 'Ja, det går fint' }).click();
    await page.evaluate(() => {
      window.localStorage.setItem('formbricks-test-key', '1');
    });
    expect(await formbricksStorageKeys(page)).toContain('formbricks-test-key');
    await page.goto('/personvern#tilbakemeldingsundersokelser');
    await page.getByTestId('personvern-formbricks-consent').scrollIntoViewIfNeeded();
    await Promise.all([
      page.waitForLoadState('load'),
      page.getByTestId('formbricks-consent-controls').getByRole('button', { name: 'Av' }).click(),
    ]);
    expect(await formbricksStorageKeys(page)).toEqual([]);
    await expect(page.locator('#formbricks-modal')).toHaveCount(0);
  });

  test('personvernsseksjon og samtykkevalg', async ({ page }) => {
    await page.goto('/personvern#tilbakemeldingsundersokelser');
    await expect(page.getByTestId('personvern-formbricks')).toContainText('Formbricks');
    await expect(page.getByTestId('personvern-formbricks-consent')).toBeVisible();
    await expect(page.getByTestId('personvern-formbricks')).toContainText('934 538 498');
    await page.locator('[data-testid="personvern-formbricks"]').screenshot({
      path: '/opt/cursor/artifacts/formbricks-privacy-section.png',
    });
  });
});