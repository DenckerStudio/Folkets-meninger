import { test, expect, type Page } from '@playwright/test';
import { PREFERENCE_KEYS } from '../lib/preferences/keys';
import { SUPPORT_POOL_E2E_FIXTURE_POOL } from '../lib/stemme-plus/support-pool-e2e-fixture';

const donationsEnabled =
  process.env.FM_PUBLIC_DONATIONS_ENABLED === '1' ||
  process.env.FM_PUBLIC_DONATIONS_ENABLED === 'true';

const supportPoolFixtureEnabled =
  process.env.FM_SUPPORT_POOL_E2E_FIXTURE === '1' ||
  process.env.FM_SUPPORT_POOL_E2E_FIXTURE === 'true';

async function installSupportPoolFixture(page: Page) {
  if (!supportPoolFixtureEnabled) return;
  await page.route('**/api/stemme-plus/support-pool', (route) => {
    route.fulfill({ contentType: 'application/json', json: { pool: SUPPORT_POOL_E2E_FIXTURE_POOL } });
  });
}

async function setThemeMode(page: Page, mode: 'light' | 'dark') {
  await page.evaluate(
    ({ storageKey, mode: nextMode }) => {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ theme: nextMode, motion: 'system', sakTooltips: true }),
      );
      document.documentElement.classList.toggle('dark', nextMode === 'dark');
      document.documentElement.dataset.theme = nextMode;
    },
    { storageKey: PREFERENCE_KEYS.app.preferences, mode },
  );
}

test.describe('tillitssider layout', () => {
  test('personvern viser pill-navigasjon med aktiv side', async ({ page }) => {
    await page.goto('/personvern');
    await expect(
      page.getByRole('navigation', { name: 'Tillit og åpenhet – relaterte sider' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Personvern og infrastruktur' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

test.describe('støtteside /stott', () => {
  test.skip(!donationsEnabled, 'Kjører kun når FM_PUBLIC_DONATIONS_ENABLED=1 i CI/dev');

  test('viser beløpsvalg uten tillit-navigasjon', async ({ page }) => {
    await installSupportPoolFixture(page);
    const res = await page.goto('/stott');
    expect(res?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: 'Støtt Folkets Meninger', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Velg beløp' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fortsett til betaling' })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Tillit og åpenhet – relaterte sider' }),
    ).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Personvern og infrastruktur' })).toHaveCount(0);

    if (supportPoolFixtureEnabled) {
      await expect(
        page.getByRole('heading', {
          name: 'Oppgradering av sikkerhet & driftskostnader',
        }),
      ).toBeVisible();
      await expect(page.getByText(/Innsamlingen starter/i)).toBeVisible();
    }
  });

  test('bruker semantiske farger i lys og mørk modus', async ({ page }) => {
    await page.goto('/stott');

    for (const mode of ['light', 'dark'] as const) {
      await setThemeMode(page, mode);
      await expect
        .poll(async () => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(mode === 'dark');

      const hardcodedHexClasses = await page.locator('main').evaluate((main) =>
        [...main.querySelectorAll('[class]')].some((node) =>
          /#f7f8fb|#00205b\/10/i.test((node as HTMLElement).className),
        ),
      );
      expect(hardcodedHexClasses).toBe(false);
    }
  });
});