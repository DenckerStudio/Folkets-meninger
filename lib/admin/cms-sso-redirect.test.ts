import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCmsSsoRedirect } from './cms-sso-redirect';

const baseNow = Date.UTC(2026, 5, 1, 12, 0, 0);

const withSecret = buildCmsSsoRedirect({
  email: 'admin@example.com',
  secret: 'unit-test-secret',
  cmsUrl: 'https://cms.example.test',
  nowMs: baseNow,
});

assert.equal(withSecret.kind, 'sso');
assert.equal(withSecret.status, 307);
assert.match(withSecret.location, /^https:\/\/cms\.example\.test\/api\/sso\/exchange\?token=/);
assert.equal(withSecret.cacheControl, 'no-store');

const withoutSecret = buildCmsSsoRedirect({
  email: 'admin@example.com',
  secret: undefined,
  cmsUrl: 'https://cms.example.test',
});

assert.equal(withoutSecret.kind, 'fallback');
assert.equal(withoutSecret.location, 'https://cms.example.test/admin');
assert.equal(withoutSecret.status, 302);

const routeSource = readFileSync(
  join(import.meta.dirname, '../../apps/admin/app/api/admin/cms-sso/route.ts'),
  'utf8',
);
assert.match(routeSource, /requireAdmin\(\)/);
assert.match(routeSource, /buildCmsSsoRedirect/);
assert.match(routeSource, /Cache-Control/);

console.log('lib/admin/cms-sso-redirect.test.ts ok');