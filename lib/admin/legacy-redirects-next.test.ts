import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminLegacyRedirectNeedsMiddleware } from '@/lib/admin/legacy-redirects-next';
import { ADMIN_LEGACY_PATH_REDIRECTS } from '@/lib/admin/hub-routes';
import { buildFmAdminLegacyNextRedirects } from '../../apps/admin/legacy-next-redirects';

const rules = buildFmAdminLegacyNextRedirects();
assert.ok(rules.length > 0);
assert.ok(rules.every((rule) => rule.permanent === true));

const repoRoot = join(import.meta.dirname, '../..');
const nextConfig = readFileSync(join(repoRoot, 'apps/admin/next.config.ts'), 'utf8');
assert.match(nextConfig, /buildFmAdminLegacyNextRedirects/);

for (const row of ADMIN_LEGACY_PATH_REDIRECTS) {
  if (row.remapSearch || row.preserveQuery) continue;
  const exact = rules.find((rule) => rule.source === row.sourcePath);
  assert.ok(exact, `next.config mangler ${row.sourcePath}`);
  assert.equal(exact.destination, row.destinationPath);
}

assert.equal(adminLegacyRedirectNeedsMiddleware('/dashboard/admin/vurder'), true);
assert.equal(adminLegacyRedirectNeedsMiddleware('/dashboard/admin/blogg'), false);

for (const row of ADMIN_LEGACY_PATH_REDIRECTS) {
  if (row.remapSearch) {
    assert.equal(adminLegacyRedirectNeedsMiddleware(row.sourcePath), true);
  }
}

assert.equal(
  adminLegacyRedirectNeedsMiddleware('/dashboard/admin/innhold/vekkerklokke-rapport/detalj-id'),
  false,
);

const middlewareSrc = readFileSync(join(repoRoot, 'apps/admin/middleware.ts'), 'utf8');
assert.match(middlewareSrc, /isAdminModernization4cE2eMode/);
assert.match(middlewareSrc, /FM_ADMIN_LEGACY_PROBE_HEADER/);

console.log('lib/admin/legacy-redirects-next.test.ts: ok');