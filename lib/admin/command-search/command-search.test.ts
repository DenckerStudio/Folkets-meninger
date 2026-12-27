import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  adminCommandSearchE2eCanonicalHrefs,
  adminCommandSearchE2eFixture,
} from '@/lib/admin/command-search/e2e-fixtures';
import { adminCommandHindsightMemoryHref } from '@/lib/admin/command-search/hindsight-href';
import { normalizeAdminCommandSearchQuery } from '@/lib/admin/command-search/normalize-query';
import { maskEmailForAdminSearch } from '@/lib/admin/command-search/mask-user';
import { adminQuickActionHref } from '@/lib/admin/command-search/quick-actions';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

assert.equal(normalizeAdminCommandSearchQuery('  ab  ').shouldSearch, true);
assert.equal(normalizeAdminCommandSearchQuery('a').shouldSearch, false);

assert.equal(maskEmailForAdminSearch('ola@example.com'), 'o…@example.com');

const fixture = adminCommandSearchE2eFixture('e2e');
assert.ok(fixture.hits.some((row) => row.group === 'sak'));
assert.ok(fixture.hits.some((row) => row.group === 'utkast'));
assert.ok(fixture.hits.some((row) => row.group === 'minne'));

const repoRoot = join(import.meta.dirname, '../../..');
const searchRoute = readFileSync(
  join(repoRoot, 'apps/admin/app/api/admin/command-search/route.ts'),
  'utf8',
);
assert.match(searchRoute, /requireAdmin\(\)/);

const actionsRoute = readFileSync(
  join(repoRoot, 'apps/admin/app/api/admin/command-search/actions/route.ts'),
  'utf8',
);
assert.match(actionsRoute, /requireAdmin\(\)/);

const shlinkHref = adminQuickActionHref('shlink-open');
assert.equal(shlinkHref, `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`);

const hindsightHref = adminCommandHindsightMemoryHref('mem-1');
assert.ok(hindsightHref.startsWith(`${adminHubRoutes.data.research}?`));
assert.match(hindsightHref, /verktoy=ai-minne/);
assert.match(hindsightHref, /minne=mem-1/);
assert.doesNotMatch(hindsightHref, /minneUtdrag=/);

const canonical = adminCommandSearchE2eCanonicalHrefs();
assert.match(canonical.minne, /minne=/);
assert.match(canonical.bruker, new RegExp(`^${routes.adminBrukere}\\?q=`));

const minneHit = adminCommandSearchE2eFixture('e2e minne').hits.find((row) => row.group === 'minne');
assert.ok(minneHit);
assert.equal(minneHit.href, canonical.minne);

const revalidateHome = readFileSync(
  join(repoRoot, 'lib/admin/command-search/revalidate-home.ts'),
  'utf8',
);
assert.match(revalidateHome, /\/api\/revalidate\/blog/);
assert.match(revalidateHome, /REVALIDATE_SECRET/);

const memoryRoute = readFileSync(
  join(repoRoot, 'apps/admin/app/api/admin/hindsight/memories/[id]/route.ts'),
  'utf8',
);
assert.match(memoryRoute, /requireAdmin\(\)/);

console.log('lib/admin/command-search/command-search.test.ts ok');