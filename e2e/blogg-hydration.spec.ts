import { test, expect } from '@playwright/test';

const HYDRATION_ERROR = /hydration|did not match|Minified React error #418/i;

function trackHydrationErrors(page: import('@playwright/test').Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (HYDRATION_ERROR.test(text)) {
      errors.push(text);
    }
  });
  page.on('pageerror', (err) => {
    if (HYDRATION_ERROR.test(err.message)) {
      errors.push(err.message);
    }
  });
  return errors;
}

test.describe('Blogg hydrering', () => {
  test.setTimeout(120_000);

  test('ingen hydreringsfeil i lys og mørk, mobil og desktop', async ({ page }) => {
    const errors = trackHydrationErrors(page);
    const viewports = [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ] as const;

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.goto('/blogg', { waitUntil: 'domcontentloaded', timeout: 90_000 });
        await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 });
        await expect(page).toHaveURL(/\/blogg\/?$/);
        await expect(page.locator('html')).toHaveAttribute('data-site-chrome-variant', 'app');
        const appHeader = page.locator('header[data-site-chrome="true"][data-site-chrome-variant="app"]');
        await expect(appHeader).toHaveCount(1);
        await expect(appHeader).toBeVisible();
        await expect(page.locator('header[data-site-chrome-variant="landing"]')).toHaveCount(0);
        if (viewport.width >= 1024) {
          await expect(page.getByRole('complementary', { name: 'Dashbordsidemeny' })).toBeVisible();
        }
        if (colorScheme === 'dark') {
          await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/);
        } else {
          await expect(page.locator('html')).not.toHaveClass(/(^|\s)dark(\s|$)/);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/blogg$/);
      }
    }

    expect(errors, errors.join('\n---\n')).toEqual([]);
  });
});