import { test, expect } from '@playwright/test';

const SAK_WITH_DATA = '200192';

test.describe('Sak — én del-knapp og modal', () => {
  test('kun Del sak øverst; modal med delevalg; ingen duplikat-Del i holdningskortet', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const res = await page.goto(`/dashboard/sak/${SAK_WITH_DATA}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    test.skip(res?.status() === 404, `Sak ${SAK_WITH_DATA} utilgjengelig`);

    await expect(page.getByRole('heading', { name: 'Hva er din holdning?' })).toBeVisible({
      timeout: 60_000,
    });

    const stanceSection = page.locator('#sak-holdning');
    await expect(stanceSection.getByText('Tips andre om saken')).toHaveCount(0);
    await expect(stanceSection.getByRole('button', { name: 'Kopier lenke' })).toHaveCount(0);
    await expect(stanceSection.getByRole('link', { name: 'Del på X' })).toHaveCount(0);

    const shareTriggers = page.getByTestId('sak-share-trigger');
    await expect(shareTriggers).toHaveCount(1);
    await expect(shareTriggers.first()).toBeVisible();

    await shareTriggers.first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Kopier lenke' })).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByRole('heading', { name: 'Del saken' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'X' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Bluesky' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 10_000 });

    await stanceSection.locator('[data-stance-choice="enig"]').click();
    await expect(page.getByText('Takk for at du sa din mening')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Del saken' })).toHaveCount(0);
    await expect(page.getByTestId('sak-share-trigger')).toHaveCount(1);
    await expect(stanceSection.getByRole('button', { name: 'Kopier lenke' })).toHaveCount(0);
  });
});