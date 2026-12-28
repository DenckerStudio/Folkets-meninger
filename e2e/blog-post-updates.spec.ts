import { test, expect } from '@playwright/test';

test.describe('Blogg live-oppdateringer', () => {
  test.skip(
    process.env.FM_BLOG_UPDATES_E2E_PAGE !== '1',
    'Krever FM_BLOG_UPDATES_E2E_PAGE=1 (CI Playwright smoke).',
  );

  test('viser nyeste oppdatering øverst og ikke skjult utkast', async ({ page }) => {
    await page.goto('/blogg-e2e', { waitUntil: 'domcontentloaded' });

    const body = page.getByTestId('blog-updates-e2e-body');
    await expect(body.getByRole('heading', { level: 2 }).first()).toContainText(
      'Dette har skjedd siden sist',
    );

    const text = await body.innerText();
    const nyesteIdx = text.indexOf('Nyeste synlige oppdatering');
    const eldreIdx = text.indexOf('Eldre synlig oppdatering');
    expect(nyesteIdx).toBeGreaterThanOrEqual(0);
    expect(eldreIdx).toBeGreaterThanOrEqual(0);
    expect(nyesteIdx).toBeLessThan(eldreIdx);

    await expect(body).not.toContainText('Skjult utkast-tekst-e2e-må-ikke-vises');
    await expect(body).toContainText('Kilder');
    await expect(body.getByRole('link', { name: 'Stortinget' })).toBeVisible();
  });
});