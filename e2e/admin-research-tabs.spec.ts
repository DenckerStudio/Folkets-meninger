import { test, expect } from '@playwright/test';
import path from 'node:path';
import { adminHubRoutes } from '../lib/admin/hub-routes';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_BASE = '/e2e/admin-research-tabs';

const TABS = [
  { id: 'oppfanget', panelTestId: 'research-e2e-oppfanget-only' },
  { id: 'temaer', panelTestId: 'research-e2e-temaer-only' },
  { id: 'sakssok', panelTestId: 'research-e2e-sakssok-only' },
  { id: 'debatt', panelTestId: 'research-e2e-debatt-only' },
  { id: 'ai-minne', panelTestId: 'research-e2e-ai-minne-only' },
  { id: 'argumentkart', panelTestId: 'research-e2e-argumentkart-only' },
] as const;

async function expectSingleTabBar(page: import('@playwright/test').Page) {
  await expect(page.getByTestId('research-view-tabs')).toHaveCount(1);
}

test.describe('Research hub-faner', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_RESEARCH_TABS_E2E !== '1',
      'Krever FM_ADMIN_RESEARCH_TABS_E2E=1 (CI fm-admin).',
    );
  });

  for (const tab of TABS) {
    test(`fanen ${tab.id} viser én tabrad og kun sitt panel (desktop)`, async ({ page }) => {
      await page.goto(`${E2E_BASE}?tab=${tab.id}`, { waitUntil: 'domcontentloaded' });
      await page.setViewportSize({ width: 1280, height: 900 });

      await expectSingleTabBar(page);
      await expect(page.getByTestId(`research-panel-${tab.id}`)).toBeVisible();
      await expect(page.getByTestId(tab.panelTestId)).toBeVisible();

      for (const other of TABS) {
        if (other.id === tab.id) continue;
        await expect(page.getByTestId(other.panelTestId)).toHaveCount(0);
      }

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `research-tab-${tab.id}-desktop.png`),
        fullPage: true,
      });
    });

    test(`fanen ${tab.id} viser én tabrad og kun sitt panel (mobil)`, async ({ page }) => {
      await page.goto(`${E2E_BASE}?tab=${tab.id}`, { waitUntil: 'domcontentloaded' });
      await page.setViewportSize({ width: 390, height: 844 });

      await expectSingleTabBar(page);
      await expect(page.getByTestId(tab.panelTestId)).toBeVisible();

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `research-tab-${tab.id}-mobile.png`),
        fullPage: true,
      });
    });
  }

  test('argumentkart-lenken peker på kanonisk rute', async ({ page }) => {
    await page.goto(`${E2E_BASE}?tab=oppfanget`, { waitUntil: 'domcontentloaded' });
    const link = page.getByTestId('research-link-argumentkart');
    await expect(link).toHaveAttribute('href', adminHubRoutes.data.researchArgumentkart);
  });
});