import { test, expect } from '@playwright/test';

test.describe('Folkets forside', () => {
  test('desktop: seksjoner og snarveier', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        cspErrors.push(text);
      }
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Siste voteringer' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Folkets meninger nå' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aktive avstemninger' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    await expect(page.getByRole('link', { name: /Saker/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Politikere/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Sammenlign partier/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Valgomat/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Blogg og analyser/i })).toBeVisible();

    await page.getByRole('link', { name: /Alle avstemninger/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/avstemninger/);

    await page.goto('/');
    await page.getByRole('link', { name: /Se alle meninger/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/folkets-meninger/);

    await page.waitForTimeout(800);
    expect(cspErrors).toEqual([]);
  });

  test('mobil: hovedseksjoner uten horisontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth > doc.clientWidth + 2;
    });
    expect(overflow).toBe(false);
  });
});