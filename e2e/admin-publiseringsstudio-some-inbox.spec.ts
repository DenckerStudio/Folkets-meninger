import { expect, test } from '@playwright/test';
import path from 'node:path';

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

test.describe('Publiseringsstudio SoMe-innboks (mobil)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME_INBOX=1 (CI fm-admin-steget).',
    );
  });

  test('390px: første skjerm i admin-skall, filtre, ark og redigeringsark', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('publiseringsstudio-some-inbox-e2e')).toBeVisible();
    await expect(page.getByTestId('admin-mobile-bottom-nav')).toBeVisible();
    const dockY = await dockTopY(page);

    const inbox = page.getByTestId('some-drafts-inbox');
    await expect(inbox).toBeVisible();

    const sticky = page.getByTestId('some-drafts-sticky-filters');
    const stickyBox = await sticky.boundingBox();
    expect(stickyBox?.height ?? 999).toBeLessThan(182);

    const caseRows = page.locator('[data-testid^="some-case-inbox-row-"]');
    await expect(caseRows.first()).toBeVisible();
    await expect(caseRows.nth(1)).toBeVisible();

    const secondRow = caseRows.nth(1);
    const listItem = page.locator('[data-admin-animated-group] > li').nth(1);
    await expect(listItem).toBeVisible();
    const itemBox = await listItem.boundingBox();
    expect(itemBox).not.toBeNull();
    if (itemBox) {
      expect(itemBox.y + itemBox.height).toBeLessThanOrEqual(dockY + 2);
    }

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
      await expect(caseRows).toHaveCount(10);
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

  test('desktop: innboks og grupper synlige', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('some-drafts-inbox')).toBeVisible();
    await expect(page.locator('.lg\\:block').getByTestId('some-draft-editor-panel')).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-desktop-after.png'),
      fullPage: true,
    });
  });
});