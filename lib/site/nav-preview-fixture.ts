import type { User } from '@supabase/supabase-js';

export type NavPreviewMode = 'guest' | 'logged-in' | 'profile-open';

export const NAV_PREVIEW_FIXTURE_USER = {
  id: '00000000-0000-4000-8000-000000000099',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'mobil@example.com',
  email_confirmed_at: '2026-01-01T00:00:00.000Z',
  phone: '',
  confirmed_at: '2026-01-01T00:00:00.000Z',
  last_sign_in_at: '2026-01-01T00:00:00.000Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { full_name: 'Mobil Bruker' },
  identities: [],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  is_anonymous: false,
} satisfies User;

export function readNavPreviewMode(
  raw: string | null | undefined,
): NavPreviewMode | null {
  if (process.env.NODE_ENV !== 'development') return null;
  if (raw === 'guest' || raw === 'logged-in' || raw === 'profile-open') return raw;
  return null;
}