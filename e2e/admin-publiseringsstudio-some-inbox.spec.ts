import { expect, test } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/publiseringsstudio-some-inbox';

test.describe('Publiseringsstudio SoMe-innboks (mobil)', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME_INBOX !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME_INBOX=1 (CI fm-admin-steget).',
    );
  });

  test('390px: gruppering, filtre, vis flere og utvid kort', async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('publiseringsstudio-some-inbox-e2e')).toBeVisible();
    const inbox = page.getByTestId('some-drafts-inbox');
    await expect(inbox).toBeVisible();

    await expect(page.getByTestId('some-drafts-group-x')).toBeVisible();
    await expect(page.getByTestId('some-drafts-group-bluesky')).toBeVisible();
    await expect(page.getByTestId('some-drafts-card-e2e-some-1')).toBeVisible();
    await expect(page.getByTestId('some-drafts-card-e2e-some-6')).toBeVisible();

    const visFlere = page.getByTestId('some-drafts-vis-flere-x');
    await expect(visFlere).toBeVisible();
    await visFlere.scrollIntoViewIfNeeded();
    await visFlere.click();
    await expect(page.getByTestId('some-drafts-group-x')).toHaveAttribute('data-group-expanded', 'true');
    const xCards = page.getByTestId('some-drafts-group-x').locator('[data-testid^="some-drafts-card-"]');
    await expect(xCards).toHaveCount(5);

    await page.getByTestId('some-drafts-filter-status-til_godkjenning').click();
    await expect(page.getByTestId('some-drafts-card-e2e-some-1')).toHaveCount(0);
    await expect(page.getByTestId('some-drafts-card-e2e-some-3')).toBeVisible();

    await page.getByTestId('some-drafts-filter-status-alle').click();
    await page.getByTestId('some-drafts-search').fill('Bluesky-variant');
    await expect(page.getByTestId('some-drafts-card-e2e-some-6')).toBeVisible();
    await expect(page.getByTestId('some-drafts-card-e2e-some-1')).toHaveCount(0);

    const card = page.getByTestId('some-drafts-card-e2e-some-6');
    await card.getByText('Vis full tekst og detaljer').click();
    await expect(card.getByText('Rediger i panelet')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-mobile-after.png'),
      fullPage: true,
    });
  });

  test('desktop: innboks og grupper synlige', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('some-drafts-inbox')).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'some-drafts-desktop-after.png'),
      fullPage: true,
    });
  });
});