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

  test('mobil 390x844: responsive kort uten horisontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PATH}?panel=tables`, { waitUntil: 'networkidle' });

    await expect(page.getByTestId('admin-mobile-phase1-e2e')).toBeVisible();
    await expect(page.getByTestId('admin-kilder-rag-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-kilder-rag-table-table')).toBeHidden();
    await expect(page.getByTestId('admin-kilder-capture-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-embeddings-models-table-cards')).toBeVisible();
    await expect(page.getByTestId('admin-hindsight-banks-table-cards')).toBeVisible();

    await expect(
      page.getByText('Eksisterende systemutkast kan forhåndsvises og arkiveres'),
    ).toHaveCount(0);

    const scrollMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollMetrics.scrollWidth).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-mobile-phase1-tables-390.png'),
      fullPage: true,
    });
  });
});