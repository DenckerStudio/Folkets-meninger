/**
 * Google OAuth button visibility.
 * Set `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=true` in Coolify when Google provider is configured in Supabase.
 * Callback URL: `https://www.folkets-meninger.no/api/auth/callback` (and local dev origin in Supabase redirect allowlist).
 */
export function isGoogleOAuthEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'true';
}