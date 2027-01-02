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

    const studio = page.getByTestId('publiseringsstudio-e2e');
    const tab = (name: string, selected?: boolean) =>
      studio.getByRole('tab', { name, exact: true, ...(selected === undefined ? {} : { selected }) });

    await page.goto(`${E2E_PATH}?fane=blogg`);
    await expect(studio).toBeVisible();
    await expect(tab(LABEL.blogg, true)).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);

    // The real navigation uses manual activation for keyboard navigation.
    await tab(LABEL.blogg, true).focus();
    await page.keyboard.press('Home');
    await expect(tab(LABEL.godkjenning)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(tab(LABEL.godkjenning, true)).toBeVisible();
    await expect(page).toHaveURL(/fane=godkjenning/);
    await expect(studio.getByRole('tabpanel')).toHaveAccessibleName(LABEL.godkjenning);

    await tab(LABEL.some).click();
    await expect(tab(LABEL.some, true)).toBeVisible();

    await tab(LABEL.nyhetsbrev).click();
    await expect(page).toHaveURL(/fane=nyhetsbrev/);
    await expect(tab(LABEL.nyhetsbrev, true)).toBeVisible();

    await page.goBack();
    await expect(tab(LABEL.some, true)).toBeVisible();

    await page.goBack();
    await expect(tab(LABEL.godkjenning, true)).toBeVisible();
    await expect(page).toHaveURL(/fane=godkjenning/);

    await page.goBack();
    await expect(tab(LABEL.blogg, true)).toBeVisible();
    await expect(page).toHaveURL(/fane=blogg/);
  });
});