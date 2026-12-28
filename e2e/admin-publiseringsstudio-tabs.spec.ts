import { expect, test } from '@playwright/test';
import { PUBLISHING_STUDIO_TAB_LABELS } from '@/lib/admin/publishing-studio/navigation';

const E2E_PATH = '/e2e/publiseringsstudio-tabs';
const LABEL = PUBLISHING_STUDIO_TAB_LABELS;

test.describe('Publiseringsstudio faner', () => {
  test('synkroniserer ?fane= med aktiv fane og nettleserhistorikk', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_PAGE !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_PAGE=1 (CI fm-admin-steget).',
    );

    await page.goto(`${E2E_PATH}?fane=blogg`);
    await expect(page.getByRole('tab', { name: LABEL.blogg, selected: true })).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);

    await page.getByRole('tab', { name: LABEL.some }).click();
    await expect(page.getByRole('tab', { name: LABEL.some, selected: true })).toBeVisible();

    await page.getByRole('tab', { name: LABEL.nyhetsbrev }).click();
    await expect(page).toHaveURL(/fane=nyhetsbrev/);

    await page.goBack();
    await expect(page.getByRole('tab', { name: LABEL.some, selected: true })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('tab', { name: LABEL.blogg, selected: true })).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);
  });
});