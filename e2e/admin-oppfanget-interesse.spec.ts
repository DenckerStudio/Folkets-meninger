import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-oppfanget-interesse';

test.describe('Oppfanget interessesignaler', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_OPPFANGET_INTERESSE_E2E !== '1',
      'Krever FM_ADMIN_OPPFANGET_INTERESSE_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('viser panel med tema og uten stale-varsel', async ({ page }) => {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('oppfanget-interesse-signaler')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Interessesignaler' })).toBeVisible();
    await expect(page.getByText('Laster interessesignaler…')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByTestId('oppfanget-interesse-stale')).toHaveCount(0);
    await expect(page.getByTestId('oppfanget-interesse-topic-row')).toContainText('E2E-test tema');
    await expect(page.getByTestId('oppfanget-interesse-fag-saker')).toBeVisible();
    await expect(page.getByTestId('oppfanget-interesse-fag-sak-row')).toContainText(
      'Selvkjørende biler i EU',
    );
    await expect(page.getByTestId('oppfanget-interesse-fag-sak-row')).toContainText(
      'Teknologi/digitalisering',
    );
    await expect(page.getByTestId('oppfanget-interesse-collected-at')).toContainText('Hentet');

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-oppfanget-interesse.png'),
      fullPage: true,
    });
  });
});