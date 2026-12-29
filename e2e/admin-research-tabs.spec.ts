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

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    const shell =
      document.querySelector('[data-testid="research-e2e-admin-shell"]') ?? document.documentElement;
    return shell.scrollWidth > shell.clientWidth + 1;
  });
  expect(overflow).toBe(false);
}

async function expectPanelOpaque(page: import('@playwright/test').Page, testId: string) {
  const panel = page.getByTestId(testId);
  await expect(panel).toBeVisible();
  await expect
    .poll(async () => {
      return panel.evaluate((el) => {
        const opacity = window.getComputedStyle(el).opacity;
        return opacity === '1' || Number.parseFloat(opacity) >= 0.99;
      });
    })
    .toBe(true);
}

async function settleMotion(page: import('@playwright/test').Page) {
  await page.waitForTimeout(400);
}

async function expectActiveResearchTabFullyVisible(page: import('@playwright/test').Page) {
  const nav = page.getByTestId('research-view-tabs');
  await expect(nav).toBeVisible();
  const activeTab = nav.locator('[aria-current="page"]');
  await expect(activeTab).toBeVisible();
  await expect
    .poll(async () => {
      return activeTab.evaluate((tab) => {
        const navEl = tab.closest('nav');
        if (!navEl) return false;
        const navRect = navEl.getBoundingClientRect();
        const tabRect = tab.getBoundingClientRect();
        const overlap =
          Math.min(tabRect.right, navRect.right) - Math.max(tabRect.left, navRect.left);
        return overlap >= tabRect.width * 0.9;
      });
    })
    .toBe(true);
}

async function expectInteresseSignalerMobileLayout(page: import('@playwright/test').Page) {
  const section = page.getByTestId('oppfanget-interesse-signaler');
  await expect(section).toBeVisible();
  await expect(section.getByTestId('oppfanget-interesse-topics-table')).toBeHidden();
  const cards = section.getByTestId('oppfanget-interesse-topic-card');
  await expect(cards.first()).toBeVisible();
  const layoutOk = await section.evaluate((root) => {
    const table = root.querySelector('[data-testid="oppfanget-interesse-topics-table"]');
    if (table && window.getComputedStyle(table).display !== 'none') return false;

    const cardEls = [
      ...root.querySelectorAll<HTMLElement>('[data-testid="oppfanget-interesse-topic-card"]'),
    ];
    const cardRects = cardEls.map((el) => el.getBoundingClientRect());
    for (let i = 0; i < cardRects.length - 1; i += 1) {
      if (cardRects[i].bottom > cardRects[i + 1].top + 1) return false;
    }

    for (const card of cardEls) {
      const pairs = [...card.querySelectorAll<HTMLElement>('dt, dd')];
      for (const el of pairs) {
        const rect = el.getBoundingClientRect();
        const text = (el.textContent ?? '').trim();
        if (text.length >= 4 && rect.width < 24) return false;
      }
      const labels = [...card.querySelectorAll<HTMLElement>('dt')];
      const values = [...card.querySelectorAll<HTMLElement>('dd')];
      for (let i = 0; i < labels.length; i += 1) {
        const labelRect = labels[i].getBoundingClientRect();
        const valueRect = values[i]?.getBoundingClientRect();
        if (!valueRect) continue;
        const verticalOverlap =
          Math.min(labelRect.bottom, valueRect.bottom) - Math.max(labelRect.top, valueRect.top);
        if (verticalOverlap > 2 && labelRect.right > valueRect.left + 4) {
          return false;
        }
      }
    }
    return true;
  });
  expect(layoutOk).toBe(true);
}

async function expectInsightStatLabelsReadable(page: import('@playwright/test').Page) {
  const labels = page.getByTestId('research-insight-stat-label');
  const count = await labels.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    const label = labels.nth(i);
    const ok = await label.evaluate((el) => {
      const text = (el.textContent ?? '').trim();
      if (text.length < 2) return true;
      const rect = el.getBoundingClientRect();
      return rect.width >= 28;
    });
    expect(ok).toBe(true);
  }
}

test.describe('Research hub-faner', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_RESEARCH_TABS_E2E !== '1',
      'Krever FM_ADMIN_RESEARCH_TABS_E2E=1 (CI fm-admin).',
    );
  });

  test('E2E-siden bruker admin-skall med sidebar', async ({ page }) => {
    await page.goto(`${E2E_BASE}?tab=oppfanget`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('research-e2e-admin-shell')).toBeVisible();
  });

  for (const tab of TABS) {
    test(`fanen ${tab.id} viser én tabrad og kun sitt panel (desktop)`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`${E2E_BASE}?tab=${tab.id}`, { waitUntil: 'networkidle' });

      await expectSingleTabBar(page);
      await expectPanelOpaque(page, `research-panel-${tab.id}`);
      await expect(page.getByTestId(tab.marker)).toBeVisible({ timeout: 15_000 });

      for (const foreignId of ISOLATION[tab.id]) {
        await expect(page.getByTestId(foreignId)).toHaveCount(0);
      }

      if (tab.id === 'sakssok') {
        await expect(page.getByTestId('sakssok-history-list')).toBeVisible();
        await expect(page.getByTestId('sakssok-dossier-sections')).toBeVisible();
        const lastStep = page.locator('[data-slot="timeline-item"][data-completed]').last();
        await expect(lastStep).toBeVisible();
      }

      if (tab.id === 'temaer') {
        await expect(page.getByText('Kunne ikke hente temaklynger')).toHaveCount(0);
      }

      if (tab.id === 'ai-minne') {
        await expect(page.getByText('Laster Hindsight')).toHaveCount(0);
        await expect(page.getByTestId('admin-hindsight-banks-table')).toBeVisible();
      }

      if (tab.id === 'debatt') {
        await expect(page.getByRole('heading', { name: 'Sakgrunn' })).toBeVisible();
        await expect(page.getByText('## Sakgrunn')).toHaveCount(0);
        await expect(page.getByText('Utkast').first()).toBeVisible();
        await expect(page.getByText(/^draft$/i)).toHaveCount(0);
      }

      if (tab.id === 'oppfanget') {
        await expect(page.getByTestId('oppfanget-interesse-signaler')).toBeVisible();
        const oppfanget = await page.getByTestId('research-oppfanget-root').textContent();
        expect(oppfanget).toMatch(/\d+/);
      }

      await settleMotion(page);
      await expectNoHorizontalOverflow(page);

      await page.screenshot({
        path: path.join(ARTIFACT_DIR, `research-tab-${tab.id}-desktop.png`),
        fullPage: true,
      });
    });

    test(`fanen ${tab.id} viser én tabrad og kun sitt panel (mobil)`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${E2E_BASE}?tab=${tab.id}`, { waitUntil: 'networkidle' });

      await expectSingleTabBar(page);
      await expectPanelOpaque(page, `research-panel-${tab.id}`);
      await expect(page.getByTestId(tab.marker)).toBeVisible();

      await settleMotion(page);
      await expectNoHorizontalOverflow(page);
      await expectActiveResearchTabFullyVisible(page);

      if (tab.id === 'oppfanget') {
        await expectInsightStatLabelsReadable(page);
        await expectInteresseSignalerMobileLayout(page);
        await expect(page.getByTestId('research-view-tabs-scroll-hint')).toBeVisible();
      }

      if (tab.id === 'ai-minne') {
        await expect(page.getByTestId('admin-hindsight-control-plane-link')).toBeVisible();
      }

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