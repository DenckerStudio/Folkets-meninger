import { test, expect } from '@playwright/test';
import path from 'node:path';
import {
  expectedMockOtp,
  installEmailOtpLoginMocks,
  pasteOtpIntoField,
  reachEmailOtpCodeStep,
  readOtpValueFromUi,
} from './fixtures/email-otp-login-mocks';

const ARTIFACTS = '/opt/cursor/artifacts';

test.describe('E-postkode innlogging — innliming', () => {
  test.beforeEach(async ({ page }) => {
    await installEmailOtpLoginMocks(page);
  });

  async function pasteAndVerify(
    page: import('@playwright/test').Page,
    viewport: { width: number; height: number },
    screenshotName: string,
  ) {
    await page.setViewportSize(viewport);
    await reachEmailOtpCodeStep(page);

    let verifyCount = 0;
    await page.route('**/auth/v1/verify**', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      verifyCount += 1;
      const body = route.request().postDataJSON() as { token?: string };
      expect(body.token).toBe(expectedMockOtp());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'e2e-access',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'e2e-refresh',
          user: {
            id: 'e2e-user-id',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'e2e-otp@folkets-meninger.test',
            email_confirmed_at: new Date().toISOString(),
            app_metadata: { provider: 'email', providers: ['email'] },
            user_metadata: { age_confirmed_16: true },
          },
        }),
      });
    });

    await pasteOtpIntoField(page, 2, '654 321');
    await expect.poll(async () => readOtpValueFromUi(page)).toBe('654321');

    await page.screenshot({
      path: path.join(ARTIFACTS, screenshotName),
      fullPage: false,
    });

    await page.locator('[data-email-otp-verify]').click();
    await expect(page).not.toHaveURL(/auth\/login/, { timeout: 15_000 });
    expect(verifyCount).toBe(1);
  }

  test('desktop — lim inn kode med mellomrom', async ({ page }) => {
    await pasteAndVerify(page, { width: 1280, height: 800 }, 'email-otp-paste-desktop.png');
  });

  test('mobil 390px — lim inn kode med bindestrek', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await reachEmailOtpCodeStep(page);
    await pasteOtpIntoField(page, 0, '654-321');
    await expect.poll(async () => readOtpValueFromUi(page)).toBe('654321');
    await page.screenshot({
      path: path.join(ARTIFACTS, 'email-otp-paste-mobile-390.png'),
      fullPage: false,
    });
  });

  test('mobil 320px — onChange-lim uten paste-hendelse', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await reachEmailOtpCodeStep(page);
    await page.locator('[data-email-otp-digit="0"]').fill('654\n321');
    await expect.poll(async () => readOtpValueFromUi(page)).toBe('654321');
    const box = page.locator('[data-email-otp-input]');
    await expect(box).toBeVisible();
    const overflow = await box.evaluate((el) => {
      const parent = el.parentElement;
      if (!parent) {
        return false;
      }
      return el.scrollWidth > parent.clientWidth + 1;
    });
    expect(overflow).toBe(false);
    await page.screenshot({
      path: path.join(ARTIFACTS, 'email-otp-paste-mobile-320.png'),
      fullPage: false,
    });
  });
});