import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminCommandSearchE2eFixture } from '@/lib/admin/command-search/e2e-fixtures';
import { normalizeAdminCommandSearchQuery } from '@/lib/admin/command-search/normalize-query';
import { maskEmailForAdminSearch } from '@/lib/admin/command-search/mask-user';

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

console.log('lib/admin/command-search/command-search.test.ts ok');