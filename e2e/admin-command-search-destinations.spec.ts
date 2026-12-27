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
    await page.goto(`${BASE}?dest=shlink`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('command-dest-shlink')).toBeVisible();
    await expect(page.getByText('Opprett ny kortlenke')).toBeVisible();
    await expect(page.getByText('e2e-test')).toBeVisible();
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

  test('Brukere: UUID i q viser nøyaktig én brukerrad', async ({ page }) => {
    await page.goto(
      `${BASE}?dest=brukere&q=e2e00000-0000-4000-8000-000000000001`,
      { waitUntil: 'domcontentloaded' },
    );
    await expect(page.getByTestId('command-dest-brukere')).toBeVisible();
    await expect(page.getByTestId('admin-user-focused-row')).toBeVisible();
    await expect(page.getByText('E2E Bruker')).toBeVisible();
  });

  test('Brukere (mobil): UUID i q viser fokusert brukerkort', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${BASE}?dest=brukere&q=e2e00000-0000-4000-8000-000000000001`,
      { waitUntil: 'domcontentloaded' },
    );
    await expect(page.getByTestId('command-dest-brukere')).toBeVisible();
    await expect(page.getByTestId('admin-users-mobile-cards')).toBeVisible();
    const focused = page.getByTestId('admin-user-focused-row');
    await expect(focused).toBeVisible();
    await expect(focused).toContainText('E2E Bruker');
    await expect(page.getByRole('table')).toBeHidden();
  });
});