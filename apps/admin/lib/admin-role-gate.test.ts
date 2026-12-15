import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveAdminApiAuth } from '@/lib/admin/auth-result';

const root = join(__dirname, '..');

assert.deepEqual(resolveAdminApiAuth(null, false), {
  ok: false,
  status: 401,
  error: 'Du må være logget inn',
});

assert.deepEqual(resolveAdminApiAuth({ id: 'u1' }, false), {
  ok: false,
  status: 403,
  error: 'Ingen tilgang',
});

assert.deepEqual(resolveAdminApiAuth({ id: 'a1' }, true), {
  ok: true,
  userId: 'a1',
});

const gateSrc = readFileSync(join(root, 'lib/gate.ts'), 'utf8');
assert.match(gateSrc, /redirect\('\/ingen-tilgang'\)/);
assert.doesNotMatch(gateSrc, /routes\.saker/);

console.log('apps/admin/lib/admin-role-gate.test.ts: ok (401 / 403 / admin + ingen-tilgang)');