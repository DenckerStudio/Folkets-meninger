import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(
  join(process.cwd(), 'lib/admin/analytics/unlighthouse-summary.ts'),
  'utf8',
);

assert.match(src, /UNLIGHTHOUSE_ADMIN_URL/);
assert.match(src, /ci-result\.json/);
assert.match(src, /Array\.isArray/);
assert.doesNotMatch(src, /never invent/i);

const envExample = readFileSync(join(process.cwd(), 'apps/admin/.env.example'), 'utf8');
assert.match(envExample, /UNLIGHTHOUSE_ADMIN_URL/);

console.log('lib/admin/analytics/unlighthouse-summary.test.ts: ok');