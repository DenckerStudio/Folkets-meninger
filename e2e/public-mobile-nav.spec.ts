import { test, expect } from '@playwright/test';

const dashboardSakerPath = '/dashboard/saker';
const publicAvstemningerPath = '/dashboard/avstemninger';

async function openHovedmeny(page: import('@playwright/test').Page) {
  const nav = page.getByRole('navigation', { name: 'Hovednavigasjon' });
  const toggle = nav.getByRole('button', { name: /Åpne meny|Lukk meny/ });
  await expect(toggle).toBeVisible({ timeout: 120_000 });
  if ((await toggle.getAttribute('aria-label')) === 'Åpne meny') {
    await toggle.click();
  }
  await expect(page.getByRole('dialog', { name: 'Hovedmeny' })).toBeVisible({ timeout: 30_000 });
}

async function waitForLandingMobileNavHydrated(page: import('@playwright/test').Page) {
  await expect(
    page
      .getByRole('navigation', { name: 'Hovednavigasjon' })
      .getByRole('button', { name: /Åpne meny|Lukk meny/ }),
  ).toBeVisible({ timeout: 120_000 });
}

async function openLandingMobilmeny(page: import('@playwright/test').Page) {
  const nav = page.getByRole('navigation', { name: 'Hovednavigasjon' });
  const toggle = nav.getByRole('button', { name: /Åpne meny|Lukk meny/ });
  await expect(toggle).toBeVisible({ timeout: 120_000 });
  if ((await toggle.getAttribute('aria-label')) === 'Åpne meny') {
    await toggle.click();
  }
  await expect(page.getByRole('dialog', { name: 'Mobilmeny' })).toBeVisible({ timeout: 60_000 });
}

async function waitForDashboardSakerReady(
  page: import('@playwright/test').Page,
  options: { mobileMenu?: boolean } = {},
) {
  await page.goto(dashboardSakerPath, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForLoadState('networkidle', { timeout: 120_000 }).catch(() => {});
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Saker', level: 1 })).toBeVisible({ timeout: 60_000 });
  if (options.mobileMenu) {
    await expect(
      page
        .getByRole('navigation', { name: 'Hovednavigasjon' })
        .getByRole('button', { name: 'Åpne meny' }),
    ).toBeVisible({ timeout: 120_000 });
  }
}

async function waitForLandingReady(page: import('@playwright/test').Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForLoadState('networkidle', { timeout: 120_000 }).catch(() => {});
  await expect(page.getByText('Laster forside …')).toHaveCount(0, { timeout: 90_000 });
}

async function waitForPublicAvstemningerReady(page: import('@playwright/test').Page) {
  await page.goto(publicAvstemningerPath, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForLoadState('networkidle', { timeout: 120_000 }).catch(() => {});
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 });
  await expect(
    page
      .getByRole('navigation', { name: 'Hovednavigasjon' })
      .getByRole('button', { name: 'Åpne meny' }),
  ).toBeVisible({ timeout: 90_000 });
}

test.describe.configure({ mode: 'serial' });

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
    await waitForDashboardSakerReady(page, { mobileMenu: true });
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
    await waitForDashboardSakerReady(page, { mobileMenu: true });
    await openHovedmeny(page);

    const menu = page.getByRole('dialog', { name: 'Hovedmeny' });

    await menu.getByRole('link', { name: 'Avstemninger' }).click();

    await expect(page).toHaveURL(/\/dashboard\/avstemninger/, { timeout: 30_000 });
    await expect(menu).toHaveCount(0);
  });
});

test.describe('Landing Mobilmeny', () => {
  test.setTimeout(180_000);

  test('viser Forside og lukker etter tap på gjeldende side (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForLandingReady(page);
    await waitForLandingMobileNavHydrated(page);
    await openLandingMobilmeny(page);

    const menu = page.getByRole('dialog', { name: 'Mobilmeny' });
    const forside = menu.getByRole('link', { name: 'Forside', exact: true });
    await expect(forside).toBeVisible();
    await expect(forside).toHaveAttribute('aria-current', 'page');

    await forside.click();

    await expect(menu).toHaveCount(0);
    await expect(
      page.getByRole('navigation', { name: 'Hovednavigasjon' }).getByRole('button', {
        name: 'Åpne meny',
      }),
    ).toBeVisible();
  });

  test('lukker Mobilmeny etter tap på Blogg (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForLandingReady(page);
    await waitForLandingMobileNavHydrated(page);
    await openLandingMobilmeny(page);

    const menu = page.getByRole('dialog', { name: 'Mobilmeny' });
    await menu.getByRole('link', { name: 'Blogg', exact: true }).click();

    await expect(page).toHaveURL(/\/blogg/, { timeout: 30_000 });
    await expect(menu).toHaveCount(0);
  });
});

test.describe('Mobilmeny med touch og redusert bevegelse', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test.setTimeout(180_000);

  test('lukker Hovedmeny ved touch-tap på Forside (dashbord)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await waitForDashboardSakerReady(page, { mobileMenu: true });
    await openHovedmeny(page);

    const menu = page.getByRole('dialog', { name: 'Hovedmeny' });
    await menu.getByRole('link', { name: 'Forside', exact: true }).tap();

    await expect(page).toHaveURL(/\/(\?.*)?$/, { timeout: 30_000 });
    await expect(menu).toHaveCount(0);
  });

  test('lukker Landing Mobilmeny ved touch-tap på Forside (forside)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await waitForLandingReady(page);
    await waitForLandingMobileNavHydrated(page);
    await openLandingMobilmeny(page);

    const menu = page.getByRole('dialog', { name: 'Mobilmeny' });
    await menu.getByRole('link', { name: 'Forside', exact: true }).tap();

    await expect(menu).toHaveCount(0);
  });
});

test.describe('Forside-lenker på offentlige sider', () => {
  test.setTimeout(120_000);

  test('viser Forside i åpen Hovedmeny på avstemninger', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitForPublicAvstemningerReady(page);
    await openHovedmeny(page);

    await expect(
      page.getByRole('dialog', { name: 'Hovedmeny' }).getByRole('link', {
        name: 'Forside',
        exact: true,
      }),
    ).toBeVisible();
  });
});