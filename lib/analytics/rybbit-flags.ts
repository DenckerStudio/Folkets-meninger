import { getRybbitLanBaseUrl } from '@/lib/analytics/rybbit-proxy';

export function isRybbitSiteIdConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_RYBBIT_SITE_ID?.trim());
}

/** True when the first-party proxy can reach Rybbit on the LAN. */
export function isRybbitProxyConfigured(): boolean {
  return Boolean(isRybbitSiteIdConfigured() && getRybbitLanBaseUrl());
}