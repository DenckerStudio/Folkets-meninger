import { test, expect } from '@playwright/test';

const dashboardSakerPath = '/dashboard/saker';

async function openHovedmeny(page: import('@playwright/test').Page) {
  const openButton = page
    .getByRole('navigation', { name: 'Hovednavigasjon' })
    .getByRole('button', { name: 'Åpne meny' });
  await openButton.click();
  await expect(page.getByRole('dialog', { name: 'Hovedmeny' })).toBeVisible({ timeout: 30_000 });
}

async function waitForDashboardSakerReady(page: import('@playwright/test').Page) {
  await page.goto(dashboardSakerPath, { waitUntil: 'load', timeout: 90_000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Saker', level: 1 })).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(
          'nav[aria-label="Hovednavigasjon"] button[aria-label="Åpne meny"]',
        ),
      ),
    undefined,
    { timeout: 60_000 },
  );
}

async function waitForLandingReady(page: import('@playwright/test').Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await expect(page.getByText('Laster forside …')).toHaveCount(0, { timeout: 90_000 });
}

test.describe('Offentlig mobilmeny', () => {
  test.setTimeout(180_000);

  test('viser Forside i desktop-header på dashbord', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await waitForDashboardSakerReady(page);

    const headerNav = page.getByRole('navigation', { name: 'Hovednavigasjon' });
    await expect(headerNav.getByRole('link', { name: 'Forside', exact: true })).toBeVisible({
      timeout: 30_000,
    });
  });

  test('viser Forside i desktop-header på forsiden', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await waitForLandingReady(page);

    const headerNav = page.getByRole('navigation', { name: 'Hovednavigasjon' });
    await expect(headerNav.getByRole('link', { name: 'Forside', exact: true })).toBeVisible({
      timeout: 30_000,
    });
  });

  test('lukker Hovedmeny etter tap på Forside fra dashbord (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForDashboardSakerReady(page);
    await openHovedmeny(page);

    const menu = page.getByRole('dialog', { name: 'Hovedmeny' });
    await expect(menu.getByRole('link', { name: 'Forside', exact: true })).toBeVisible();

    await menu.getByRole('link', { name: 'Forside', exact: true }).click();

    await expect(page).toHaveURL(/\/(\?.*)?$/, { timeout: 30_000 });
    await expect(menu).toHaveCount(0);
    await expect(
      page.getByRole('navigation', { name: 'Hovednavigasjon' }).getByRole('button', {
        name: 'Åpne meny',
      }),
    ).toBeVisible();
  });

  test('lukker Hovedmeny etter lenketap på dashbord (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForDashboardSakerReady(page);
    await openHovedmeny(page);

    const menu = page.getByRole('dialog', { name: 'Hovedmeny' });

    await menu.getByRole('link', { name: 'Avstemninger' }).click();

    await expect(page).toHaveURL(/\/dashboard\/avstemninger/, { timeout: 30_000 });
    await expect(menu).toHaveCount(0);
  });
});