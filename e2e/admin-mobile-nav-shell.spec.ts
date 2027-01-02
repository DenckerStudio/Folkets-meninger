import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
const E2E_NAV_PATH = '/e2e/admin-hub-nav';
const E2E_SHEET_PATH = '/e2e/admin-sidebar-sheet-close';

test.describe('fm-admin mobil navigasjonsskall', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_MOBILE_NAV_SHELL_E2E !== '1',
      'Krever FM_ADMIN_MOBILE_NAV_SHELL_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('mobil 390: bunnnavigasjon uten sidemeny og hamburger', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_NAV_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-mobile-bottom-nav')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toHaveCount(0);
    await expect(page.locator('[data-sidebar="sidebar"][data-mobile="true"]')).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'fm-admin-nav-mobile-after.png'),
      fullPage: true,
    });
  });

  test('mobil sheet: lukkes etter lenkeklikk', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_SHEET_PATH, { waitUntil: 'networkidle' });

    await expect(page.getByTestId('admin-sidebar-sheet-close-e2e')).toBeVisible();

    await page.locator('[data-sidebar="trigger"]').click();
    const sheet = page.locator('[data-sidebar="sidebar"][data-mobile="true"]');
    await expect(sheet).toBeVisible({ timeout: 10_000 });
    await expect(sheet.getByRole('link', { name: 'Publiseringsstudio' })).toBeVisible();

    await sheet.getByRole('link', { name: 'Publiseringsstudio' }).click();
    await expect(sheet).toBeHidden();
  });

  test('skjermbilder tablet og desktop', async ({ page }) => {
    await page.goto(E2E_NAV_PATH, { waitUntil: 'domcontentloaded' });

    await page.setViewportSize({ width: 820, height: 900 });
    await expect(page.getByTestId('admin-mobile-bottom-nav')).toBeHidden();
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Toggle Sidebar' }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'fm-admin-nav-tablet-after.png'),
      fullPage: true,
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByTestId('admin-mobile-bottom-nav')).toBeHidden();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'fm-admin-nav-desktop-after.png'),
      fullPage: true,
    });
  });
});