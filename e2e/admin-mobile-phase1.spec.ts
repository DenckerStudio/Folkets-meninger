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

  test('mobil: sak-utkast publiserer SEO via PATCH', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PATH}?panel=sak`, { waitUntil: 'networkidle' });

    await expect(page.getByTestId('admin-sak-utkast-focused')).toBeVisible({ timeout: 15_000 });
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar).toBeVisible();

    const patchPromise = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/mobile-phase1/issue-content-drafts'),
    );
    await bar.getByRole('checkbox').click();
    const patchReq = await patchPromise;
    const body = patchReq.postDataJSON() as { issueId?: string; published?: boolean };
    expect(body.issueId).toBe('e2e-sak-1');
    expect(body.published).toBe(true);
  });

  test('mobil: godkjenn oversettelse via PATCH', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PATH}?panel=oversettelser`, { waitUntil: 'networkidle' });

    await expect(page.getByTestId('admin-oversettelser-focused')).toBeVisible({ timeout: 15_000 });
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn oversettelse' })).toBeVisible();

    const patchPromise = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/mobile-phase1/issue-translations'),
    );
    await bar.getByRole('button', { name: 'Godkjenn oversettelse' }).click();
    const patchReq = await patchPromise;
    const body = patchReq.postDataJSON() as {
      issueId?: string;
      lang?: string;
      published?: boolean;
    };
    expect(body.issueId).toBe('e2e-sak-1');
    expect(body.lang).toBe('en');
    expect(body.published).toBe(true);
  });

  test('mobil: Om FM forkast velger neste utkast og viser Payload', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PATH}?panel=om-fm`, { waitUntil: 'networkidle' });

    await expect(page.getByTestId('admin-om-fm-focused')).toBeVisible({ timeout: 15_000 });
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('link', { name: /Payload/ })).toBeVisible();

    const patchPromise = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/mobile-phase1/about-pending'),
    );
    await bar.getByRole('button', { name: 'Forkast' }).click();
    const patchReq = await patchPromise;
    const body = patchReq.postDataJSON() as { id?: string; action?: string };
    expect(body.id).toBe('e2e-about-1');
    expect(body.action).toBe('discard');

    await expect(page.getByTestId('admin-om-fm-focused')).toContainText('E2E Om FM nr. 2');
    await expect(bar).toBeVisible();

    const bottomNav = page.getByTestId('admin-mobile-bottom-nav');
    await expect(bottomNav).toBeVisible();
    const barMetrics = await page.evaluate(() => {
      const barEl = document.querySelector<HTMLElement>('[data-testid="admin-mobile-draft-actions"]');
      const bottomNavEl = document.querySelector<HTMLElement>('[data-testid="admin-mobile-bottom-nav"]');
      if (!barEl || !bottomNavEl) return null;
      const barRect = barEl.getBoundingClientRect();
      const navRect = bottomNavEl.getBoundingClientRect();
      return { barBottom: barRect.bottom, navTop: navRect.top };
    });
    expect(barMetrics).not.toBeNull();
    if (barMetrics) {
      expect(barMetrics.barBottom).toBeLessThanOrEqual(barMetrics.navTop + 2);
    }
  });
});