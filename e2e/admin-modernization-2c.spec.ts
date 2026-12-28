import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PAGE = '/e2e/modernization-2c';

test.describe('fm-admin modernisering 2C', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    test.skip(
      process.env.FM_ADMIN_MODERNIZATION_2C_E2E !== '1',
      'Krever FM_ADMIN_MODERNIZATION_2C_E2E=1 (CI fm-admin).',
    );
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/modernization-2c/reset`);
    }
  });

  test('innsikt: ett-klikks bloggutkast fra topp-tema og kalender: flytt planlagt dato', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PAGE, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('modernization-2c-e2e')).toBeVisible();

    const blogButton = page
      .getByRole('button', { name: 'Lag bloggutkast' })
      .first();
    await blogButton.click();
    await expect(page.getByText('Utkast lagt i utkastkøen')).toBeVisible({ timeout: 15_000 });

    await blogButton.click();
    await expect(page.getByText('finnes allerede')).toBeVisible();

    const item = page.getByText('E2E SoMe-utkast (planlagt)');
    await item.click();

    await page.getByTestId('kalender-planlegg-dag').click();
    await expect(page.getByText('Planlagt dato er oppdatert')).toBeVisible();

  await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'modernization-2c-innsikt-kalender.png'),
      fullPage: true,
    });

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      const res = await page.request.get(`${base}/api/e2e/modernization-2c/calendar`);
      const json = (await res.json()) as {
        items?: Array<{ id: string; calendarAt: string }>;
      };
      const itemRow = json.items?.find((row) => row.id === 'some:local:e2e-cal-1');
      expect(itemRow?.calendarAt).not.toBe('2026-06-15T06:00:00.000Z');
    }
  });
});