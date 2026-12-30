#!/usr/bin/env node
/**
 * Krever innlogget E2E-bruker (.env.test) og kjørende app på PLAYWRIGHT_BASE_URL.
 * Lagrer skjermbilder til /opt/cursor/artifacts/onboarding-screenshots/
 */
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const outDir = '/opt/cursor/artifacts/onboarding-screenshots';
fs.mkdirSync(outDir, { recursive: true });

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000';
const email = process.env.E2E_MIN_SIDE_EMAIL?.trim() ?? process.env.E2E_ADMIN_EMAIL?.trim();
const password = process.env.E2E_MIN_SIDE_PASSWORD?.trim() ?? process.env.E2E_ADMIN_PASSWORD?.trim();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!email || !password || !url || !anonKey) {
  console.error('Mangler E2E/Supabase env for skjermbilder');
  process.exit(1);
}

const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { data, error } = await anon.auth.signInWithPassword({ email, password });
if (error || !data.session) {
  console.error('Innlogging feilet', error?.message);
  process.exit(1);
}

const projectRef = new URL(url).hostname.split('.')[0];
const cookieDomain = new URL(baseURL).hostname;

async function addAuthCookies(context) {
  await context.addCookies([
    {
      name: `sb-${projectRef}-auth-token`,
      value: JSON.stringify({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        token_type: 'bearer',
        user: data.session.user,
      }),
      domain: cookieDomain,
      path: '/',
      httpOnly: true,
      secure: baseURL.startsWith('https'),
      sameSite: 'Lax',
    },
  ]);
}

const viewports = [
  { name: 'desktop', size: { width: 1280, height: 800 } },
  { name: 'mobile-390', ...devices['iPhone 12'] },
];

const browser = await chromium.launch();

for (const vp of viewports) {
  const context = await browser.newContext(vp.size ? { viewport: vp.size } : vp);
  await addAuthCookies(context);
  const page = await context.newPage();
  await page.goto(`${baseURL}/auth/onboarding`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(outDir, `${vp.name}-welcome.png`), fullPage: true });
  await page.getByRole('button', { name: 'Fortsett' }).click();
  await page.screenshot({ path: path.join(outDir, `${vp.name}-profile-q1.png`), fullPage: true });
  await context.close();
}

await browser.close();
console.log('Lagret skjermbilder i', outDir);