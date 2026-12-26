import type { Page } from '@playwright/test';

const MOCK_OTP = '654321';

export async function installEmailOtpLoginMocks(page: Page) {
  await page.addInitScript(() => {
    class MockCapWidget extends HTMLElement {
      token: string | null = 'e2e-cap-token';

      async solve(): Promise<{ success: boolean; token: string }> {
        return { success: true, token: 'e2e-cap-token' };
      }

      reset() {
        this.token = null;
      }
    }

    const originalDefine = customElements.define.bind(customElements);
    customElements.define = (name, ctor, options) => {
      if (name === 'cap-widget') {
        originalDefine(name, MockCapWidget, options);
        return;
      }
      originalDefine(name, ctor, options);
    };
  });

  await page.route('**/auth/v1/otp**', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message_id: 'e2e-mock-otp' }),
    });
  });

  await page.route('**/auth/v1/verify**', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    const body = route.request().postDataJSON() as { token?: string } | null;
    const token = body?.token ?? '';
    const ok = token.replace(/\D/g, '') === '654321';
    if (!ok) {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'invalid_token',
          error_description: 'Token has expired or is invalid',
          msg: 'Invalid token',
        }),
      });
      return;
    }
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

  await page.route('**/api/auth/welcome-email', async (route) => {
    await route.fulfill({ status: 204, body: '' });
  });
}

export async function reachEmailOtpCodeStep(page: Page, email = 'e2e-otp@folkets-meninger.test') {
  await page.goto('/auth/login');
  await page.getByLabel('Jeg bekrefter at jeg er 16 år eller eldre').check();
  await page.getByLabel('E-post').fill(email);
  await page.locator('[data-email-otp-send]').click();
  await page.locator('[data-email-otp-input]').waitFor({ state: 'visible' });
}

export function expectedMockOtp() {
  return MOCK_OTP;
}

export async function pasteOtpIntoField(page: Page, fieldIndex: number, raw: string) {
  const input = page.locator(`[data-email-otp-digit="${fieldIndex}"]`);
  await input.focus();
  await page.evaluate(
    async ({ idx, text }) => {
      const el = document.querySelector<HTMLInputElement>(`[data-email-otp-digit="${idx}"]`);
      if (!el) {
        throw new Error('otp input missing');
      }
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
    },
    { idx: fieldIndex, text: raw },
  );
}

export async function readOtpValueFromUi(page: Page): Promise<string> {
  return page.evaluate(() => {
    const fields = Array.from(
      document.querySelectorAll<HTMLInputElement>('[data-email-otp-digit]'),
    ).sort((a, b) => Number(a.dataset.emailOtpDigit) - Number(b.dataset.emailOtpDigit));
    return fields.map((f) => f.value).join('');
  });
}