import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { adminDriftE2eExcludedWorkflowId } from './fixtures/admin-drift-mocks';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-drift';

test.describe('Admin drift og helse', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_DRIFT_E2E !== '1',
      'Krever FM_ADMIN_DRIFT_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('desktop: oppetid, glitchtip, n8n og isolert Beszel-feil', async ({ page, request }) => {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 1280, height: 900 });

    await expect(page.getByTestId('admin-uptime-service-strip')).toBeVisible();
    await expect(page.getByTestId('admin-uptime-monitor-1')).toContainText('fm-web');
    await expect(page.getByTestId('admin-uptime-monitor-2')).toContainText('Nede');

    await expect(page.getByTestId('admin-drift-glitchtip-issue-issue-e2e-1')).toBeVisible();
    await page.getByRole('button', { name: 'Marker løst' }).first().click();
    await expect(page.getByTestId('admin-drift-n8n-row-wf-sync-1')).toBeVisible();
    await expect(page.getByTestId('admin-drift-local-ai')).toContainText('Kø sammendrag');

    const excluded = await request.post(
      `/api/e2e/drift/n8n/workflows/${adminDriftE2eExcludedWorkflowId}/rerun`,
    );
    expect(excluded.status()).toBe(404);

    const allowed = await request.post('/api/e2e/drift/n8n/workflows/wf-sync-1/rerun');
    expect(allowed.ok()).toBeTruthy();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-drift-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil 390x844', async ({ page }) => {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 390, height: 844 });

    await expect(page.getByTestId('admin-drift-e2e-root')).toBeVisible();
    await expect(page.getByTestId('admin-uptime-service-strip')).toBeVisible();

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-drift-mobile-390.png'),
      fullPage: true,
    });
  });

  test('Beszel feiler uavhengig', async ({ page }) => {
    await page.route('**/api/e2e/drift/beszel', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'unavailable',
          message: 'Beszel utilgjengelig i test.',
        }),
      });
    });

    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-drift-beszel')).toContainText('utilgjengelig', {
      ignoreCase: true,
    });
    await expect(page.getByTestId('admin-drift-glitchtip')).toBeVisible();
  });
});