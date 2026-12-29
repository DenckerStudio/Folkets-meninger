/**
 * Capture fm-admin before/after preview artifacts with E2E fixtures + admin shell.
 *
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3002 npx tsx scripts/capture-admin-animated-screenshots.mts after
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3003 npx tsx scripts/capture-admin-animated-screenshots.mts before
 */
import { chromium, devices, type Page } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { mockAdminOversikt } from '../e2e/fixtures/admin-oversikt-mocks';
import {
  mockAdminHttpErrors,
  mockAdminOverview,
  mockAdminPlatform,
  mockAdminUmami,
} from '../e2e/fixtures/admin-statistikk-analytics-mocks';

const label = process.argv[2] === 'before' ? 'before' : 'after';
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3002';
const outDir = '/opt/cursor/artifacts/admin-animated-ui';
/** Vent til liste-/ticker-animasjoner har fått tid til å falle på plass. */
const MOTION_SETTLE_MS = 2_200;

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

async function hideDevChrome(page: Page) {
  await page.addInitScript(() => {
    const style = document.createElement('style');
    style.textContent = `
      nextjs-portal,
      [data-nextjs-toast],
      #devtools-indicator,
      [data-nextjs-dev-tools-button],
      [data-nextjs-devtools],
      button[aria-label*="Next.js"],
      a[aria-label*="Next.js"] {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
    `;
    document.documentElement.appendChild(style);
  });
}

type RouteFn = (url: string, handler: Parameters<Page['route']>[1]) => Promise<void>;

async function mockSharedAdminApis(route: RouteFn) {
  await route('**/api/admin/oversikt', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOversikt),
    });
  });

  await route('**/api/admin/analytics/overview**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOverview),
    });
  });
  await route('**/api/admin/analytics/platform?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminPlatform),
    });
  });
  await route('**/api/admin/analytics/traffic-insights?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockTrafficInsights),
    });
  });
  await route('**/api/admin/analytics/unlighthouse', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockUnlighthouse),
    });
  });
  await route('**/api/admin/analytics/umami/active', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ready', activeVisitors: 3 }),
    });
  });
  await route('**/api/admin/analytics/http-errors?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminHttpErrors),
    });
  });
  await route('**/api/admin/shlink/short-urls', async (route) => {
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
  await route('**/api/admin/command-search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], actions: [] }),
    });
  });
}

type PageSpec = {
  name: string;
  path: string;
  readyTestId?: string;
  readyRole?: { role: 'heading' | 'tab'; name: RegExp | string };
  /** Eget testid som bekrefter fixture-data (ikke skall/skeleton). */
  contentTestId?: string;
  resetPath?: string;
};

const pages: PageSpec[] = [
  {
    name: 'oversikt',
    path: '/e2e/admin-oversikt',
    readyTestId: 'admin-dagens-gjoremal',
    contentTestId: 'admin-oversikt-health-strip',
  },
  {
    name: 'statistikk',
    path: '/e2e/admin-statistikk',
    readyTestId: 'admin-statistikk-e2e',
    readyRole: { role: 'heading', name: 'Trafikk (Rybbit)' },
  },
  {
    name: 'godkjenning',
    path: '/e2e/godkjenning-queue',
    contentTestId: 'godkjenning-queue-list',
    resetPath: '/api/e2e/godkjenning-queue/reset',
  },
  {
    name: 'henvendelser',
    path: '/e2e/henvendelser',
    readyTestId: 'admin-henvendelser',
    contentTestId: 'henvendelser-innspill-row-e2e-innspill-1',
    resetPath: '/api/e2e/henvendelser/reset',
  },
  {
    name: 'brukere',
    path: '/e2e/brukere',
    readyTestId: 'admin-brukere-e2e',
    contentTestId: 'admin-user-open-e2e-user-1',
  },
  {
    name: 'drift',
    path: '/e2e/admin-drift',
    readyTestId: 'admin-drift-e2e-root',
    contentTestId: 'admin-uptime-monitor-1',
  },
];

async function waitForPageReady(page: Page, spec: PageSpec, viewport: 'desktop' | 'mobile') {
  if (spec.readyTestId) {
    await page.getByTestId(spec.readyTestId).waitFor({ state: 'visible', timeout: 90_000 });
  }
  if (spec.contentTestId) {
    const content =
      spec.name === 'brukere'
        ? page
            .getByTestId(
              viewport === 'mobile' ? 'admin-users-mobile-cards' : 'admin-users-desktop-table',
            )
            .getByTestId(spec.contentTestId)
        : page.getByTestId(spec.contentTestId);
    await content.waitFor({ state: 'visible', timeout: 90_000 });
  }
  if (spec.name === 'godkjenning') {
    await page.getByTestId('godkjenning-queue-pending-count').waitFor({
      state: 'visible',
      timeout: 90_000,
    });
  }
  if (spec.readyRole) {
    await page.getByRole(spec.readyRole.role, { name: spec.readyRole.name }).waitFor({
      state: 'visible',
      timeout: 90_000,
    });
  }
  await waitForMotionSettled(page);
}

async function waitForMotionSettled(page: Page) {
  await page.waitForTimeout(MOTION_SETTLE_MS);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

async function resetE2eFixtures(base: string, specs: PageSpec[]) {
  for (const spec of specs) {
    if (!spec.resetPath) continue;
    const res = await fetch(`${base}${spec.resetPath}`, { method: 'POST' });
    if (!res.ok) {
      console.warn('fixture reset failed', spec.resetPath, res.status);
    }
  }
}

async function capturePage(
  page: Page,
  spec: PageSpec,
  suffix: 'desktop' | 'mobile',
) {
  const url = `${baseURL}${spec.path}`;
  await hideDevChrome(page);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForPageReady(page, spec, suffix);

  const opacityProbeId = spec.contentTestId ?? spec.readyTestId;
  if (opacityProbeId) {
    const opacityTarget =
      spec.name === 'brukere' && spec.contentTestId
        ? page
            .getByTestId(
              suffix === 'mobile' ? 'admin-users-mobile-cards' : 'admin-users-desktop-table',
            )
            .getByTestId(spec.contentTestId)
        : page.getByTestId(opacityProbeId);
    const opacity = await opacityTarget.evaluate((el) => {
      let node: HTMLElement | null = el;
      while (node) {
        const value = Number(window.getComputedStyle(node).opacity);
        if (value < 0.5) return value;
        node = node.parentElement;
      }
      return 1;
    });
    if (opacity < 0.5) {
      throw new Error(
        `Page ${spec.name} (${suffix}-${label}) content looks invisible (opacity=${opacity})`,
      );
    }
  }

  const file = path.join(outDir, `${spec.name}-${suffix}-${label}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log('saved', file);
}

await mkdir(outDir, { recursive: true });
await resetE2eFixtures(baseURL, pages);

const browser = await chromium.launch();

for (const { suffix, contextOptions } of [
  { suffix: 'desktop', contextOptions: { viewport: { width: 1280, height: 900 } } },
  {
    suffix: 'mobile',
    contextOptions: { ...devices['iPhone 13'] },
  },
] as const) {
  const context = await browser.newContext(contextOptions);
  await mockSharedAdminApis(context.route.bind(context));
  const page = await context.newPage();
  await hideDevChrome(page);
  for (const spec of pages) {
    await capturePage(page, spec, suffix);
  }
  await context.close();
}

await browser.close();

if (label === 'after') {
  const videoBrowser = await chromium.launch();
  const context = await videoBrowser.newContext({
    viewport: { width: 1280, height: 900 },
    recordVideo: { dir: outDir, size: { width: 1280, height: 900 } },
  });
  await mockSharedAdminApis(context.route.bind(context));
  const page = await context.newPage();
  await hideDevChrome(page);
  await page.goto(`${baseURL}/e2e/admin-statistikk`, { waitUntil: 'domcontentloaded' });
  await waitForPageReady(page, pages[1], 'desktop');
  for (const tabName of ['Engasjement og deling', 'Ytelse og SEO', 'Trafikk og innhold']) {
    await page.getByRole('tab', { name: tabName }).click();
    await waitForMotionSettled(page);
  }
  await page.goto(`${baseURL}/e2e/admin-oversikt`, { waitUntil: 'domcontentloaded' });
  await waitForPageReady(page, pages[0], 'desktop');
  await waitForMotionSettled(page);
  await context.close();
  await videoBrowser.close();
  console.log('demo video in', outDir);
}