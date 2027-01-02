import { test, expect } from '@playwright/test';
import path from 'node:path';
import { adminHubSections } from '../lib/admin/nav';
import { adminHubRoutes } from '../lib/admin/hub-routes';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
const E2E_NAV_PATH = '/e2e/admin-hub-nav';
const E2E_LEGACY_API = '/e2e/admin-legacy-redirect';

const EXPECTED_SECTIONS = adminHubSections.map((section) => section.label);

test.describe('Admin navigasjon (etter rydding)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_NAV_E2E !== '1',
      'Krever FM_ADMIN_NAV_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('sidemeny matcher hub-seksjoner på desktop', async ({ page }) => {
    await page.goto(E2E_NAV_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-hub-nav-e2e')).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 900 });

    for (const label of EXPECTED_SECTIONS) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    await expect(page.getByRole('link', { name: 'Drift & verktøy' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Artikler og utkast' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ord vs. handling' })).toHaveCount(0);

    await expect(page.getByRole('link', { name: 'Publiseringsstudio' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Utkastkø' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Hva lurer folk på?' })).toBeVisible();

    await expect(page.getByTestId('admin-mobile-bottom-nav')).toBeHidden();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-nav-desktop-after.png'),
      fullPage: true,
    });
  });

  test('mobil: bunnnavigasjon, kortvisning og uten horisontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The isolated SSR fixture must finish hydration before testing client-only menu buttons.
    await page.goto(E2E_NAV_PATH, { waitUntil: 'networkidle' });

    const bottomNav = page.getByTestId('admin-mobile-bottom-nav');
    await expect(bottomNav).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle Sidebar' })).toHaveCount(0);
    await expect(bottomNav.getByRole('link', { name: 'Oversikt' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Utkastkø' })).toHaveCount(0);
    await expect(bottomNav.getByRole('link', { name: 'Publiser' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Statistikk' })).toBeVisible();
    await expect(bottomNav.getByRole('button', { name: 'Mer' })).toBeVisible();

    await expect(page.getByTestId('admin-responsive-table-e2e-cards')).toBeVisible();
    await expect(page.getByTestId('admin-responsive-table-e2e-table')).toBeHidden();

    await expect(page.getByTestId('admin-mobile-nav-badge-godkjenning')).toHaveText('3');

    await bottomNav.getByRole('button', { name: 'Mer' }).click();
    const moreSheet = page.getByRole('dialog', { name: 'Alle admin-sider' });
    await expect(moreSheet).toBeVisible();
    await expect(moreSheet.getByRole('link', { name: 'Hva lurer folk på?' })).toBeVisible();
    await moreSheet.getByRole('button', { name: 'Lukk' }).click();
    await expect(moreSheet).toBeHidden();

    const noteField = page.getByTestId('e2e-note-field');
    await noteField.scrollIntoViewIfNeeded();
    const actionBarMetrics = await page.evaluate(() => {
      const note = document.querySelector<HTMLElement>('[data-testid="e2e-note-field"]');
      const bar = document.querySelector<HTMLElement>('[data-testid="admin-mobile-draft-actions"]');
      const bottomNavEl = document.querySelector<HTMLElement>('[data-testid="admin-mobile-bottom-nav"]');
      if (!note || !bar || !bottomNavEl) return null;
      const noteRect = note.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      const navRect = bottomNavEl.getBoundingClientRect();
      return {
        noteBottom: noteRect.bottom,
        barTop: barRect.top,
        barBottom: barRect.bottom,
        navTop: navRect.top,
      };
    });
    expect(actionBarMetrics).not.toBeNull();
    if (actionBarMetrics) {
      expect(actionBarMetrics.noteBottom).toBeLessThanOrEqual(actionBarMetrics.barTop + 2);
      expect(actionBarMetrics.barBottom).toBeLessThanOrEqual(actionBarMetrics.navTop + 2);
    }

    const scrollMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollMetrics.scrollWidth).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-nav-mobile-after.png'),
      fullPage: true,
    });
  });

  test('gamle lenker videresender til riktig mål (uten og med query)', async ({ request }) => {
    const verktoyBare = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/verktoy')}`,
    );
    expect(verktoyBare.ok()).toBeTruthy();
    const verktoyBareBody = (await verktoyBare.json()) as { destination: string };
    expect(verktoyBareBody.destination).toBe(adminHubRoutes.driftOgHelse);

    const hindsightBare = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/hindsight')}`,
    );
    const hindsightBody = (await hindsightBare.json()) as { destination: string };
    expect(hindsightBody.destination).toBe(
      `${adminHubRoutes.data.research}?verktoy=ai-minne`,
    );

    const verktoyTab = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/verktoy')}&search=${encodeURIComponent('tab=undersokelser')}`,
    );
    const verktoyTabBody = (await verktoyTab.json()) as { destination: string };
    expect(verktoyTabBody.destination).toBe(
      `${adminHubRoutes.innsikt}?verktoy=undersokelser`,
    );

    const shlinkTab = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/verktoy')}&search=${encodeURIComponent('tab=kortlenker')}`,
    );
    const shlinkBody = (await shlinkTab.json()) as { destination: string };
    expect(shlinkBody.destination).toBe(
      `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`,
    );

    const reelsLegacy = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/reels')}`,
    );
    const reelsBody = (await reelsLegacy.json()) as { destination: string };
    expect(reelsBody.destination).toBe(adminHubRoutes.godkjenning);
  });
});