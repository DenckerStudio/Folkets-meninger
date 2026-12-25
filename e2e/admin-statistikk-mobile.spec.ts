import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import {
  mockAdminHttpErrors,
  mockAdminOverview,
  mockAdminPlatform,
  mockAdminUmami,
  mockAdminRecommendations,
} from './fixtures/admin-statistikk-analytics-mocks';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const STATISTIKK_PATH = '/dashboard/admin/statistikk';

async function mockAnalyticsApis(page: Page) {
  await page.route('**/api/admin/analytics/overview', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOverview),
    });
  });
  await page.route('**/api/admin/analytics/platform?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminPlatform),
    });
  });
  await page.route('**/api/admin/analytics/umami?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminUmami),
    });
  });
  await page.route('**/api/admin/analytics/recommendations', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminRecommendations),
    });
  });
  await page.route('**/api/admin/analytics/http-errors?**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminHttpErrors),
    });
  });
}

async function tryAdminCookieLogin(page: Page): Promise<boolean> {
  const email = process.env.E2E_ADMIN_EMAIL?.trim() ?? process.env.E2E_MIN_SIDE_EMAIL?.trim();
  const password =
    process.env.E2E_ADMIN_PASSWORD?.trim() ?? process.env.E2E_MIN_SIDE_PASSWORD?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!email || !password || !url || !anonKey) {
    return false;
  }

  const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  let session;
  try {
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return false;
    }
    session = data.session;
  } catch {
    return false;
  }

  const projectRef = new URL(url).hostname.split('.')[0];
  const baseURL = new URL(process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000');
  const cookieDomain = baseURL.hostname;

  await page.context().addCookies([
    {
      name: `sb-${projectRef}-auth-token`,
      value: JSON.stringify({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
        token_type: 'bearer',
        user: session.user,
      }),
      domain: cookieDomain,
      path: '/',
      httpOnly: true,
      secure: baseURL.protocol === 'https:',
      sameSite: 'Lax',
    },
  ]);

  return true;
}

async function assertNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
}

async function openStatistikkAsAdmin(page: Page) {
  const loggedIn = await tryAdminCookieLogin(page);
  if (!loggedIn) {
    test.skip(true, 'Mangler Supabase-pålogging (E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD).');
    return false;
  }

  await mockAnalyticsApis(page);
  const res = await page.goto(STATISTIKK_PATH, { waitUntil: 'networkidle' });
  if (page.url().includes('/auth/login') || page.url().includes('/dashboard/saker')) {
    test.skip(true, 'Innlogget bruker har ikke admin-tilgang i dette miljøet.');
    return false;
  }
  expect(res?.status()).toBeLessThan(500);
  await expect(page.getByRole('heading', { name: 'Statistikk' })).toBeVisible();
  await expect(page.getByText('Laster plattformtall')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Trafikk (Umami)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Anbefalinger' })).toBeVisible();
  await expect(page.getByText('Strømpris og energipolitikk')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Åpne i bloggredaksjonen' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Administrer sak' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Se terskelkandidater' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Åpne profil' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Opprett avstemning' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Sjekk i valgomat' })).toHaveCount(0);
  await expect(page.getByText('e2e-mock-local-model')).toHaveCount(0);
  return true;
}

test.describe('Admin statistikk mobil layout', () => {
  test('anbefalinger vises tidlig på mobil (over diagram)', async ({ page }) => {
    const ready = await openStatistikkAsAdmin(page);
    if (!ready) return;

    await page.setViewportSize({ width: 390, height: 844 });
    const recHeading = page.getByRole('heading', { name: 'Anbefalinger' });
    const chartHeading = page.getByRole('heading', { name: 'Utvikling over tid' });
    await expect(recHeading).toBeVisible();
    await expect(chartHeading).toBeVisible();
    const order = await page.evaluate(() => {
      const recCard = Array.from(document.querySelectorAll('h2')).find(
        (h) => h.textContent === 'Anbefalinger',
      )?.closest('.rounded-xl');
      const chart = Array.from(document.querySelectorAll('h2')).find(
        (h) => h.textContent === 'Utvikling over tid',
      );
      return {
        recTop: recCard?.getBoundingClientRect().top ?? 0,
        chartTop: chart?.getBoundingClientRect().top ?? Infinity,
      };
    });
    expect(order.recTop).toBeLessThan(order.chartTop);
  });

  test('ingen horisontal scroll på smale skjermer (375 og 390)', async ({ page }) => {
    const ready = await openStatistikkAsAdmin(page);
    if (!ready) return;

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-statistikk-mobile-375.png'),
      fullPage: true,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-statistikk-mobile-390.png'),
      fullPage: true,
    });
  });

  test('desktop skjermbilde uten horisontal scroll', async ({ page }) => {
    const ready = await openStatistikkAsAdmin(page);
    if (!ready) return;

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(500);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-statistikk-desktop-1280.png'),
      fullPage: true,
    });
  });

  test('trafikk-fane viser mobil-liste for lange stier', async ({ page }) => {
    const ready = await openStatistikkAsAdmin(page);
    if (!ready) return;

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Trafikk' }).click();
    await expect(page.getByText('Topp stier')).toBeVisible();
    const listItem = page.locator('li').filter({ hasText: '/dashboard/sak/very-long' }).first();
    await expect(listItem).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});