import { expect, test } from '@playwright/test';

const BASE = '/e2e/command-search-destinations';

test.describe('Admin kommandomeny — ekte destinasjonspaneler (E2E)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_COMMAND_SEARCH_E2E !== '1',
      'Krever FM_ADMIN_COMMAND_SEARCH_E2E=1.',
    );
  });

  test('Publiseringsstudio-kortlenker: Shlink-panel viser liste', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${BASE}?dest=shlink`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('command-dest-shlink')).toBeVisible();
    await expect(page.getByText('Opprett ny kortlenke')).toBeVisible();
    const shlinkList = page.getByTestId('admin-shlink-short-urls');
    await expect(shlinkList).toBeVisible();
    // Responsiv tabell: samme rad i kort (md:hidden) og tabell — kun den synlige visningen testes.
    await expect(
      shlinkList.getByTestId('admin-shlink-short-urls-table').getByRole('link', { name: /e2e-test/ }),
    ).toBeVisible();
    await expect(shlinkList.getByTestId('admin-shlink-short-urls-cards')).toBeHidden();
  });

  test('Hindsight-panel: valgt minne lastes fra ID', async ({ page }) => {
    await page.goto(
      `${BASE}?dest=hindsight&verktoy=ai-minne&minne=e2e-hindsight-memory-1`,
      { waitUntil: 'domcontentloaded' },
    );
    await expect(page.getByTestId('command-dest-hindsight')).toBeVisible();
    const focusedMemory = page.getByTestId('hindsight-focused-memory');
    await expect(focusedMemory).toBeVisible();
    await expect(focusedMemory).toContainText('E2E: avtale om manuell publisering');
  });

  test('Brukere (desktop): UUID i ?q= åpner skuff, ikke søkefelt', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const userId = 'e2e00000-0000-4000-8000-000000000001';
    await page.goto(`${BASE}?dest=brukere&q=${userId}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('command-dest-brukere')).toBeVisible();
    await expect(page.getByLabel('Søk brukere')).toHaveValue('');
    await expect(page.getByTestId('admin-user-detail-sheet')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'E2E Bruker' })).toBeVisible();
    await expect(page.getByTestId('admin-users-desktop-table')).toBeVisible();
  });

  test('Brukere (mobil): UUID i ?q= åpner skuff, ikke søkefelt', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const userId = 'e2e00000-0000-4000-8000-000000000001';
    await page.goto(`${BASE}?dest=brukere&q=${userId}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('command-dest-brukere')).toBeVisible();
    await expect(page.getByLabel('Søk brukere')).toHaveValue('');
    await expect(page.getByTestId('admin-users-mobile-cards')).toBeVisible();
    await expect(page.getByTestId('admin-user-detail-sheet')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'E2E Bruker' })).toBeVisible();
    await expect(page.getByRole('table')).toBeHidden();
  });
});