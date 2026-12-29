import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PAGE = '/e2e/modernization-4a';

test.describe('fm-admin modernisering 4A', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    test.skip(
      process.env.FM_ADMIN_MODERNIZATION_4A_E2E !== '1',
      'Krever FM_ADMIN_MODERNIZATION_4A_E2E=1 (CI fm-admin).',
    );
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/modernization-4a/reset`);
    }
  });

  test('kandidat: ett-klikks avstemningsutkast', async ({ page, request, baseURL }) => {
    await page.goto(E2E_PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('modernization-4a-e2e')).toBeVisible();
    await expect(page.getByTestId('admin-sak-poll-tab-kandidater')).toHaveAttribute(
      'aria-current',
      'page',
    );

    const createBtn = page.getByTestId('admin-poll-threshold-create-draft-e2e-threshold-candidate-1');
    await createBtn.click();
    await expect(page.getByText('Avstemningsutkast opprettet (E2E).')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Gå til godkjenning' })).toHaveAttribute(
      'href',
      /type=avstemningsutkast/,
    );

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    const dup = await request.post(
      `${base}/api/e2e/modernization-4a/poll-draft?id=e2e-threshold-candidate-1`,
    );
    expect(dup.ok()).toBeTruthy();
    const dupBody = (await dup.json()) as { message?: string; created?: boolean };
    expect(dupBody.created).toBe(false);
    expect(dupBody.message).toBe('Avstemningsutkastet finnes allerede (E2E).');

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-modernization-4a-poll-draft.png'),
      fullPage: true,
    });
  });

  test('sakdetalj: lydspiller for opplesning', async ({ page }) => {
    await page.goto(E2E_PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('admin-sak-tts-preview')).toBeVisible();
    const audio = page.getByTestId('admin-sak-tts-audio');
    await expect(audio).toBeVisible();
    await expect(audio).toHaveAttribute('src', /tts-audio/);
  });

  test('mobil 390x844: sak-liste som kort', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('e2e-sak-poll-mobile-cards')).toBeVisible();
    await expect(page.getByTestId('admin-sak-poll-index-cards')).toBeVisible();
    await expect(page.getByTestId('admin-sak-poll-index-table')).toBeHidden();
  });
});