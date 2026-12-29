import assert from 'node:assert/strict';
import { join } from 'node:path';
import {
  adminDashboardPageFileToSampleUrl,
  listAdminDashboardPageFiles,
} from '@/lib/admin/admin-app-route-pages';
import { adminLegacyRedirectNeedsMiddleware } from '@/lib/admin/legacy-redirects-next';
import { resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';
import { buildFmAdminLegacyNextRedirects } from '../../apps/admin/legacy-next-redirects';

const repoRoot = join(import.meta.dirname, '../..');

function legacyRedirectAppliesToPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (adminLegacyRedirectNeedsMiddleware(normalized)) return true;
  if (resolveAdminLegacyRedirect(normalized, '') !== null) return true;
  return buildFmAdminLegacyNextRedirects().some((rule) => rule.source === normalized);
}

for (const pageFile of listAdminDashboardPageFiles(repoRoot)) {
  const sampleUrl = adminDashboardPageFileToSampleUrl(pageFile);
  assert.equal(
    legacyRedirectAppliesToPath(sampleUrl),
    false,
    `gjenværende side skal ikke videresendes: ${sampleUrl} (${pageFile})`,
  );
}

assert.equal(
  adminLegacyRedirectNeedsMiddleware('/dashboard/admin/innhold/vekkerklokke-rapport/e2e-id'),
  false,
);
assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/innhold/vekkerklokke-rapport/e2e-id', ''),
  null,
);

console.log('lib/admin/legacy-redirect-page-guard.test.ts: ok');