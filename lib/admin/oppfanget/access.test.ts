import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildOppfangetAdminPath } from '@/lib/admin/oppfanget/query';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';

const apiRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/oppfanget/route.ts'),
  'utf-8',
);
const researchPage = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/data/research/page.tsx'),
  'utf-8',
);
const legacyResearchRedirect = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/research/page.tsx'),
  'utf-8',
);
const legacyOppfangetRedirect = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/oppfanget/page.tsx'),
  'utf-8',
);
const nextConfig = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf-8');
const adminLayout = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/layout.tsx'),
  'utf-8',
);

assert.match(researchPage, /await requireAdminPage\(routes\.adminResearch\)/);
assert.match(legacyResearchRedirect, /legacyAdminPageRedirect\('\/dashboard\/admin\/research'/);
assert.match(legacyOppfangetRedirect, /await requireAdminPage\(routes\.adminResearch\)/);
assert.match(legacyOppfangetRedirect, /permanentRedirect\(/);
assert.match(legacyOppfangetRedirect, /routes\.adminResearch/);
assert.match(nextConfig, /\/dashboard\/admin\/oppfanget/);
assert.match(nextConfig, /\/dashboard\/admin\/data\/research/);
assert.match(nextConfig, /permanent:\s*true/);

const legacyPath = buildOppfangetAdminPath({ q: 'test', status: 'oppfanget' }, 'mock');
assert.equal(legacyPath.startsWith(`${adminHubRoutes.data.research}?`), true);
const legacyQs = new URLSearchParams(legacyPath.split('?')[1] ?? '');
assert.equal(legacyQs.get('q'), 'test');
assert.equal(legacyQs.get('status'), 'oppfanget');
assert.equal(legacyQs.get('preview'), 'mock');
assert.match(apiRoute, /requireAdmin\(\)/);
assert.match(apiRoute, /status: auth\.status/);
assert.match(adminLayout, /requireAdminPage/);
assert.equal(routes.adminResearch, adminHubRoutes.data.research);
assert.equal(routes.saker, '/dashboard/saker');

console.log('admin/oppfanget/access.test.ts: ok');