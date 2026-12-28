import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { mockAdminOversikt } from './fixtures/admin-oversikt-mocks';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-oversikt';

async function mockOversiktApi(page: Page) {
  await page.route('**/api/admin/oversikt', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOversikt),
    });
  });
}

test.describe('Admin oversikt — Dagens gjøremål', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_OVERSIKT_E2E !== '1',
      'Krever FM_ADMIN_OVERSIKT_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('desktop: utkast, helse og åpne neste', async ({ page }) => {
    await mockOversiktApi(page);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 1280, height: 900 });

    await expect(page.getByTestId('admin-dagens-gjoremal')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-draft-blogginnlegg')).toContainText('2');
    await expect(page.getByTestId('admin-oversikt-health-strip')).toBeVisible();
    await expect(page.getByText('Utilgjengelig').first()).toBeVisible();

    const nextLink = page.getByTestId('admin-oversikt-apne-neste-blogginnlegg');
    await expect(nextLink).toBeVisible();
    await expect(nextLink).toHaveAttribute(
      'href',
      '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=blogginnlegg:e2e-1',
    );
    await nextLink.click();
    await expect(page).toHaveURL(/auth\/login\?next=.*redaksjonspult%2Fgjennomgang/);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await page.route('**/e2e/godkjenning-queue**', async (route) => {
      const url = new URL(route.request().url());
      const item = url.searchParams.get('item');
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<html><body><main data-testid="mock-godkjenning-destination" data-item="${item ?? ''}">Utkastkø</main></body></html>`,
      });
    });

    const mockWithGodkjenningNext = {
      ...mockAdminOversikt,
      drafts: {
        ...mockAdminOversikt.drafts,
        items: mockAdminOversikt.drafts.items.map((draft) =>
          draft.bucketId === 'blogginnlegg'
            ? {
                ...draft,
                nextHref: '/e2e/godkjenning-queue?item=blogginnlegg%3Ae2e-1',
              }
            : draft,
        ),
      },
    };
    await page.route('**/api/admin/oversikt', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockWithGodkjenningNext),
      });
    });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    const adminNext = page.getByTestId('admin-oversikt-apne-neste-blogginnlegg');
    await adminNext.click();
    await expect(page).toHaveURL(/item=blogginnlegg(%3A|:)e2e-1/);
    await expect(page.getByTestId('mock-godkjenning-destination')).toHaveAttribute(
      'data-item',
      'blogginnlegg:e2e-1',
    );
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-oversikt-personvern-warning')).toBeVisible();
    await expect(page.getByText('210')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-oversikt-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil 390x844', async ({ page }) => {
    await mockOversiktApi(page);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 390, height: 844 });

    await expect(page.getByTestId('admin-dagens-gjoremal')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-apne-neste-debattutkast')).toBeVisible();

    const nextDebatt = page.getByTestId('admin-oversikt-apne-neste-debattutkast');
    await expect(nextDebatt).toHaveAttribute(
      'href',
      '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=debattutkast:e2e-2',
    );
    await nextDebatt.click();
    await expect(page).toHaveURL(/auth\/login\?next=.*redaksjonspult%2Fgjennomgang/);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-oversikt-mobile-390.png'),
      fullPage: true,
    });
  });
});