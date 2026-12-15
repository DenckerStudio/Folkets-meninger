import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { routes } from '@/lib/routes';

const root = process.cwd();
const adminPagesDir = join(root, 'apps/admin/app/dashboard/admin');

function listAdminPageFiles(dir: string, acc: string[] = []): string[] {
  for (const ent of readdirSync(dir)) {
    const full = join(dir, ent);
    if (statSync(full).isDirectory()) {
      listAdminPageFiles(full, acc);
    } else if (ent === 'page.tsx') {
      acc.push(full);
    }
  }
  return acc;
}

const adminPages = listAdminPageFiles(adminPagesDir).sort();

for (const absPath of adminPages) {
  const rel = absPath.slice(root.length + 1);
  const source = readFileSync(absPath, 'utf8');
  const hasGate =
    /\bawait requireAdminPage\(/.test(source) || /\blegacyAdminPageRedirect\(/.test(source);
  assert.ok(
    hasGate,
    `${rel} must call await requireAdminPage() or legacyAdminPageRedirect() before other server work`,
  );
}

const reelsPage = readFileSync(join(root, 'apps/admin/app/dashboard/admin/reels/page.tsx'), 'utf8');
assert.match(reelsPage, /legacyAdminPageRedirect\('\/dashboard\/admin\/reels'/);

const statsPage = readFileSync(join(root, 'apps/admin/app/dashboard/admin/statistikk/page.tsx'), 'utf8');
assert.match(statsPage, /legacyAdminPageRedirect\('\/dashboard\/admin\/statistikk'/);

const middleware = readFileSync(join(root, 'middleware.ts'), 'utf8');
assert.match(middleware, /isAdminPath\(pathname\)/);
assert.match(middleware, /isMiddlewareUserAdmin\(supabase, user\.id\)/);
assert.match(middleware, /url\.pathname = routes\.saker/);

const meRoute = readFileSync(join(root, 'apps/admin/app/api/admin/me/route.ts'), 'utf8');
assert.match(meRoute, /status:\s*401/);
assert.match(meRoute, /\{ admin \}/);

const gate = readFileSync(join(root, 'lib/admin/gate.ts'), 'utf8');
assert.match(gate, /redirect\(routes\.saker\)/);

assert.equal(routes.saker, '/dashboard/saker');

console.log(
  `admin/dashboard-access.test.ts: ok (${adminPages.length} admin pages, middleware + /api/admin/me)`,
);