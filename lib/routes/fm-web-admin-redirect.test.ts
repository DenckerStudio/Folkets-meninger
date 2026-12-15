import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_URL, fmWebAdminExternalUrl } from '@/lib/routes';

const root = process.cwd();

assert.equal(
  fmWebAdminExternalUrl('/dashboard/admin', ''),
  `${ADMIN_URL}/dashboard/admin`,
);
assert.equal(
  fmWebAdminExternalUrl('/dashboard/admin/godkjenning', '?tab=blogg'),
  `${ADMIN_URL}/dashboard/admin/godkjenning?tab=blogg`,
);

const middleware = readFileSync(join(root, 'middleware.ts'), 'utf8');
assert.match(middleware, /isAdminPath\(pathname\)/);
assert.match(middleware, /fmWebAdminExternalUrl\(pathname, request\.nextUrl\.search\)/);
assert.match(middleware, /308/);
assert.doesNotMatch(middleware, /isMiddlewareUserAdmin/);

const nextConfig = readFileSync(join(root, 'next.config.ts'), 'utf8');
assert.match(nextConfig, /ADMIN_URL/);
assert.match(nextConfig, /source:\s*['"]\/dashboard\/admin\/?['"]/);
assert.match(nextConfig, /source:\s*['"]\/dashboard\/admin\/:path\*['"]/);
assert.match(nextConfig, /permanent:\s*true/);

const opsRoute = join(root, 'app/api/ops/n8n-notify/route.ts');
assert.ok(existsSync(opsRoute), '/api/ops skal fortsatt finnes på fm-web');

console.log('lib/routes/fm-web-admin-redirect.test.ts: ok');