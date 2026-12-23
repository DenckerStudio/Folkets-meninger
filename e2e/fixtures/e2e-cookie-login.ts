import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

export async function tryE2eCookieLogin(page: Page): Promise<boolean> {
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