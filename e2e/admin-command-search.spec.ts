import { expect, test } from '@playwright/test';
import path from 'node:path';
const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-command-menu';

test.describe('Admin kommandomeny (globalt søk)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_COMMAND_SEARCH_E2E !== '1',
      'Krever FM_ADMIN_COMMAND_SEARCH_E2E=1 (CI fm-admin-steget).',
    );
  });

  async function openCommandMenu(page: import('@playwright/test').Page) {
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-command-menu-e2e')).toBeVisible();
    await page.locator('header').getByRole('button', { name: 'Søk og hopp til' }).click();
    await expect(page.getByPlaceholder('Søk eller skriv en handling…')).toBeVisible();
  }

  test('desktop: finn sak, utkast og minne og naviger', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openCommandMenu(page);

    const input = page.getByPlaceholder('Søk eller skriv en handling…');
    await input.fill('e2e sak');

    await expect(page.getByText('E2E — Lov om prøve saker')).toBeVisible();
    await expect(page.getByText('E2E bloggutkast til godkjenning')).toBeVisible();
    await expect(page.getByText('E2E: avtale om manuell publisering')).toBeVisible();

    await page.getByText('E2E — Lov om prøve saker').click();
    await expect(page).toHaveURL(/navigasjon=sak/);
    await expect(page.getByTestId('command-nav-landmark')).toContainText('e2e-sak-12345');

    await openCommandMenu(page);
    await input.fill('e2e utkast');
    await page.getByText('E2E bloggutkast til godkjenning').click();
    await expect(page).toHaveURL(/navigasjon=utkast/);
    await expect(page.getByTestId('command-nav-landmark')).toContainText('blogginnlegg:e2e-draft-99');

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-command-search-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil: søkeknapp og navigasjon til Hindsight-minne', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openCommandMenu(page);

    await page.getByPlaceholder('Søk eller skriv en handling…').fill('e2e minne');
    await page.getByText('E2E: avtale om manuell publisering').click();
    await expect(page).toHaveURL(/navigasjon=minne/);
    await expect(page.getByTestId('command-nav-landmark')).toContainText('e2e-hindsight-memory-1');

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-command-search-mobile.png'),
      fullPage: true,
    });
  });

  test('uten innlogging: command-search API avvises', async ({ request }) => {
    const base = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3002';
    const res = await request.get(`${base}/api/admin/command-search?q=test`);
    expect(res.status()).toBe(401);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toBeTruthy();
  });
});