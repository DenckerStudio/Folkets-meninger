import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const fmWebAdminDir = join(root, 'app/dashboard/admin');
const adminAppPagesDir = join(root, 'apps/admin/app/dashboard/admin');

assert.equal(
  existsSync(fmWebAdminDir),
  false,
  'fm-web skal ikke ha app/dashboard/admin etter admin-uttrekk',
);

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

const adminPages = listAdminPageFiles(adminAppPagesDir).sort();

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

const reelsPage = readFileSync(
  join(root, 'apps/admin/app/dashboard/admin/reels/page.tsx'),
  'utf8',
);
assert.match(reelsPage, /legacyAdminPageRedirect\('\/dashboard\/admin\/reels'/);

const statsPage = readFileSync(
  join(root, 'apps/admin/app/dashboard/admin/statistikk/page.tsx'),
  'utf8',
);
assert.match(statsPage, /legacyAdminPageRedirect\('\/dashboard\/admin\/statistikk'/);

const meRoute = readFileSync(join(root, 'apps/admin/app/api/admin/me/route.ts'), 'utf8');
assert.match(meRoute, /status:\s*401/);
assert.match(meRoute, /\{ admin \}/);

const gate = readFileSync(join(root, 'lib/admin/gate.ts'), 'utf8');
assert.match(gate, /redirect\(routes\.saker\)/);

console.log(
  `admin/dashboard-access.test.ts: ok (${adminPages.length} apps/admin pages, fm-web admin fjernet)`,
);