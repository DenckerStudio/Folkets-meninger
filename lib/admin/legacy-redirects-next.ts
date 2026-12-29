import { ADMIN_LEGACY_PATH_REDIRECTS } from '@/lib/admin/hub-routes';

/**
 * Kun for uautentiserte 308-prober (e2e/admin-modernization-4c) — unngår at server-wide
 * E2E-flagg gir 308 før innloggingsredirect i andre Playwright-spes.
 */
export const FM_ADMIN_LEGACY_PROBE_HEADER = 'x-fm-admin-legacy-probe';

/** Query- og path-avhengige videresendinger (middleware etter admin-gate). */
export function adminLegacyRedirectNeedsMiddleware(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const row = ADMIN_LEGACY_PATH_REDIRECTS.find((entry) => entry.sourcePath === normalized);
  if (row?.remapSearch) return true;

  const prefix = ADMIN_LEGACY_PATH_REDIRECTS.find(
    (entry) =>
      entry.sourcePath !== '/dashboard/admin' &&
      normalized.startsWith(`${entry.sourcePath}/`) &&
      entry.remapSearch,
  );
  if (prefix) return true;

  const oppfanget = ADMIN_LEGACY_PATH_REDIRECTS.find(
    (entry) => entry.sourcePath === '/dashboard/admin/oppfanget',
  );
  if (oppfanget?.preserveQuery && normalized === '/dashboard/admin/oppfanget') return true;

  const vekkerklokkePrefix = '/dashboard/admin/innhold/vekkerklokke-rapport/';
  if (normalized.startsWith(vekkerklokkePrefix)) {
    const id = normalized.slice(vekkerklokkePrefix.length).split('/')[0]?.trim();
    if (id) return true;
  }

  if (normalized === '/dashboard/admin/innhold/vekkerklokke-rapport') return true;

  return false;
}