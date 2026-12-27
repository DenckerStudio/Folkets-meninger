import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import { adminHubSections } from '../lib/admin/nav';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const ADMIN_OVERVIEW = '/dashboard/admin';

const EXPECTED_SECTIONS = adminHubSections.map((section) => section.label);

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
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    return false;
  }
  const session = data.session;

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

async function openAdminHub(page: Page): Promise<boolean> {
  const loggedIn = await tryAdminCookieLogin(page);
  if (!loggedIn) {
    test.skip(true, 'Mangler Supabase-pålogging (E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD).');
    return false;
  }

  const res = await page.goto(ADMIN_OVERVIEW, { waitUntil: 'domcontentloaded' });
  if (page.url().includes('/auth/login') || page.url().includes('/dashboard/saker')) {
    test.skip(true, 'Innlogget bruker har ikke admin-tilgang i dette miljøet.');
    return false;
  }
  expect(res?.status()).toBeLessThan(500);
  await expect(page.getByRole('button', { name: 'Admin' })).toBeVisible();
  return true;
}

test.describe('Admin navigasjon (etter rydding)', () => {
  test('sidemeny matcher hub-seksjoner på desktop', async ({ page }) => {
    const ready = await openAdminHub(page);
    if (!ready) return;

    await page.setViewportSize({ width: 1280, height: 900 });

    for (const label of EXPECTED_SECTIONS) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    await expect(page.getByRole('link', { name: 'Drift & verktøy' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Artikler og utkast' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ord vs. handling' })).toHaveCount(0);

    await expect(page.getByRole('link', { name: 'Publiseringsstudio' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Utkastkø' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Hva lurer folk på?' })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-nav-desktop-after.png'),
      fullPage: true,
    });
  });

  test('mobilmeny via sidebar-trigger', async ({ page }) => {
    const ready = await openAdminHub(page);
    if (!ready) return;

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();

    await expect(page.getByRole('link', { name: 'Research' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Drift & verktøy' })).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-nav-mobile-after.png'),
      fullPage: true,
    });
  });

  test('gamle /verktoy- og /hindsight-URLer videresender', async ({ page }) => {
    const ready = await openAdminHub(page);
    if (!ready) return;

    await page.goto('/dashboard/admin/verktoy?tab=undersokelser', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/dashboard\/admin\/innsikt\?/);
    await expect(page.getByRole('heading', { name: 'Hva lurer folk på?' })).toBeVisible();

    await page.goto('/dashboard/admin/hindsight', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/dashboard\/admin\/data\/research\?verktoy=ai-minne/);
  });
});