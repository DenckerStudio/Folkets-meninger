import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PAGE = '/e2e/godkjenning-queue';

test.describe('Admin utkastkø (samlet kø)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_GODKJENNING_QUEUE_E2E !== '1',
      'Krever FM_GODKJENNING_QUEUE_E2E=1 (CI fm-admin).',
    );
  });

  test('desktop: filtrer, split-view, rediger og batch-godkjenn sammendrag', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${E2E_PAGE}?type=vurdering`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-godkjenning-page')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();

    const summaryKey = 'sammendrag--e2e-issue-1';
    await page.getByTestId(`godkjenning-open-${summaryKey}`).click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-light.png'),
      fullPage: true,
    });

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-dark.png'),
      fullPage: true,
    });

    await page.getByTestId('godkjenning-batch-sammendrag--e2e-issue-1').check();
    await page.getByTestId('godkjenning-batch-bar').getByRole('button', { name: /Godkjenn valgte/ }).click();
    await expect(page.getByText(/Godkjente 1 utkast/)).toBeVisible();
  });

  test('mobil: åpne utkast og se handlingsfelt', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });

    await page.getByTestId('godkjenning-open-blogginnlegg--e2e-blog-1').click();
    await expect(page.getByTestId('godkjenning-review-slot')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'light' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-light.png'),
      fullPage: true,
    });

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-dark.png'),
      fullPage: true,
    });
  });
});