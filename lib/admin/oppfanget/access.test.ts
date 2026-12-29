import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildOppfangetAdminPath } from '@/lib/admin/oppfanget/query';
import { adminHubRoutes, resolveAdminLegacyRedirect } from '@/lib/admin/hub-routes';

const root = process.cwd();

const routeSrc = readFileSync(
  join(root, 'apps/admin/app/api/admin/oppfanget/route.ts'),
  'utf8',
);
assert.match(routeSrc, /requireAdmin\(\)/);

const middleware = readFileSync(join(root, 'apps/admin/middleware.ts'), 'utf8');
assert.match(middleware, /resolveAdminLegacyRedirect/);

assert.equal(
  resolveAdminLegacyRedirect('/dashboard/admin/research', ''),
  adminHubRoutes.data.research,
);

const legacyPath = buildOppfangetAdminPath({ q: 'test', status: 'oppfanget' }, 'mock');
assert.equal(legacyPath.startsWith(`${adminHubRoutes.data.research}?`), true);
const legacyQs = new URLSearchParams(legacyPath.split('?')[1] ?? '');
assert.equal(legacyQs.get('q'), 'test');
assert.equal(legacyQs.get('status'), 'oppfanget');
assert.equal(legacyQs.get('preview'), 'mock');

const oppfangetRedirect = resolveAdminLegacyRedirect(
  '/dashboard/admin/oppfanget',
  '?q=test&status=oppfanget',
);
assert.equal(oppfangetRedirect, `${adminHubRoutes.data.research}?q=test&status=oppfanget`);

console.log('admin/oppfanget/access.test.ts: ok');