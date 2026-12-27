import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PAGE = '/e2e/godkjenning-queue';

test.describe('Admin utkastkø (samlet kø)', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    test.skip(
      process.env.FM_GODKJENNING_QUEUE_E2E !== '1',
      'Krever FM_GODKJENNING_QUEUE_E2E=1 (CI fm-admin).',
    );
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
  });

  test('desktop: filtrer, split-view, godkjenn/avvis og batch-godkjenn sammendrag', async ({
    page,
    request,
    baseURL,
  }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });

    await expect(page).toHaveURL(/pollId=e2e-poll-keep/);

    await expect(page.getByTestId('admin-godkjenning-page')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('2');

    const summaryKey = 'sammendrag--900001';
    await page.getByTestId(`godkjenning-open-${summaryKey}`).click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page.getByRole('button', { name: 'Godkjenn', exact: true }).click();
    await page.getByRole('button', { name: 'Lagre tilbakemelding' }).click();
    await expect(page.getByText('Takk, tilbakemeldingen er lagret.')).toBeVisible();
    await expect(page.getByTestId(`godkjenning-open-${summaryKey}`)).toHaveCount(0);
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('1');

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });

    await page.getByTestId(`godkjenning-open-${summaryKey}`).click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeHidden();

    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('godkjenning-open-blogginnlegg--e2e-blog-1').click();
    await expect(page.getByRole('heading', { name: 'E2E bloggutkast' })).toBeVisible();
    await page.getByRole('button', { name: 'Sett klar til vurdering' }).click();
    await expect(page.getByText('Markert klar til vurdering.')).toBeVisible();
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-queue-list').getByText('Til vurdering')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--e2e-blog-1').click();
    await page.getByRole('button', { name: /Forkast \/ arkiver/ }).click();
    await expect(page.getByText('Utkastet er avvist.')).toBeVisible();

    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/pollId=e2e-poll-keep/);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-light.png'),
      fullPage: true,
    });

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-dark.png'),
      fullPage: true,
    });

    await page.getByTestId('godkjenning-batch-sammendrag--900001').check();
    await page.getByTestId('godkjenning-batch-bar').getByRole('button', { name: /Godkjenn valgte/ }).click();
    await expect(page.getByText(/Godkjente 1 utkast/)).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('1');
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toHaveCount(0);

    if (base) {
      const skipRes = await request.post(`${base}/api/e2e/godkjenning-queue/batch`, {
        data: { action: 'approve_vurdering', keys: ['sammendrag:900001'] },
      });
      expect(skipRes.ok()).toBeTruthy();
      const skipBody = (await skipRes.json()) as { skippedCount?: number };
      expect(skipBody.skippedCount).toBe(1);
    }
  });

  test('mobil: enkelt forhåndsvisning, tilbake til liste, godkjenn og avvis blogg', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });

    await page.getByTestId('godkjenning-open-blogginnlegg--e2e-blog-1').click();
    await expect(page.getByTestId('godkjenning-review-slot')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeHidden();

    await page.emulateMedia({ colorScheme: 'light' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-light.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Sett klar til vurdering' }).click();
    await expect(page.getByText('Markert klar til vurdering.')).toBeVisible();

    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--e2e-blog-1').click();
    await page.getByRole('button', { name: /Forkast \/ arkiver/ }).click();
    await expect(page.getByText('Utkastet er avvist.')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-dark.png'),
      fullPage: true,
    });
  });

  test('mobil: godkjenn oversettelse i samlet pane sender PATCH', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=vurdering&item=${encodeURIComponent('oversettelse:e2e-issue-2:nn')}`,
      { waitUntil: 'domcontentloaded' },
    );

    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn oversettelse' })).toBeVisible();

    const patchPromise = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-translations'),
    );
    await bar.getByRole('button', { name: 'Godkjenn oversettelse' }).click();
    const patchReq = await patchPromise;
    const body = patchReq.postDataJSON() as {
      issueId?: string;
      lang?: string;
      published?: boolean;
    };
    expect(body.issueId).toBe('e2e-issue-2');
    expect(body.lang).toBe('nn');
    expect(body.published).toBe(true);
  });
});