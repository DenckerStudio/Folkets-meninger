import assert from 'node:assert/strict';
import {
  ALLOWED_PUBLIC_REVALIDATE_PATHS,
  filterAllowedRevalidatePaths,
} from '@/lib/admin/revalidate/allowed-paths';
import { routes } from '@/lib/routes';

assert.ok(ALLOWED_PUBLIC_REVALIDATE_PATHS.has(routes.home));
assert.deepEqual(filterAllowedRevalidatePaths(['/', routes.blogg, '/api/secret']), [
  '/',
  routes.blogg,
]);

console.log('lib/admin/revalidate/allowed-paths.test.ts ok');