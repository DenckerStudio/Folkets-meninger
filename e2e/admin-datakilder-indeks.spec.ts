import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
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
    const overview = page.getByTestId('admin-datakilder-status-workspace');
    await expect(overview.getByTestId('admin-datakilder-ingestion-health-count')).toHaveText('3 av 4 oppe');
    await expect(overview.getByText('Docling: nede')).toBeVisible();
    await expect(overview.getByTestId('admin-datakilder-ingestion-error-count')).toHaveText('1 feil i innlastet feilliste');
    await expect(overview.getByTestId('admin-datakilder-v2-failed')).toHaveText('3');
    await expect(overview.getByTestId('admin-datakilder-v2-missing')).toHaveText('0');
    await expect(overview.getByTestId('admin-datakilder-status-pipeline-pending')).toHaveText('120');
    await expect(overview.getByTestId('admin-datakilder-status-meili-measured')).toHaveText('3 av 3 indeksstatistikker lastet');
    await expect(page.getByTestId('admin-datakilder-ingestion-details')).not.toHaveAttribute('open', '');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'admin-datakilder-status-desktop.png'), fullPage: true });
    await overview.getByRole('button', { name: 'Vis innhentingsdetaljer' }).click();
    await expect(page.getByTestId('admin-datakilder-ingestion-warnings')).toContainText('Docling');
    await expect(
      page
        .getByTestId('admin-datakilder-ingestion-services-table')
        .getByTestId('admin-datakilder-ingestion-docling'),
    ).toContainText('Nede');

    await page.getByTestId('admin-datakilder-ingestion-details').locator('summary').click();
    await overview.getByRole('button', { name: 'Se tverrsøk' }).click();
    await expect(page.getByRole('tab', { name: 'Tverrsøk' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'Tverrsøk' })).toBeFocused();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toBeVisible();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toContainText('Tverrsøk');
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes')).toContainText('12');

    await overview.getByRole('button', { name: 'Se tekstvektorer' }).click();
    await expect(page.getByRole('tab', { name: 'Tekstvektorer' })).toHaveAttribute('aria-selected', 'true');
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
    await expect(page.getByTestId('admin-datakilder-status-workspace')).toBeVisible();
    await expect(page.getByTestId('admin-datakilder-status-pipeline-pending')).toHaveText('120');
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
  test('delvis eller utilgjengelig måling er ikke null, og oppdatering starter ingen jobber', async ({ page }) => {
    let refreshed = false;
    const reads: string[] = [];
    const writes: string[] = [];
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if (!pathname.includes('/datakilder-indeks/')) return;
      if (request.method() === 'GET') reads.push(pathname);
      else writes.push(request.method() + ' ' + pathname);
    });
    await page.route('**/api/e2e/datakilder-indeks/ingestion', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      await route.fulfill({ response, json: refreshed
        ? { ...data, crawlErrorsStatus: 'ready', recentCrawlErrors: [] }
        : { ...data, status: 'partial', crawlErrorsStatus: 'error', crawlErrorsMessage: 'Feilliste kunne ikke leses' } });
    });
    await page.route('**/api/e2e/datakilder-indeks/embed-queue', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      await route.fulfill({ response, json: refreshed
        ? { ...data, pipelineHealthError: false, queue: { ...data.queue, embeddingQueuePending: 0 } }
        : { ...data, pipelineHealthError: true, message: 'Kømåling feilet', queue: { ...data.queue, embeddingQueuePending: 120 } } });
    });
    await page.route('**/api/e2e/datakilder-indeks/meilisearch', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      await route.fulfill({ response, json: refreshed ? data : {
        ...data, indexes: data.indexes.map((row: { statsLoadFailed: boolean; isIndexing: boolean }, i: number) => ({ ...row, statsLoadFailed: i === 0, isIndexing: i === 0 })),
      } });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'networkidle' });
    const overview = page.getByTestId('admin-datakilder-status-workspace');
    await expect(overview.getByText('Delvis måling')).toBeVisible();
    await expect(overview.getByTestId('admin-datakilder-ingestion-error-count')).toHaveText('Nylige feil: ukjent');
    await expect(overview.getByTestId('admin-datakilder-status-pipeline-pending')).toHaveText('Ukjent');
    await expect(overview.getByText('Kømåling feilet')).toBeVisible();
    await expect(overview.getByTestId('admin-datakilder-v2-pending')).toHaveText('120');
    await expect(overview.getByTestId('admin-datakilder-status-meili-measured')).toHaveText('2 av 3 indeksstatistikker lastet');
    await expect(overview.getByText('Indekserer blant målte: 0')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'admin-datakilder-status-partial-mobile.png'), fullPage: true });
    await overview.getByRole('button', { name: 'Se tekstvektorer' }).click();
    await expect(page.getByRole('tab', { name: 'Tekstvektorer' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Tekstvektorer' })).toBeInViewport();
    const queue = page.getByTestId('admin-embeddings-ollama-queue');
    await expect(queue).toContainText('Kømåling feilet');
    await expect(queue).not.toContainText('120');
    await overview.getByRole('button', { name: 'Se tverrsøk' }).click();
    await expect(page.getByTestId('admin-datakilder-meilisearch-indexes-cards')).toContainText('Ukjent');
    await assertNoHorizontalScroll(page);
    const beforeRefresh = reads.length;
    refreshed = true;
    await overview.getByRole('button', { name: 'Oppdater målinger' }).click();
    await expect(overview.getByTestId('admin-datakilder-status-pipeline-pending')).toHaveText('0');
    await expect(overview.getByTestId('admin-datakilder-ingestion-error-count')).toHaveText('0 feil i innlastet feilliste');
    await expect(overview.getByTestId('admin-datakilder-status-meili-measured')).toHaveText('3 av 3 indeksstatistikker lastet');
    expect(reads.length - beforeRefresh).toBeGreaterThanOrEqual(3);
    expect(writes).toEqual([]);
  });

  test('utilgjengelige datakilder, dekning og forespørsler vises som ukjent', async ({ page }) => {
    for (const endpoint of ['ingestion', 'embed-queue', 'meilisearch']) {
      await page.route(`**/api/e2e/datakilder-indeks/${endpoint}`, (route) => route.fulfill({ status: 503, json: { error: 'Syntetisk feil' } }));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PATH}?fixture=unavailable`, { waitUntil: 'networkidle' });
    const overview = page.getByTestId('admin-datakilder-status-workspace');
    await expect(overview.getByText('Helsestatus ukjent')).toBeVisible();
    await expect(overview.getByText(/Kildeoversikten er ikke tilgjengelig/)).toBeVisible();
    await expect(overview.getByText('V2-dekning ukjent')).toBeVisible();
    await expect(overview.getByTestId('admin-datakilder-v2-ready')).toHaveCount(0);
    await expect(overview.getByTestId('admin-datakilder-status-pipeline-pending')).toHaveText('Ukjent');
    await expect(overview.getByText('Indeksstatistikk ukjent')).toBeVisible();
    await expect(overview.getByRole('button', { name: 'Oppdater målinger' })).toBeEnabled();
    await assertNoHorizontalScroll(page);
  });
});