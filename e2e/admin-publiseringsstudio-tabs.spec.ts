import { expect, test } from '@playwright/test';
import { tryE2eCookieLogin } from './fixtures/e2e-cookie-login';

const STUDIO_PATH = '/dashboard/admin/innhold/publiseringsstudio';

test.describe('Publiseringsstudio faner', () => {
  test('synkroniserer ?fane= med aktiv fane og nettleserhistorikk', async ({ page }) => {
    const loggedIn = await tryE2eCookieLogin(page);
    if (!loggedIn) {
      test.skip(true, 'Mangler E2E-admin-innlogging.');
    }

    await page.goto(`${STUDIO_PATH}?fane=blogg`);
    await expect(page.getByRole('tab', { name: 'Bloggutkast', selected: true })).toBeVisible();

    await page.getByRole('tab', { name: 'SoMe (Postiz)' }).click();
    await expect(page.getByRole('tab', { name: 'SoMe (Postiz)', selected: true })).toBeVisible();
    await expect(page).toHaveURL(/publiseringsstudio/);

    await page.getByRole('tab', { name: 'Nyhetsbrev-utkast' }).click();
    await expect(page).toHaveURL(/fane=nyhetsbrev/);

    await page.goBack();
    await expect(page.getByRole('tab', { name: 'SoMe (Postiz)', selected: true })).toBeVisible();
  });
});