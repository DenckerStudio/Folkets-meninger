import { expect, test } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/publiseringsstudio-some-inbox';
const MAX_PAGE_HEIGHT_PX = 2500;

test.describe('Publiseringsstudio SoMe-innboks (mobil)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME_INBOX=1 (CI fm-admin-steget).',
    );
  });

  test('390px: første skjerm, filtre, ark og redigeringsark', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('publiseringsstudio-some-inbox-e2e')).toBeVisible();
    const inbox = page.getByTestId('some-drafts-inbox');
    await expect(inbox).toBeVisible();

    const sticky = page.getByTestId('some-drafts-sticky-filters');
    const stickyBox = await sticky.boundingBox();
    expect(stickyBox?.height ?? 999).toBeLessThan(179);

    const draftCards = page.locator('[data-testid^="some-drafts-card-"]');
    await expect(draftCards.first()).toBeVisible();
    await expect(draftCards.nth(1)).toBeVisible();

    const secondCard = draftCards.nth(1);
    const secondBox = await secondCard.boundingBox();
    expect(secondBox).not.toBeNull();
    if (secondBox) {
      expect(secondBox.y + secondBox.height).toBeLessThanOrEqual(844 + 4);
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

    await draftCards.first().click();
    const sheet = page.getByTestId('some-draft-editor-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('some-draft-editor-panel')).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-sheet-open.png'),
      fullPage: false,
    });

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    const visFlere = page.getByTestId('some-drafts-vis-flere-x');
    const xGroup = page.getByTestId('some-drafts-group-x');
    if (await visFlere.isVisible()) {
      await visFlere.click();
      await expect(xGroup.locator('[data-testid^="some-drafts-card-"]')).toHaveCount(4);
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

  test('390px: redusert bevegelse — kort fullt synlige', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    const card = page.locator('[data-testid^="some-drafts-card-"]').first();
    await expect(card).toBeVisible();
    const opacity = await card.evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(opacity)).toBeGreaterThanOrEqual(0.99);
    const translate = await card.evaluate((el) => getComputedStyle(el).transform);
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