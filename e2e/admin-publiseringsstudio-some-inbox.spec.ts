import { expect, test } from '@playwright/test';
import path from 'node:path';
import type { SomeDraftRow } from '../lib/admin/publishing-studio/service';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/publiseringsstudio-some-inbox';
const MAX_PAGE_HEIGHT_PX = 2000;

async function dockTopY(page: import('@playwright/test').Page): Promise<number> {
  const dock = page.getByTestId('admin-mobile-bottom-nav');
  await expect(dock).toBeVisible();
  const box = await dock.boundingBox();
  expect(box).not.toBeNull();
  return box!.y;
}

async function assertTwoCaseRowsAboveDock(page: import('@playwright/test').Page): Promise<void> {
  const dockY = await dockTopY(page);
  const caseRows = page.locator('[data-testid^="some-case-inbox-row-"]');
  await expect(caseRows.first()).toBeVisible();
  await expect(caseRows.nth(1)).toBeVisible();
  const listItem = page.locator('[data-admin-animated-group] > li').nth(1);
  await expect(listItem).toBeVisible();
  const itemBox = await listItem.boundingBox();
  expect(itemBox).not.toBeNull();
  if (itemBox) {
    expect(itemBox.y + itemBox.height).toBeLessThanOrEqual(dockY + 2);
  }
}

test.describe('Publiseringsstudio SoMe-innboks (mobil)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME_INBOX=1 (CI fm-admin-steget).',
    );
  });

  test('390px: produksjons-header, koblingsadvarsel, to rader over dock', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 2, name: 'Publiseringsstudio' })).toBeVisible();
    await expect(page.getByTestId('publiseringsstudio-some-inbox-e2e')).toBeVisible();
    await expect(page.getByTestId('publishing-integration-status-banner-compact')).toBeVisible();

    const inbox = page.getByTestId('some-drafts-inbox');
    await expect(inbox).toBeVisible();

    const sticky = page.getByTestId('some-drafts-sticky-filters');
    const stickyBox = await sticky.boundingBox();
    expect(stickyBox?.height ?? 999).toBeLessThan(175);

    await assertTwoCaseRowsAboveDock(page);

    for (const platform of ['alle', 'x', 'bluesky', 'facebook', 'linkedin'] as const) {
      await expect(page.getByTestId(`some-drafts-filter-platform-${platform}`)).toBeVisible();
    }
    for (const status of [
      'alle',
      'draft',
      'til_godkjenning',
      'godkjent',
      'scheduled',
      'avvist',
    ] as const) {
      await expect(page.getByTestId(`some-drafts-filter-status-${status}`)).toBeVisible();
    }

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-first-screen.png'),
      fullPage: false,
    });

    await page.getByTestId('some-drafts-filter-status-godkjent').click();
    await expect(page.getByTestId('some-drafts-counter')).toContainText('av');
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-filtered.png'),
      fullPage: false,
    });
    await page.getByTestId('some-drafts-filter-status-alle').click();

    const secondRow = page.locator('[data-testid^="some-case-inbox-row-"]').nth(1);
    await secondRow.click();
    const sheet = page.getByTestId('some-draft-editor-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('some-draft-editor-panel')).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-sheet-open.png'),
      fullPage: false,
    });

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    const visFlere = page.getByTestId('some-case-inbox-vis-flere');
    if (await visFlere.isVisible()) {
      await visFlere.click();
      await expect(page.locator('[data-testid^="some-case-inbox-row-"]')).toHaveCount(10);
    }

    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(pageHeight).toBeLessThanOrEqual(MAX_PAGE_HEIGHT_PX);

    await page.getByRole('tab', { name: 'Bloggutkast' }).click();
    await expect(page.getByRole('heading', { name: 'Bloggutkast til vurdering' })).toBeVisible();
    await page.getByRole('tab', { name: 'SoMe' }).click();
    await expect(inbox).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-after.png'),
      fullPage: true,
    });
  });

  test('390px: redusert bevegelse — li fullt synlige', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    const listItem = page.locator('[data-admin-animated-group] > li').first();
    await expect(listItem).toBeVisible();
    const opacity = await listItem.evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(opacity)).toBeGreaterThanOrEqual(0.99);
    const translate = await listItem.evaluate((el) => getComputedStyle(el).transform);
    expect(translate === 'none' || translate.includes('matrix(1, 0, 0, 1, 0, 0)')).toBeTruthy();
  });

  test('390px: redigering lagrer før utkastkø og overflow er klikkbar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    const patchBodies: Array<Record<string, unknown>> = [];

    await page.route('**/api/admin/publishing-studio/some-drafts/**', async (route) => {
      const request = route.request();
      if (request.method() !== 'PATCH') {
        await route.continue();
        return;
      }
      const body = request.postDataJSON() as Record<string, unknown>;
      patchBodies.push(body);
      const id = request.url().split('/').pop()?.split('?')[0] ?? 'e2e-some-case-1-primary';
      const draft: Partial<SomeDraftRow> = {
        id,
        channel: 'x',
        workflowStatus:
          body.workflow_status === 'til_godkjenning' ? 'til_godkjenning' : 'draft',
        bodyText: typeof body.body_text === 'string' ? body.body_text : 'Oppdatert tekst fra test',
        threadParts: [
          {
            partIndex: 0,
            bodyText:
              typeof body.body_text === 'string' ? body.body_text : 'Oppdatert tekst fra test',
          },
        ],
        hashtags: [],
        relatedKind: 'sak',
        relatedId: 'energi-2030',
        relatedTitle: 'Energi og nett i 2030',
        scheduledAt: null,
        qualityGate: { ok: true, reasons: [] },
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ draft }),
      });
    });

    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await page.getByTestId('some-case-inbox-row-sak-energi-2030').click();
    const sheet = page.getByTestId('some-draft-editor-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('some-draft-editor-primary')).toHaveText(/Send til utkastkø/);

    const edited = 'Oppdatert SoMe-tekst fra Playwright-test.';
    await sheet.getByLabel('Del 1', { exact: true }).fill(edited);

    await sheet.getByTestId('some-draft-editor-overflow').click();
    await expect(page.getByRole('menuitem', { name: 'Lagre utkast' })).toBeVisible();

    await sheet.getByTestId('some-draft-editor-primary').click();
    await expect
      .poll(() => patchBodies.filter((b) => typeof b.body_text === 'string').length)
      .toBeGreaterThanOrEqual(1);
    const saveBody = patchBodies.find((b) => typeof b.body_text === 'string');
    expect(saveBody?.body_text).toBe(edited);

    await expect
      .poll(() => patchBodies.some((b) => b.workflow_status === 'til_godkjenning'))
      .toBe(true);
  });

  test('390px: publiseringsdialog over bunnark', async ({ page }) => {
    await page.addInitScript(() => {
      window.confirm = () => true;
    });
    await page.route('**/api/admin/publishing-studio/publish**', async (route) => {
      await route.abort();
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-testid^="some-case-inbox-row-"]').first().click();
    const sheet = page.getByTestId('some-draft-editor-sheet');
    await expect(sheet).toBeVisible();
    await sheet.getByTestId('some-draft-editor-overflow').click();
    await page.getByRole('menuitem', { name: /Publiser sak/ }).click();
    const modal = page.getByTestId('some-publish-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveCSS('z-index', '70');
    await modal.getByRole('button', { name: 'Lukk' }).click();
    await expect(modal).toBeHidden();
  });

  test('desktop: innboks, kanalbytter og editor', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('some-drafts-inbox')).toBeVisible();
    const desktopPanel = page.locator('.lg\\:block').getByTestId('some-draft-editor-panel');
    await expect(desktopPanel).toBeVisible();
    await expect(page.getByTestId('some-motor-collapsible').getByRole('button').first()).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await page.getByTestId('some-case-inbox-row-sak-energi-2030').click();
    await expect(page.getByTestId('some-draft-case-channel-switcher')).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-desktop-after.png'),
      fullPage: true,
    });
  });
});