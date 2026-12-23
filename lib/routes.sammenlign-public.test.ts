import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isPublicDashboardSammenlignPath, routes } from '@/lib/routes';

assert.equal(isPublicDashboardSammenlignPath(routes.sammenlign), true);
assert.equal(isPublicDashboardSammenlignPath(routes.minSide), false);

const middleware = readFileSync(join(process.cwd(), 'middleware.ts'), 'utf8');
assert.match(middleware, /isPublicDashboardSammenlignPath/);

const nextConfig = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
assert.match(nextConfig, /\/sammenlign.*\/dashboard\/sammenlign/);

console.log('lib/routes.sammenlign-public.test.ts ok');