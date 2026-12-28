import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { adminHubRoutes } from '../lib/admin/hub-routes';

function waitE2eInnspillList(page: Page, workflow: string) {
  return page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/e2e/henvendelser/innspill?') &&
      res.url().includes(`workflow=${workflow}`) &&
      res.ok(),
  );
}

function waitE2eInnspillPatch(page: Page) {
  return page.waitForResponse(
    (res) =>
      res.request().method() === 'PATCH' &&
      res.url().includes('/api/e2e/henvendelser/innspill') &&
      res.ok(),
  );
}

function waitE2eKontaktList(page: Page, workflow: string) {
  return page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/e2e/henvendelser/kontakt?') &&
      res.url().includes(`workflow=${workflow}`) &&
      res.ok(),
  );
}

function waitE2eKontaktPatch(page: Page) {
  return page.waitForResponse(
    (res) =>
      res.request().method() === 'PATCH' &&
      res.url().includes('/api/e2e/henvendelser/kontakt') &&
      res.ok(),
  );
}

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_HENVENDELSER = '/e2e/henvendelser';
const E2E_BRUKERE = '/e2e/brukere';
const E2E_LEGACY_API = '/e2e/admin-legacy-redirect';

test.describe('Henvendelser og brukerdetalj', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_HENVENDELSER_E2E !== '1' &&
        process.env.FM_ADMIN_BRUKERE_E2E !== '1',
      'Krever FM_ADMIN_HENVENDELSER_E2E=1 eller FM_ADMIN_BRUKERE_E2E=1',
    );
  });

  test('desktop: filtrer og håndter innspill og kontakt', async ({ page, request }) => {
    test.skip(process.env.FM_ADMIN_HENVENDELSER_E2E !== '1', 'Krever FM_ADMIN_HENVENDELSER_E2E=1');
    const base = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3002';
    await request.post(`${base}/api/e2e/henvendelser/reset`);

    await page.setViewportSize({ width: 1280, height: 900 });
    const innspillInitialList = waitE2eInnspillList(page, 'all');
    await page.goto(E2E_HENVENDELSER, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-henvendelser')).toBeVisible();
    await innspillInitialList;

    const innspillListUlest = waitE2eInnspillList(page, 'ulest');
    await page.getByTestId('henvendelser-workflow-filter').selectOption('ulest');
    await innspillListUlest;
    await expect(page.getByTestId('henvendelser-innspill-row-e2e-innspill-1')).toBeVisible();

    await page.getByTestId('henvendelser-innspill-row-e2e-innspill-1').click();
    const innspillPatchUnderArbeid = waitE2eInnspillPatch(page);
    const innspillListAfterPatch = waitE2eInnspillList(page, 'ulest');
    await page.getByRole('button', { name: 'Marker som under arbeid' }).click();
    await innspillPatchUnderArbeid;
    await innspillListAfterPatch;

    const innspillListUnderArbeid = waitE2eInnspillList(page, 'under_arbeid');
    await page.getByTestId('henvendelser-workflow-filter').selectOption('under_arbeid');
    await innspillListUnderArbeid;
    const innspillRow = page.getByTestId('henvendelser-innspill-row-e2e-innspill-1');
    await expect(innspillRow).toBeVisible();
    await innspillRow.click();
    await expect(page.getByTestId('henvendelser-create-blog-draft')).toBeEnabled();

    const blogDraftPost = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        res.url().includes('/api/e2e/henvendelser/') &&
        res.url().includes('drafts') &&
        res.ok(),
    );
    await page.getByTestId('henvendelser-create-blog-draft').click();
    await blogDraftPost;
    await expect(page.getByText('Bloggutkast lagt i utkastkøen')).toBeVisible({ timeout: 15_000 });

    const kontaktTabList = waitE2eKontaktList(page, 'under_arbeid');
    await page.getByTestId('henvendelser-tab-kontakt').click();
    await kontaktTabList;

    const kontaktListUlest = waitE2eKontaktList(page, 'ulest');
    await page.getByTestId('henvendelser-workflow-filter').selectOption('ulest');
    await kontaktListUlest;
    await page.getByTestId('henvendelser-kontakt-row-e2e-kontakt-1').click();

    const kontaktResolvePatch = waitE2eKontaktPatch(page);
    const kontaktListAfterResolve = waitE2eKontaktList(page, 'ulest');
    await page.getByTestId('henvendelser-kontakt-resolve').click();
    await kontaktResolvePatch;
    await kontaktListAfterResolve;

    const kontaktListLost = waitE2eKontaktList(page, 'lost');
    await page.getByTestId('henvendelser-workflow-filter').selectOption('lost');
    await kontaktListLost;
    await expect(page.getByTestId('henvendelser-kontakt-row-e2e-kontakt-1')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-henvendelser-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil: faner og kontaktnotater', async ({ page, request }) => {
    test.skip(process.env.FM_ADMIN_HENVENDELSER_E2E !== '1', 'Krever FM_ADMIN_HENVENDELSER_E2E=1');
    const base = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3002';
    await request.post(`${base}/api/e2e/henvendelser/reset`);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_HENVENDELSER);
    await page.getByTestId('henvendelser-tab-kontakt').click();
    await page.getByTestId('henvendelser-kontakt-row-e2e-kontakt-1').click();
    await page.locator('textarea').fill('E2E-notat');
    await page.getByTestId('henvendelser-kontakt-save-notes').click();
    await expect(page.getByTestId('henvendelser-kontakt-detail')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-henvendelser-mobile.png'),
      fullPage: true,
    });
  });

  test('gamle innspill/kontakt-URLer videresender', async ({ request }) => {
    test.skip(process.env.FM_ADMIN_NAV_E2E !== '1', 'Krever FM_ADMIN_NAV_E2E=1');

    const innspill = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/innhold/innspill')}`,
    );
    const innspillBody = (await innspill.json()) as { destination: string };
    expect(innspillBody.destination).toBe(`${adminHubRoutes.innhold.henvendelser}?fane=innspill`);

    const kontakt = await request.get(
      `${E2E_LEGACY_API}?path=${encodeURIComponent('/dashboard/admin/innhold/kontaktmeldinger')}`,
    );
    const kontaktBody = (await kontakt.json()) as { destination: string };
    expect(kontaktBody.destination).toBe(`${adminHubRoutes.innhold.henvendelser}?fane=kontakt`);
  });

  test('desktop og mobil: åpne brukerdetalj', async ({ page }) => {
    test.skip(process.env.FM_ADMIN_BRUKERE_E2E !== '1', 'Krever FM_ADMIN_BRUKERE_E2E=1');

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_BRUKERE);
    await page
      .getByTestId('admin-users-desktop-table')
      .getByTestId('admin-user-open-e2e-user-1')
      .click();
    await expect(page.getByTestId('admin-user-detail-sheet')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Henvendelser', exact: true }),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-brukere-drawer-desktop.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Lukk' }).click().catch(() => {
      return page.keyboard.press('Escape');
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_BRUKERE);
    await expect(page.getByTestId('admin-users-mobile-cards')).toBeVisible();
    await page.getByTestId('admin-users-mobile-cards').getByTestId('admin-user-open-e2e-user-1').click();
    await expect(page.getByTestId('admin-user-detail-sheet')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-brukere-drawer-mobile.png'),
      fullPage: true,
    });
  });
});