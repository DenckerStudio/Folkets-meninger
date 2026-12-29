import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-datakilder-indeks';

async function assertNoHorizontalScroll(page: import('@playwright/test').Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

test.describe('Admin datakilder og indeks', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_DATAKILDER_INDEKS_E2E !== '1',
      'Krever FM_ADMIN_DATAKILDER_INDEKS_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('viser Meilisearch-indekser, pgvector-dekning og Docling-advarsel', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-datakilder-indeks-root')).toBeVisible();
    await expect(page.getByTestId('admin-phase3-hub-links')).toBeVisible();
    await expect(page.getByTestId('admin-datakilder-ingestion-warnings')).toContainText('Docling');
    await expect(
      page
        .getByTestId('admin-datakilder-ingestion-services-table')
        .getByTestId('admin-datakilder-ingestion-docling'),
    ).toContainText('Nede');

    await page.getByRole('tab', { name: 'Tverrsøk' }).click();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toBeVisible();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toContainText('Tverrsøk');
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toContainText('12');

    await page.getByRole('tab', { name: 'Tekstvektorer' }).click();
    await expect(page.getByTestId('admin-embeddings-ollama-queue')).toContainText('120');
    await expect(page.getByTestId('admin-embeddings-ollama-queue')).toBeVisible();
    await expect(page.getByTestId('admin-embeddings-models-table-table')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-datakilder-indeks-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil 390x844 uten horisontal scroll på alle faner', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-datakilder-ingestion')).toBeVisible();
    await assertNoHorizontalScroll(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-datakilder-indeks-mobile-390-kilder.png'),
      fullPage: true,
    });

    await page.getByRole('tab', { name: 'Tverrsøk' }).click();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes-cards')).toBeVisible();
    await assertNoHorizontalScroll(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-datakilder-indeks-mobile-390-tverrsok.png'),
      fullPage: true,
    });

    await page.getByRole('tab', { name: 'Tekstvektorer' }).click();
    await expect(page.getByTestId('admin-embeddings-ollama-queue')).toBeVisible();
    await assertNoHorizontalScroll(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-datakilder-indeks-mobile-390-tekstvektorer.png'),
      fullPage: true,
    });
  });
});