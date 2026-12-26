import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/publiseringsstudio-tabs';

test.describe('Publiseringsstudio faner', () => {
  test('synkroniserer ?fane= med aktiv fane og nettleserhistorikk', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_PAGE !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_PAGE=1 (CI fm-admin-steget).',
    );

    await page.goto(`${E2E_PATH}?fane=blogg`);
    await expect(page.getByRole('tab', { name: 'Bloggutkast', selected: true })).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);

    await page.getByRole('tab', { name: 'SoMe (Postiz)' }).click();
    await expect(page.getByRole('tab', { name: 'SoMe (Postiz)', selected: true })).toBeVisible();

    await page.getByRole('tab', { name: 'Nyhetsbrev-utkast' }).click();
    await expect(page).toHaveURL(/fane=nyhetsbrev/);

    await page.goBack();
    await expect(page.getByRole('tab', { name: 'SoMe (Postiz)', selected: true })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('tab', { name: 'Bloggutkast', selected: true })).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);
  });
});