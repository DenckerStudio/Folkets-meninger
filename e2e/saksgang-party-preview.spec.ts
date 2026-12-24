import { test, expect } from '@playwright/test';

const SAK_ID = '200192';

test.describe('Saksgang-tidslinje og partiforhåndsvisning', () => {
  test('desktop — tidslinje og partikort', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    const res = await page.goto(`/dashboard/sak/${SAK_ID}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    test.skip(res?.status() === 404, `Sak ${SAK_ID} ikke tilgjengelig`);

    await expect(page.getByRole('region', { name: /Hvor er saken nå/i })).toBeVisible({
      timeout: 60_000,
    });

    await page.getByLabel('Kort fortalt').scrollIntoViewIfNeeded();
    const partyTrigger = page
      .getByLabel('Kort fortalt')
      .getByRole('button', { name: 'Venstre', exact: true });
    await expect(partyTrigger).toBeVisible({ timeout: 60_000 });
    await partyTrigger.hover();
    await expect(page.getByRole('link', { name: 'Se på Partikartet' }).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test('mobil — tidslinje og partikort ved trykk', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 844 });

    const res = await page.goto(`/dashboard/sak/${SAK_ID}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    test.skip(res?.status() === 404, `Sak ${SAK_ID} ikke tilgjengelig`);

    await expect(page.getByRole('region', { name: /Hvor er saken nå/i })).toBeVisible({
      timeout: 60_000,
    });

    await page.getByLabel('Kort fortalt').scrollIntoViewIfNeeded();
    const partyTrigger = page
      .getByLabel('Kort fortalt')
      .getByRole('button', { name: 'Venstre', exact: true });
    await expect(partyTrigger).toBeVisible({ timeout: 60_000 });
    await partyTrigger.click();
    await expect(page.getByRole('link', { name: 'Se på Partikartet' }).first()).toBeVisible({
      timeout: 10_000,
    });
  });
});