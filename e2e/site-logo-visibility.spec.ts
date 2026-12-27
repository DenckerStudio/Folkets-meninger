import { test, expect, type Page } from '@playwright/test';
import { PREFERENCE_KEYS } from '../lib/preferences/keys';
import { brandSvg } from '../lib/brand/paths';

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

function expectedLogoSrc(mode: 'light' | 'dark', layout: 'symbol' | 'horizontal') {
  if (layout === 'symbol') {
    return mode === 'dark' ? brandSvg.symbolDark : brandSvg.symbolLight;
  }
  return mode === 'dark' ? brandSvg.horizontalDark : brandSvg.horizontalLight;
}

async function countVisibleSiteLogos(page: Page) {
  return page.locator('header[data-site-chrome-variant="app"] [data-site-logo]').evaluateAll((imgs) =>
    imgs.filter((img) => {
      const el = img as HTMLImageElement;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;
      let node: HTMLElement | null = el;
      while (node) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      return true;
    }).length,
  );
}

async function visibleLogoDetails(page: Page) {
  return page.locator('header[data-site-chrome-variant="app"] [data-site-logo]').evaluateAll((imgs) =>
    imgs
      .filter((img) => {
        const el = img as HTMLImageElement;
        const rect = el.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return false;
        let node: HTMLElement | null = el;
        while (node) {
          const style = getComputedStyle(node);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          node = node.parentElement;
        }
        return true;
      })
      .map((img) => {
        const el = img as HTMLImageElement;
        return {
          src: el.getAttribute('src') ?? '',
          layout: el.getAttribute('data-site-logo-layout') ?? '',
          tone: el.getAttribute('data-site-logo-tone') ?? '',
        };
      }),
  );
}

async function assertAppHeaderLogo(
  page: Page,
  opts: { width: number; mode: 'light' | 'dark'; layout: 'symbol' | 'horizontal' },
) {
  await page.setViewportSize({ width: opts.width, height: 844 });
  await page.goto('/dashboard/saker', { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await expect(page.locator('header[data-site-chrome-variant="app"]')).toBeVisible();
  await setThemeMode(page, opts.mode);
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(opts.mode === 'dark');

  await expect.poll(async () => countVisibleSiteLogos(page), { timeout: 15_000 }).toBe(1);

  const logos = await visibleLogoDetails(page);
  const logo = logos[0];
  expect(logo.layout).toBe(opts.layout);
  expect(logo.tone).toBe(opts.mode);
  expect(logo.src).toContain(expectedLogoSrc(opts.mode, opts.layout));

  const assetUrl = new URL(logo.src, 'http://127.0.0.1:3000');
  const res = await page.request.get(`${assetUrl.pathname}${assetUrl.search}`);
  expect(res.ok(), `brand asset ${assetUrl.pathname} should load`).toBeTruthy();
}

test.describe('site logo visibility', () => {
  test('mobile light: symbol only', async ({ page }) => {
    test.setTimeout(180_000);
    await assertAppHeaderLogo(page, { width: 390, mode: 'light', layout: 'symbol' });
  });

  test('mobile dark: symbol only', async ({ page }) => {
    test.setTimeout(180_000);
    await assertAppHeaderLogo(page, { width: 390, mode: 'dark', layout: 'symbol' });
  });

  test('desktop light: horizontal logo', async ({ page }) => {
    test.setTimeout(180_000);
    await assertAppHeaderLogo(page, { width: 1280, mode: 'light', layout: 'horizontal' });
  });

  test('desktop dark: horizontal logo', async ({ page }) => {
    test.setTimeout(180_000);
    await assertAppHeaderLogo(page, { width: 1280, mode: 'dark', layout: 'horizontal' });
  });
});