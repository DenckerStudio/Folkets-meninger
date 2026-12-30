import { test, expect, devices } from '@playwright/test';
import { tryE2eCookieLogin } from './fixtures/e2e-cookie-login';

const DESKTOP = { viewport: { width: 1280, height: 800 } };
const MOBILE = devices['iPhone 12'];

async function mockOnboardingApis(page: import('@playwright/test').Page) {
  await page.route('**/api/user/onboarding', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        json: {
          needs_onboarding: false,
          onboarding: { tourCompleted: false },
        },
      });
      return;
    }
    await route.fulfill({ json: { success: true } });
  });

  await page.route('**/api/user/personalization**', async (route) => {
    const method = route.request().method();
    if (method === 'GET') {
      await route.fulfill({
        json: {
          personalization: {
            topic_interests: ['Justis'],
            political_knowledge: 2,
            usage_purposes: ['vote'],
            updated_at: null,
          },
        },
      });
      return;
    }
    if (method === 'DELETE') {
      await route.fulfill({ json: { ok: true } });
      return;
    }
    await route.fulfill({ json: { ok: true } });
  });

  await page.route('**/api/signup-attribution', async (route) => {
    await route.fulfill({ json: { ok: true } });
  });
}

test.describe('Onboarding og omvisning', () => {
  test('spørsmål: hopp over alle og fullfør', async ({ page }) => {
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');

    await page.goto('/auth/onboarding?next=%2Fdashboard%2Fsaker');
    await expect(page.getByRole('button', { name: 'Fortsett' })).toBeVisible();
    await page.getByRole('button', { name: 'Fortsett' }).click();
    await page.getByRole('button', { name: 'Hopp over alle' }).click();
    await expect(page).toHaveURL(/dashboard\/saker/);
  });

  test('delvis svar og anonym innsending', async ({ page }) => {
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');

    await page.goto('/auth/onboarding');
    await page.getByRole('button', { name: 'Fortsett' }).click();
    await page.getByRole('button', { name: 'Søk' }).click();
    await page.getByRole('button', { name: 'Neste' }).click();
    await page.getByRole('button', { name: '3' }).click();
    await page.getByRole('button', { name: 'Neste' }).click();
    await page.getByRole('button', { name: 'Hopp over alle' }).click();
    await expect(page).toHaveURL(/dashboard/);
  });
});

test.describe('Produktomvisning', () => {
  test.beforeEach(async ({ page }) => {
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');
  });

  test('fullfør omvisning desktop', async ({ page }) => {
    await page.setViewportSize(DESKTOP.viewport);
    await page.goto('/dashboard/saker?tour=1');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Hopp over' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect
      .poll(async () => page.evaluate(() => document.body.style.overflow))
      .not.toBe('hidden');
  });

  test('start omvisning på nytt fra innstillinger', async ({ page }) => {
    await page.setViewportSize(DESKTOP.viewport);
    await page.goto('/dashboard/min-side/innstillinger');
    await page.getByRole('button', { name: 'Start omvisningen på nytt' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('omvisning på mobil', async ({ page }) => {
    await page.setViewportSize(MOBILE.viewport);
    await page.goto('/dashboard/saker?tour=1');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Hopp over' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect
      .poll(async () => page.evaluate(() => document.body.style.overflow))
      .not.toBe('hidden');
  });
});