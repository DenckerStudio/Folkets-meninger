import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import {
  mockAdminHttpErrors,
  mockAdminOverview,
  mockAdminPlatform,
  mockAdminUmami,
} from './fixtures/admin-statistikk-analytics-mocks';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_STATISTIKK_PATH = '/e2e/admin-statistikk';

const mockTrafficInsights = {
  periodDays: 30,
  rybbit: {
    status: 'ready' as const,
    adminUrl: 'https://rybbit.example.test',
    sessions: 1200,
    pageviews: 5400,
    users: 980,
    topPages: [{ path: '/blogg/test', pageviews: 400 }],
  },
  umami: mockAdminUmami,
  mergedTopPages: [
    {
      id: 'page:%2Fblogg%2Ftest',
      path: '/blogg/test',
      label: '/blogg/test',
      views: 400,
      sources: ['rybbit', 'umami'],
    },
  ],
};

const mockUnlighthouse = {
  status: 'ready' as const,
  browserAdminUrl: 'https://unlighthouse.example.test',
  generatedAt: '2026-12-20T08:00:00.000Z',
  aggregate: {
    performance: 88,
    accessibility: 91,
    seo: 85,
    bestPractices: 90,
  },
  pages: [
    {
      path: '/',
      scores: { performance: 88, accessibility: 91, seo: 85, bestPractices: 90 },
      belowThreshold: false,
    },
  ],
};

async function mockAnalyticsApis(page: Page) {
  await page.route('**/api/admin/analytics/overview**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOverview),
    });
  });
  await page.route('**/api/admin/analytics/platform?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminPlatform),
    });
  });
  await page.route('**/api/admin/analytics/traffic-insights?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockTrafficInsights),
    });
  });
  await page.route('**/api/admin/analytics/unlighthouse', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockUnlighthouse),
    });
  });
  await page.route('**/api/admin/analytics/umami/active', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ready', activeVisitors: 3 }),
    });
  });
  await page.route('**/api/admin/analytics/http-errors?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminHttpErrors),
    });
  });
  await page.route('**/api/admin/shlink/short-urls', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        shortUrls: [
          {
            shortCode: 'fm1',
            shortUrl: 'https://s.example/fm1',
            longUrl: 'https://www.folkets-meninger.no/',
            dateCreated: '2026-12-01T00:00:00Z',
            tags: [],
            visitCount: 42,
          },
        ],
      }),
    });
  });
  await page.route('**/api/admin/system-health/n8n**', async (route) => {
    await route.fulfill({ status: 404, body: '{}' });
  });
  await page.route('**/api/admin/system-health**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        updatedAt: new Date().toISOString(),
        n8n: { status: 'not_configured' },
        glitchtip: { status: 'not_configured' },
        rybbit: { status: 'not_configured' },
        editorialDrafts: { status: 'not_configured' },
      }),
    });
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const host = page.getByTestId('admin-statistikk-e2e');
  const metrics = await host.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function openStatistikkE2e(page: Page) {
  await mockAnalyticsApis(page);
  const res = await page.goto(E2E_STATISTIKK_PATH, { waitUntil: 'networkidle' });
  expect(res?.status()).toBeLessThan(500);
  await expect(page.getByTestId('admin-statistikk-e2e')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Statistikk' })).toBeVisible();
  await expect(page.getByText('Laster trafikkinnsikt')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Trafikk (Rybbit)' })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole('heading', { name: 'Sammenligning (Umami)' })).toBeVisible();
}

test.describe('Admin statistikk (4 faner)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_STATISTIKK_E2E !== '1',
      'Krever FM_STATISTIKK_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('fire faner og felles periodevelger (desktop)', async ({ page }) => {
    await openStatistikkE2e(page);
    await page.setViewportSize({ width: 1280, height: 900 });

    for (const label of [
      'Trafikk og innhold',
      'Engasjement og deling',
      'Ytelse og SEO',
      'Eksport',
    ]) {
      await expect(page.getByRole('tab', { name: label })).toBeVisible();
    }

    await expect(page.getByRole('status').filter({ hasText: /aktive nå/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Utvikling over tid' })).toBeVisible();
    await page.getByRole('button', { name: '7 dager' }).click();
    await expect(page.getByRole('button', { name: '7 dager' })).toHaveClass(/text-brand/);

    const collectionDisabled = page
      .getByRole('status')
      .filter({ hasText: 'Besøkstelling er slått av' });
    if ((await collectionDisabled.count()) > 0) {
      await expect(collectionDisabled).toHaveCount(1);
    }

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-statistikk-desktop-1280.png'),
      fullPage: true,
    });
    await assertNoHorizontalOverflow(page);
  });

  test('mobil — faner og periode uten horisontal scroll', async ({ page }) => {
    await openStatistikkE2e(page);
    await page.setViewportSize({ width: 390, height: 844 });

    const tablist = page.getByRole('tablist', { name: 'Statistikkfaner' });
    for (const label of [
      'Trafikk og innhold',
      'Engasjement og deling',
      'Ytelse og SEO',
      'Eksport',
    ]) {
      const tab = tablist.getByRole('tab', { name: label });
      if (!(await tab.isVisible())) {
        await tab.scrollIntoViewIfNeeded();
      }
      await expect(tab).toBeVisible();
    }

    await page.getByRole('tab', { name: 'Engasjement og deling' }).click();
    await expect(page.getByRole('heading', { name: 'Topp kortlenker (Shlink)' })).toBeVisible();

    await page.getByRole('tab', { name: 'Trafikk og innhold' }).click();
    await expect(page.getByRole('heading', { name: 'Utvikling over tid' })).toBeVisible();

    await page.getByRole('tab', { name: 'Ytelse og SEO' }).click();
    await expect(page.getByRole('heading', { name: 'Unlighthouse' })).toBeVisible();
    await expect(page.getByTestId('admin-unlighthouse-pages-cards')).toBeVisible();
    await expect(page.getByTestId('admin-unlighthouse-pages-table')).toBeHidden();

    await page.getByRole('tab', { name: 'Trafikk og innhold' }).click();
    await expect(page.getByRole('heading', { name: 'Utvikling over tid' })).toBeVisible();
    await page.getByRole('button', { name: '7 dager' }).click();
    await expect(page.getByRole('button', { name: '7 dager' })).toHaveClass(/text-brand/);

    const collectionDisabled = page
      .getByRole('status')
      .filter({ hasText: 'Besøkstelling er slått av' });
    if ((await collectionDisabled.count()) > 0) {
      await expect(collectionDisabled).toHaveCount(1);
    }

    await assertNoHorizontalOverflow(page);
    await page.locator('body').evaluate(() => {
      const root = document.documentElement;
      const overflowing = root.scrollWidth > root.clientWidth + 1;
      if (overflowing) {
        throw new Error(
          `body overflows viewport: scrollWidth=${root.scrollWidth} clientWidth=${root.clientWidth}`,
        );
      }
    });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-statistikk-mobile-390.png'),
      fullPage: true,
    });
  });

  test('gammel fane=feil videresender til GlitchTip på drift', async ({ page }) => {
    test.skip(process.env.FM_ADMIN_DRIFT_E2E !== '1', 'Krever FM_ADMIN_DRIFT_E2E=1.');
    await page.goto(`${E2E_STATISTIKK_PATH}?fane=feil`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/e2e\/admin-drift#admin-drift-glitchtip/);
    await expect(page.getByTestId('admin-drift-glitchtip')).toBeVisible();
  });

  test('gammel fane=trafikk viser fortsatt trafikkinnhold', async ({ page }) => {
    await mockAnalyticsApis(page);
    await page.goto(`${E2E_STATISTIKK_PATH}?fane=trafikk`, { waitUntil: 'networkidle' });
    await expect(page.getByText('Laster trafikkinnsikt')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Trafikk (Rybbit)' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Trafikk og innhold' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});