import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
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

  test('kun til-godkjenning i hovedkø og gjenopprett fra arkiv', async ({ page, request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?type=vurdering`, { waitUntil: 'domcontentloaded' });
    const workspace = page.getByTestId('publiseringsstudio-approval-workspace');
    await expect(workspace.getByRole('tab', { name: 'Godkjenning', selected: true })).toBeVisible();
    await expect(workspace.getByRole('heading', { name: 'Utkast til godkjenning' })).toBeVisible();
    await expect(workspace.getByTestId('godkjenning-queue-view-pending')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('2');
    await page.getByTestId('godkjenning-queue-view-archive').click();

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/archive`, {
        data: { action: 'archive', itemKey: 'sammendrag:900001', reason: 'E2E-test' },
      });
    }
    await page.getByTestId('godkjenning-queue-view-pending').click();
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toHaveCount(0);
    await page.getByTestId('godkjenning-queue-view-archive').click();
    await expect(page.getByTestId('godkjenning-restore-sammendrag--900001')).toBeVisible();
    await page.getByTestId('godkjenning-restore-sammendrag--900001').click();
    await page.getByTestId('godkjenning-queue-view-pending').click();
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toBeVisible();

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
  });

  test('godkjenning i studio og gammel kø krever admininnlogging', async ({ request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    test.skip(!base, 'Mangler PLAYWRIGHT_BASE_URL');
    for (const path of [
      '/dashboard/admin/innhold/publiseringsstudio?fane=godkjenning&type=vurdering&item=sammendrag%3A900001',
      '/dashboard/admin/godkjenning?type=vurdering&item=sammendrag%3A900001',
    ]) {
      const response = await request.get(new URL(path, base).toString(), { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      const target = new URL(response.headers().location!, base);
      expect(target.pathname).toBe('/auth/login');
      expect(target.searchParams.get('next')).toBe(path);
    }
  });

  test('desktop: filtrer, split-view, godkjenn/avvis og batch-godkjenn sammendrag', async ({
    page,
    request,
    baseURL,
  }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1440, height: 900 });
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
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Godkjenn', exact: true })
      .click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Lagre tilbakemelding' })
      .click();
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
    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await expect(page.getByTestId('godkjenning-review-pane').locator('h1')).toHaveText('E2E bloggutkast');
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-open-blogginnlegg--900002')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Godkjenn', exact: true })
      .click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Lagre tilbakemelding' })
      .click();
    await expect(page.getByTestId('blog-approval-channel-drafts')).toBeVisible();
    const someBtn = page.getByTestId('blog-approval-channel-some');
    await someBtn.click();
    await expect(someBtn).toHaveText(/SoMe-utkast klare/);
    await expect(someBtn).toBeDisabled();
    const shlinkBtn = page.getByTestId('blog-approval-channel-shlink');
    await shlinkBtn.click();
    await expect(shlinkBtn).toHaveText(/Kortlenke kopiert|Kortlenke klar/);
    await expect(shlinkBtn).toBeDisabled();
    await page.getByTestId('blog-approval-channel-done').click();
    await expect(page.getByTestId('blog-approval-channel-drafts')).toBeHidden();

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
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

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await expect(page.getByTestId('godkjenning-review-slot')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeHidden();

    await page.emulateMedia({ colorScheme: 'light' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-light.png'),
      fullPage: true,
    });

    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await page.getByRole('button', { name: /Forkast \/ arkiver/ }).click();
    await expect(page.getByText('Utkastet er avvist.')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-dark.png'),
      fullPage: true,
    });
  });

  test('mobil: godkjenn og avvis oversettelse i samlet kø', async ({ page, request, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=vurdering&item=${encodeURIComponent('oversettelse:e2e-issue-2:nn')}`,
      { waitUntil: 'domcontentloaded' },
    );

    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn oversettelse' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Avvis oversettelse' })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-oversettelse-before.png'),
      fullPage: true,
    });

    const approvePatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-translations'),
    );
    await bar.getByRole('button', { name: 'Godkjenn oversettelse' }).click();
    const approveReq = await approvePatch;
    expect(approveReq.postDataJSON()).toMatchObject({
      issueId: 'e2e-issue-2',
      lang: 'nn',
      published: true,
    });
    await expect(page.getByTestId('godkjenning-open-oversettelse--e2e-issue-2--nn')).toHaveCount(0);

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=vurdering&item=${encodeURIComponent('oversettelse:e2e-issue-2:nn')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const dismissPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-translations'),
    );
    await page
      .getByTestId('admin-mobile-draft-actions')
      .getByRole('button', { name: 'Avvis oversettelse' })
      .click();
    const dismissReq = await dismissPatch;
    const dismissBody = dismissReq.postDataJSON() as {
      action?: string;
      issueId?: string;
      lang?: string;
    };
    expect(dismissBody.action).toBe('dismiss');
    expect(dismissBody.issueId).toBe('e2e-issue-2');
    expect(dismissBody.lang).toBe('nn');
    await expect(page.getByTestId('godkjenning-open-oversettelse--e2e-issue-2--nn')).toHaveCount(0);
  });

  test('mobil: sak-utkast godkjenn SEO og avvis i samlet kø', async ({ page, request, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=sak-utkast&item=${encodeURIComponent('sak-utkast:e2e-sak-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn SEO' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Avvis utkast' })).toBeVisible();
    await expect(bar.getByRole('checkbox')).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Godkjenn SEO' })).toBeEnabled();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-sak-utkast-before.png'),
      fullPage: true,
    });

    const approvePatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-content-drafts'),
    );
    await bar.getByRole('button', { name: 'Godkjenn SEO' }).click();
    const approveReq = await approvePatch;
    expect(approveReq.postDataJSON()).toMatchObject({
      issueId: 'e2e-sak-1',
      published: true,
    });
    await page.goto(`${E2E_PAGE}?type=sak-utkast`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('godkjenning-open-sak-utkast--e2e-sak-1')).toHaveCount(0);

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=sak-utkast&item=${encodeURIComponent('sak-utkast:e2e-sak-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const dismissPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-content-drafts'),
    );
    await page
      .getByTestId('admin-mobile-draft-actions')
      .getByRole('button', { name: 'Avvis utkast' })
      .click();
    const dismissReq = await dismissPatch;
    expect(dismissReq.postDataJSON()).toMatchObject({
      action: 'dismiss_queue',
      issueId: 'e2e-sak-1',
    });
    await page.goto(`${E2E_PAGE}?type=sak-utkast`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('godkjenning-open-sak-utkast--e2e-sak-1')).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-sak-utkast.png'),
      fullPage: true,
    });
  });

  test('mobil: Om FM publiser og forkast i samlet kø', async ({ page, request, baseURL }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=om-folkets-meninger&item=${encodeURIComponent('om-folkets-meninger:e2e-about-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Publiser' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Forkast' })).toBeVisible();
    await expect(bar.getByRole('link', { name: /Payload/ })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-om-fm-before.png'),
      fullPage: true,
    });

    const publishPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/about-pending'),
    );
    await bar.getByRole('button', { name: 'Publiser' }).click();
    const publishReq = await publishPatch;
    expect(publishReq.postDataJSON()).toMatchObject({
      id: 'e2e-about-1',
      action: 'publish',
      share_on_bluesky: true,
    });
    await expect(page.getByTestId('godkjenning-open-om-folkets-meninger--e2e-about-1')).toHaveCount(
      0,
    );

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=om-folkets-meninger&item=${encodeURIComponent('om-folkets-meninger:e2e-about-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const discardPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/about-pending'),
    );
    await page.getByTestId('admin-mobile-draft-actions').getByRole('button', { name: 'Forkast' }).click();
    const discardReq = await discardPatch;
    expect(discardReq.postDataJSON()).toMatchObject({
      id: 'e2e-about-1',
      action: 'discard',
    });
    await expect(page.getByTestId('godkjenning-open-om-folkets-meninger--e2e-about-1')).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-om-fm.png'),
      fullPage: true,
    });
  });
});