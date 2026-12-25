import { test, expect, type Page } from '@playwright/test';
import { PREFERENCE_KEYS } from '../lib/preferences/keys';

const NYHETSBREV_PATH = '/nyhetsbrev';

async function setThemeMode(page: Page, mode: 'light' | 'dark') {
  await page.evaluate(
    ({ storageKey, mode: nextMode }) => {
      const prefs = { theme: nextMode, motion: 'system', sakTooltips: true };
      localStorage.setItem(storageKey, JSON.stringify(prefs));
      document.documentElement.classList.toggle('dark', nextMode === 'dark');
      document.documentElement.dataset.theme = nextMode;
    },
    { storageKey: PREFERENCE_KEYS.app.preferences, mode },
  );
}

test.describe('nyhetsbrev theme', () => {
  test('uses semantic tokens in light and dark mode', async ({ page }) => {
    await page.goto(NYHETSBREV_PATH);

    for (const mode of ['light', 'dark'] as const) {
      await setThemeMode(page, mode);
      await expect
        .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(mode === 'dark');

      await expect(page.getByRole('heading', { name: 'Hold deg oppdatert', level: 1 })).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'E-post' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Meld meg på' })).toBeVisible();

      const hardcodedHexClasses = await page.locator('main').evaluate((main) =>
        [...main.querySelectorAll('[class]')].some((node) =>
          /#00[0-9a-f]{4}/i.test((node as HTMLElement).className),
        ),
      );
      expect(hardcodedHexClasses).toBe(false);
    }

    await setThemeMode(page, 'light');
    const lightFormBg = await page.locator('form').evaluate((form) => getComputedStyle(form).backgroundColor);
    await setThemeMode(page, 'dark');
    const darkFormBg = await page.locator('form').evaluate((form) => getComputedStyle(form).backgroundColor);
    expect(lightFormBg).not.toEqual(darkFormBg);
  });
});