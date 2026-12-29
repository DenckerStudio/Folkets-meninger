/**
 * Capture Statistikk + Oversikt E2E harness screenshots from `next start` (production build).
 *
 *   cd apps/admin && FM_STATISTIKK_E2E=1 FM_ADMIN_OVERSIKT_E2E=1 npm run build
 *   FM_STATISTIKK_E2E=1 FM_ADMIN_OVERSIKT_E2E=1 npm run start -- --port 3004
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3004 npx tsx scripts/capture-e2e-prod-hub-screenshots.mts
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { mockAdminOversikt } from '../e2e/fixtures/admin-oversikt-mocks';
import {
  mockAdminHttpErrors,
  mockAdminOverview,
  mockAdminPlatform,
  mockAdminUmami,
} from '../e2e/fixtures/admin-statistikk-analytics-mocks';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3004';
const artifactDir = '/opt/cursor/artifacts';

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
  aggregate: { performance: 88, accessibility: 91, seo: 85, bestPractices: 90 },
  pages: [
    {
      path: '/',
      scores: { performance: 88, accessibility: 91, seo: 85, bestPractices: 90 },
      belowThreshold: false,
    },
  ],
};

async function installMocks(page: import('playwright').Page) {
  await page.route('**/api/admin/oversikt', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOversikt),
    });
  });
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
  await page.route('**/api/admin/**', async (route) => {
    if (route.request().url().includes('/analytics/')) return route.fallback();
    if (route.request().url().includes('/oversikt')) return route.fallback();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{}',
    });
  });
}

async function settle(page: import('playwright').Page) {
  await page.waitForTimeout(2200);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
await installMocks(page);

await page.goto(`${baseURL}/e2e/admin-statistikk`, { waitUntil: 'networkidle', timeout: 120_000 });
await page.getByTestId('admin-statistikk-e2e').waitFor({ state: 'visible', timeout: 90_000 });
await page.getByRole('heading', { name: 'Trafikk (Rybbit)' }).waitFor({ timeout: 90_000 });
await settle(page);
const statistikkPath = path.join(artifactDir, 'admin-statistikk-desktop-1280.png');
await page.screenshot({ path: statistikkPath, fullPage: true });
console.log('saved', statistikkPath);

await page.goto(`${baseURL}/e2e/admin-oversikt`, { waitUntil: 'networkidle', timeout: 120_000 });
await page.getByTestId('admin-dagens-gjoremal').waitFor({ state: 'visible', timeout: 90_000 });
await page.getByTestId('admin-oversikt-health-strip').waitFor({ state: 'visible', timeout: 90_000 });
await settle(page);
const oversiktPath = path.join(artifactDir, 'admin-oversikt-desktop-1280.png');
await page.screenshot({ path: oversiktPath, fullPage: true });
console.log('saved', oversiktPath);

await browser.close();