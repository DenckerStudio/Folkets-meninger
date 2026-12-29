import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-sakssok';

test.describe('Admin sakssøk', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_SAKSSOK_E2E !== '1',
      'Krever FM_ADMIN_SAKSSOK_E2E=1 (CI fm-admin).',
    );
  });

  test('viser saksmappe med kilder og kladd-knapper', async ({ page }) => {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('sakssok-dossier-sections')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-status')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-regulation')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-for')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-against')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-positions')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-timeline')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-gaps')).toBeVisible();
    await expect(page.getByTestId('sakssok-section-receipt')).toBeVisible();

    const claims = page.getByTestId('sakssok-claim');
    const count = await claims.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      await expect(claims.nth(i).getByRole('link', { name: 'Kilde' })).toBeVisible();
      await expect(claims.nth(i)).toContainText(/\d{4}-\d{2}-\d{2}|Dato ukjent/);
    }

    await expect(page.getByTestId('sakssok-missing-counterpart')).toBeVisible();
    await expect(page.getByTestId('sakssok-blog-draft-button')).toBeVisible();
    await expect(page.getByTestId('sakssok-poll-draft-button')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-sakssok.png'),
      fullPage: true,
    });
  });
});