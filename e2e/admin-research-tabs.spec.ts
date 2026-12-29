import { test, expect } from '@playwright/test';
import path from 'node:path';
import { adminHubRoutes } from '../lib/admin/hub-routes';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_BASE = '/e2e/admin-research-tabs';

const TABS = [
  { id: 'oppfanget', marker: 'research-oppfanget-root' },
  { id: 'temaer', marker: 'research-temaer-root' },
  { id: 'sakssok', marker: 'research-sakssok-root' },
  { id: 'debatt', marker: 'research-debatt-root' },
  { id: 'ai-minne', marker: 'research-ai-minne-root' },
  { id: 'argumentkart', marker: 'research-argumentkart-root' },
] as const;

const ISOLATION: Record<(typeof TABS)[number]['id'], string[]> = {
  oppfanget: ['research-temaer-root', 'sakssok-history-list', 'research-debatt-root'],
  temaer: ['research-oppfanget-root', 'sakssok-dossier-sections'],
  sakssok: ['research-oppfanget-root', 'research-temaer-root'],
  debatt: ['sakssok-history-list', 'research-oppfanget-root'],
  'ai-minne': ['research-oppfanget-root', 'sakssok-history-list'],
  argumentkart: ['research-oppfanget-root', 'sakssok-history-list'],
};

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
      await expect(page.getByTestId(tab.marker)).toBeVisible({ timeout: 15_000 });

      for (const foreignId of ISOLATION[tab.id]) {
        await expect(page.getByTestId(foreignId)).toHaveCount(0);
      }

      if (tab.id === 'sakssok') {
        await expect(page.getByTestId('sakssok-history-list')).toBeVisible();
        await expect(page.getByTestId('sakssok-dossier-sections')).toBeVisible();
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
      await expect(page.getByTestId(tab.marker)).toBeVisible();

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

  test('ai-minne viser ikke oppfanget-listen', async ({ page }) => {
    await page.goto(`${E2E_BASE}?tab=ai-minne`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('research-ai-minne-root')).toBeVisible();
    await expect(page.getByTestId('research-oppfanget-root')).toHaveCount(0);
  });
});