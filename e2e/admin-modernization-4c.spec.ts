import { test, expect } from '@playwright/test';
import path from 'node:path';
import {
  ADMIN_LEGACY_PATH_REDIRECTS,
  adminHubRoutes,
  resolveAdminLegacyRedirect,
} from '../lib/admin/hub-routes';
import { adminHubSections } from '../lib/admin/nav';
import { FM_ADMIN_LEGACY_PROBE_HEADER } from '../lib/admin/legacy-redirects-next';
import { adminDashboardRouteHasPage } from '../lib/admin/admin-app-route-pages';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
const REPO_ROOT = path.join(__dirname, '..');
const E2E_NAV_PATH = '/e2e/admin-hub-nav';
const E2E_GODKJENNING = '/e2e/godkjenning-queue';
const E2E_RESEARCH = '/e2e/admin-oppfanget-interesse';

const LEGACY_PROBE_EXTRAS: Array<{ path: string; search?: string }> = [
  { path: '/dashboard/admin/vurder', search: 'fane=blogg' },
  { path: '/dashboard/admin/verktoy', search: 'tab=kortlenker' },
  { path: '/dashboard/admin/kilder', search: 'kilde=rss' },
  { path: '/dashboard/admin/research/cluster-1' },
  { path: '/dashboard/admin/research/topics/topic-uuid' },
  { path: '/dashboard/admin/sak/sak-uuid' },
];

const LEGACY_PROBE_CASES: Array<{ path: string; search?: string }> = [
  ...ADMIN_LEGACY_PATH_REDIRECTS.map((row) => ({ path: row.sourcePath })),
  ...LEGACY_PROBE_EXTRAS,
];

const HARD_CODED_REDIRECT_EXPECTATIONS: Array<{
  path: string;
  pathname: string;
  searchParams?: Record<string, string>;
}> = [
  {
    path: '/dashboard/admin/sak',
    pathname: '/dashboard/admin/innhold/sak-avstemninger',
  },
  {
    path: '/dashboard/admin/research/cluster-1',
    pathname: '/dashboard/admin/data/research/cluster-1',
  },
  {
    path: '/dashboard/admin/innhold/vekkerklokke-rapport',
    pathname: '/dashboard/admin/godkjenning',
    searchParams: { type: 'vekkerklokke-rapport' },
  },
  {
    path: '/dashboard/admin/hindsight',
    pathname: '/dashboard/admin/data/research',
    searchParams: { verktoy: 'ai-minne' },
  },
];

function probeHeaders() {
  return { [FM_ADMIN_LEGACY_PROBE_HEADER]: '1' };
}

test.describe('fm-admin modernisering 4C', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_MODERNIZATION_4C_E2E !== '1',
      'Krever FM_ADMIN_MODERNIZATION_4C_E2E=1 (CI fm-admin).',
    );
  });

  test('gamle admin-URL-er gir 308 til forventet mål (datadrevet tabell)', async ({ request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    test.skip(!base, 'Mangler PLAYWRIGHT_BASE_URL');

    for (const probe of LEGACY_PROBE_CASES) {
      const expected = resolveAdminLegacyRedirect(
        probe.path,
        probe.search ? `?${probe.search}` : '',
      );
      expect(expected, `mangler mapping for ${probe.path}`).toBeTruthy();

      const [expectedPath] = (expected ?? '').split('?');
      expect(
        adminDashboardRouteHasPage(expectedPath, REPO_ROOT),
        `mål mangler page.tsx: ${expectedPath}`,
      ).toBe(true);

      const url = new URL(probe.path, base);
      if (probe.search) url.search = probe.search;

      const response = await request.get(url.toString(), {
        maxRedirects: 0,
        headers: probeHeaders(),
      });
      expect(response.status(), probe.path).toBe(308);

      const location = response.headers().location;
      expect(location, probe.path).toBeTruthy();
      const resolved = new URL(location!, base);
      const [, expectedQuery] = (expected ?? '').split('?');
      expect(resolved.pathname).toBe(expectedPath);
      if (expectedQuery) {
        const expectedParams = new URLSearchParams(expectedQuery);
        for (const [key, value] of expectedParams) {
          expect(resolved.searchParams.get(key), `${probe.path} ?${key}`).toBe(value);
        }
      }
    }

    for (const row of HARD_CODED_REDIRECT_EXPECTATIONS) {
      const url = new URL(row.path, base);
      const response = await request.get(url.toString(), {
        maxRedirects: 0,
        headers: probeHeaders(),
      });
      expect(response.status(), row.path).toBe(308);
      const resolved = new URL(response.headers().location!, base);
      expect(resolved.pathname, row.path).toBe(row.pathname);
      if (row.searchParams) {
        for (const [key, value] of Object.entries(row.searchParams)) {
          expect(resolved.searchParams.get(key), row.path).toBe(value);
        }
      }
    }
  });

  test('vekkerklokke-rapport-detalj videresendes ikke med 308', async ({ request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    test.skip(!base, 'Mangler PLAYWRIGHT_BASE_URL');

    const detailPath = '/dashboard/admin/innhold/vekkerklokke-rapport/rapport-uuid';
    expect(resolveAdminLegacyRedirect(detailPath, '')).toBeNull();

    const response = await request.get(new URL(detailPath, base).toString(), {
      maxRedirects: 0,
      headers: probeHeaders(),
    });
    expect(response.status(), detailPath).not.toBe(308);
  });

  test('sidemeny: fire grupper og forventede toppunkter', async ({ page }) => {
    await page.goto(E2E_NAV_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 1280, height: 900 });

    const expectedLabels = adminHubSections.map((section) => section.label);
    for (const label of expectedLabels) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    await expect(page.getByRole('link', { name: 'Rapportutkast (vekkerklokke)' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Argumentkart' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Utkastkø' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Publiseringsstudio' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Research' })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-modernization-4c-nav.png'),
      fullPage: true,
    });
  });

  test('vekkerklokke og argumentkart nås fra foreldersider', async ({ page }) => {
    test.skip(
      process.env.FM_GODKJENNING_QUEUE_E2E !== '1' ||
        process.env.FM_ADMIN_OPPFANGET_INTERESSE_E2E !== '1',
      'Krever FM_GODKJENNING_QUEUE_E2E og FM_ADMIN_OPPFANGET_INTERESSE_E2E.',
    );

    await page.goto(E2E_GODKJENNING, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('godkjenning-link-vekkerklokke').click();
    await expect(page).toHaveURL(/type=vekkerklokke-rapport/);
    await expect(page).toHaveURL(
      /\/e2e\/godkjenning-queue|\/dashboard\/admin\/godkjenning/,
    );

    await page.goto(E2E_RESEARCH, { waitUntil: 'domcontentloaded' });
    const argumentkartLink = page.getByTestId('research-link-argumentkart');
    await expect(argumentkartLink).toBeVisible();
    await expect(argumentkartLink).toHaveAttribute(
      'href',
      adminHubRoutes.data.researchArgumentkart,
    );
  });
});