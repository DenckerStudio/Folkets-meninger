import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-mobile-phase1';

test.describe('fm-admin mobil fase 1', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_MOBILE_PHASE1_E2E !== '1',
      'Krever FM_ADMIN_MOBILE_PHASE1_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('mobil 390x844: kort, handlingsfelt og uten horisontal scroll', async ({ page }) => {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 390, height: 844 });

    await expect(page.getByTestId('admin-mobile-phase1-e2e')).toBeVisible();
    await expect(page.getByTestId('admin-kilder-rag-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-kilder-rag-table-table')).toBeHidden();
    await expect(page.getByTestId('admin-kilder-capture-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-embeddings-models-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-hindsight-banks-table-cards')).toBeVisible();

    await expect(page.getByTestId('admin-sak-utkast-focused')).toBeVisible();
    await expect(page.getByTestId('admin-oversettelser-focused')).toBeVisible();
    await expect(page.getByTestId('admin-om-fm-focused')).toBeVisible();

    for (const sectionId of [
      'admin-sak-utkast-review',
      'admin-oversettelser-review',
      'admin-om-fm-review',
    ] as const) {
      const section = page.getByTestId(sectionId);
      await expect(section.getByTestId('admin-mobile-draft-actions')).toBeVisible();
      await expect(section.getByRole('button', { name: 'Godkjenn' })).toBeVisible();
      await expect(section.getByRole('button', { name: 'Avvis' })).toBeVisible();
    }

    await expect(
      page.getByText('Eksisterende systemutkast kan forhåndsvises og arkiveres'),
    ).toHaveCount(0);

    const bottomNav = page.getByTestId('admin-mobile-bottom-nav');
    await expect(bottomNav).toBeVisible();

    await page.getByTestId('admin-om-fm-review').scrollIntoViewIfNeeded();
    const barMetrics = await page.evaluate(() => {
      const bar = document.querySelector<HTMLElement>(
        '[data-testid="admin-om-fm-review"] [data-testid="admin-mobile-draft-actions"]',
      );
      const bottomNavEl = document.querySelector<HTMLElement>('[data-testid="admin-mobile-bottom-nav"]');
      if (!bar || !bottomNavEl) return null;
      const barRect = bar.getBoundingClientRect();
      const navRect = bottomNavEl.getBoundingClientRect();
      return { barBottom: barRect.bottom, navTop: navRect.top };
    });
    expect(barMetrics).not.toBeNull();
    if (barMetrics) {
      expect(barMetrics.barBottom).toBeLessThanOrEqual(barMetrics.navTop + 2);
    }

    const scrollMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollMetrics.scrollWidth).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-mobile-phase1-390.png'),
      fullPage: true,
    });
  });
});