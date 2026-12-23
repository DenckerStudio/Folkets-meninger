import { test, expect, type Page } from '@playwright/test';
import { mockAppensFremtidPayload } from './fixtures/appens-fremtid-mocks';
import { tryE2eCookieLogin } from './fixtures/e2e-cookie-login';
import { PREFERENCE_KEYS } from '../lib/preferences/keys';

const APPENS_FREMTID_PATH = '/dashboard/appens-fremtid';

async function readElementContrast(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const parseOpaqueRgb = (css: string): [number, number, number] | null => {
      const match = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!match) return null;
      const alpha = match[4] !== undefined ? Number(match[4]) : 1;
      if (alpha < 0.5) return null;
      return [Number(match[1]), Number(match[2]), Number(match[3])];
    };

    const fg = parseOpaqueRgb(getComputedStyle(el).color);
    if (!fg) return 0;

    let node: Element | null = el;
    let bg: [number, number, number] | null = null;
    while (node) {
      const candidate = parseOpaqueRgb(getComputedStyle(node).backgroundColor);
      if (candidate) {
        bg = candidate;
        break;
      }
      node = node.parentElement;
    }
    if (!bg) {
      bg = parseOpaqueRgb(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255];
    }

    const channel = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const lum = ([r, g, b]: [number, number, number]) =>
      0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const l1 = lum(fg);
    const l2 = lum(bg);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  });
}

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

async function mockAppensFremtidApi(page: Page) {
  await page.route('**/api/appens-fremtid', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAppensFremtidPayload),
    });
  });
}

async function openVeikartTab(page: Page) {
  await page.getByRole('tab', { name: 'Veikart' }).click();
  await expect(page.locator('#veien-videre')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Veien videre', level: 2 })).toBeVisible();
  await expect(page.getByText('Valgomat med partisammenligning')).toBeVisible();
}

test.describe('Appens fremtid — veikart tema', () => {
  test('Veikart har lesbar kontrast i lys og mørk modus', async ({ page }) => {
    const loggedIn = await tryE2eCookieLogin(page);
    if (!loggedIn) {
      test.skip(true, 'Mangler Supabase-pålogging (E2E_MIN_SIDE_EMAIL / E2E_MIN_SIDE_PASSWORD).');
      return;
    }

    await mockAppensFremtidApi(page);
    const res = await page.goto(APPENS_FREMTID_PATH, { waitUntil: 'networkidle' });
    expect(res?.status()).toBeLessThan(500);

    if (page.url().includes('/auth/login')) {
      test.skip(true, 'Kunne ikke åpne Appens fremtid med testbruker.');
      return;
    }

    await openVeikartTab(page);

    for (const mode of ['light', 'dark'] as const) {
      await setThemeMode(page, mode);
      await expect
        .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(mode === 'dark');

      const roadmap = page.locator('#veien-videre');

      const subtitleRatio = await readElementContrast(
        page,
        '#veien-videre header >> text=Hva som er live',
      );
      expect(subtitleRatio).toBeGreaterThanOrEqual(4.5);

      const titleRatio = await readElementContrast(
        page,
        '#veien-videre h3 >> text=Valgomat med partisammenligning',
      );
      expect(titleRatio).toBeGreaterThanOrEqual(4.5);

      const bodyRatio = await readElementContrast(
        page,
        '#veien-videre >> text=Sammenlign dine standpunkter med partienes programmer.',
      );
      expect(bodyRatio).toBeGreaterThanOrEqual(4.5);

      const badgeRatio = await readElementContrast(page, '#veien-videre >> text=Planlagt >> nth=0');
      expect(badgeRatio).toBeGreaterThanOrEqual(4.5);

      const hardcodedHexClasses = await roadmap.evaluate((root) =>
        [...root.querySelectorAll('[class]')].some((node) => /#00[0-9a-f]{4}/i.test(node.className)),
      );
      expect(hardcodedHexClasses).toBe(false);
    }
  });
});