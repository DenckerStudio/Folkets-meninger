import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isPublicDashboardPartikartetPath, routes } from '@/lib/routes';

assert.equal(isPublicDashboardPartikartetPath(routes.partikartet), true);
assert.equal(isPublicDashboardPartikartetPath(routes.minSide), false);

const middleware = readFileSync(join(process.cwd(), 'middleware.ts'), 'utf8');
assert.match(middleware, /isPublicDashboardPartikartetPath/);
assert.match(middleware, /\/api\/dashboard\/partikartet/);

console.log('lib/routes.partikartet-public.test.ts ok');