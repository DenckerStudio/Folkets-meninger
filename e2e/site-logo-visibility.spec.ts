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

type VisibleLogo = {
  src: string;
  layout: string;
  tone: string;
  naturalWidth: number;
  naturalHeight: number;
};

async function visibleLogoDetails(page: Page, rootSelector: string): Promise<VisibleLogo[]> {
  return page.locator(`${rootSelector} [data-site-logo]`).evaluateAll((imgs) => {
    const isVisible = (el: HTMLImageElement) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;
      let node: HTMLElement | null = el;
      while (node) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      return true;
    };

    return imgs
      .filter((img) => isVisible(img as HTMLImageElement))
      .map((img) => {
        const el = img as HTMLImageElement;
        return {
          src: el.getAttribute('src') ?? '',
          layout: el.getAttribute('data-site-logo-layout') ?? '',
          tone: el.getAttribute('data-site-logo-tone') ?? '',
          naturalWidth: el.naturalWidth,
          naturalHeight: el.naturalHeight,
        };
      });
  });
}

async function countVisibleSiteLogos(page: Page, rootSelector: string) {
  const logos = await visibleLogoDetails(page, rootSelector);
  return logos.length;
}

async function assertLogosLoaded(page: Page, logos: VisibleLogo[]) {
  for (const logo of logos) {
    expect(logo.naturalWidth, `logo should decode: ${logo.src}`).toBeGreaterThan(0);
    expect(logo.naturalHeight, `logo should decode: ${logo.src}`).toBeGreaterThan(0);
    const assetUrl = new URL(logo.src, 'http://127.0.0.1:3000');
    const res = await page.request.get(`${assetUrl.pathname}${assetUrl.search}`);
    expect(res.ok(), `brand asset ${assetUrl.pathname} should load`).toBeTruthy();
  }
}

async function assertVisibleLogoCount(page: Page, rootSelector: string, count: number) {
  await expect.poll(async () => countVisibleSiteLogos(page, rootSelector), { timeout: 15_000 }).toBe(count);
  await expect
    .poll(
      async () => {
        const logos = await visibleLogoDetails(page, rootSelector);
        if (logos.length !== count) return false;
        return logos.every((logo) => logo.naturalWidth > 0 && logo.naturalHeight > 0);
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const logos = await visibleLogoDetails(page, rootSelector);
  await assertLogosLoaded(page, logos);
  return logos;
}

async function assertAppHeaderLogo(
  page: Page,
  opts: { width: number; mode: 'light' | 'dark'; layout: 'symbol' | 'horizontal' },
) {
  const root = 'header[data-site-chrome-variant="app"]';
  await page.setViewportSize({ width: opts.width, height: 844 });
  await page.goto('/dashboard/saker', { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await expect(page.locator(root)).toBeVisible();
  await setThemeMode(page, opts.mode);
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(opts.mode === 'dark');

  const logos = await assertVisibleLogoCount(page, root, 1);
  const logo = logos[0];
  expect(logo.layout).toBe(opts.layout);
  expect(logo.tone).toBe(opts.mode);
  expect(logo.src).toContain(expectedLogoSrc(opts.mode, opts.layout));
}

async function assertLandingLogo(page: Page, opts: { width: number; area: 'header' | 'footer' }) {
  const root =
    opts.area === 'header'
      ? 'header[data-site-chrome-variant="landing"]'
      : 'footer';
  await page.setViewportSize({ width: opts.width, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 180_000 });
  const rootLocator = page.locator(root);
  await rootLocator.scrollIntoViewIfNeeded();
  await expect(rootLocator).toBeVisible();

  const logos = await assertVisibleLogoCount(page, root, 1);
  const logo = logos[0];
  expect(logo.layout).toBe('horizontal');
  expect(logo.tone).toBe('light');
  expect(logo.src).toContain(brandSvg.horizontalLight);
}

async function assertLoginLogo(page: Page, opts: { width: number; mode: 'light' | 'dark' }) {
  const root = '#main-content';
  await page.setViewportSize({ width: opts.width, height: 844 });
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await setThemeMode(page, opts.mode);
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(opts.mode === 'dark');

  const logos = await assertVisibleLogoCount(page, root, 1);
  const logo = logos[0];
  expect(logo.layout).toBe('horizontal');
  expect(logo.tone).toBe(opts.mode);
  expect(logo.src).toContain(expectedLogoSrc(opts.mode, 'horizontal'));
  // The approved login uses a horizontal wordmark beside a distinct return link,
  // even on narrow mobile. Keep both touch targets fully inside the viewport.
  const logoLink = page.locator(root).getByRole('link', { name: 'Folkets Meninger – til forsiden' });
  const backLink = page.locator(root).getByRole('link', { name: 'Til forsiden', exact: false }).filter({ hasText: 'Til forsiden' });
  await expect(logoLink).toBeVisible();
  await expect(backLink).toBeVisible();
  const [logoBox, backBox] = await Promise.all([logoLink.boundingBox(), backLink.boundingBox()]);
  expect(logoBox).not.toBeNull();
  expect(backBox).not.toBeNull();
  if (!logoBox || !backBox) throw new Error('Login link bounds unavailable');
  for (const box of [logoBox, backBox]) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(opts.width + 1);
  }
  expect(logoBox.x + logoBox.width <= backBox.x || logoBox.y + logoBox.height <= backBox.y).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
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

  test('landing header: horizontal light logo loads', async ({ page }) => {
    test.setTimeout(180_000);
    await assertLandingLogo(page, { width: 390, area: 'header' });
  });

  test('landing footer: horizontal light logo loads', async ({ page }) => {
    test.setTimeout(180_000);
    await assertLandingLogo(page, { width: 1280, area: 'footer' });
  });

  test('login mobile dark: horizontal logo loads', async ({ page }) => {
    test.setTimeout(180_000);
    await assertLoginLogo(page, { width: 390, mode: 'dark' });
  });

  test('login narrow 320px dark: horizontal logo and return link fit', async ({ page }) => {
    test.setTimeout(180_000);
    await assertLoginLogo(page, { width: 320, mode: 'dark' });
  });

  test('login desktop light: horizontal logo loads', async ({ page }) => {
    test.setTimeout(180_000);
    await assertLoginLogo(page, { width: 1280, mode: 'light' });
  });
});