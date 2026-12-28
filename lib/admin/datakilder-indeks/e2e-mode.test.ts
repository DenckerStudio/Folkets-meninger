import assert from 'node:assert/strict';
import { isAdminDatakilderIndeksE2eMode } from '@/lib/admin/datakilder-indeks/e2e-mode';

const keys = [
  'FM_ADMIN_DATAKILDER_INDEKS_E2E',
  'NODE_ENV',
  'CI',
  'GITHUB_ACTIONS',
] as const;
const saved: Record<string, string | undefined> = {};
for (const key of keys) saved[key] = process.env[key];

function restore() {
  const mutable = process.env as Record<string, string | undefined>;
  for (const key of keys) {
    if (saved[key] === undefined) delete mutable[key];
    else mutable[key] = saved[key];
  }
}

delete process.env.FM_ADMIN_DATAKILDER_INDEKS_E2E;
assert.equal(isAdminDatakilderIndeksE2eMode(), false);

const env = process.env as Record<string, string | undefined>;

env.FM_ADMIN_DATAKILDER_INDEKS_E2E = '1';
env.NODE_ENV = 'development';
delete env.CI;
delete env.GITHUB_ACTIONS;
assert.equal(isAdminDatakilderIndeksE2eMode(), true);

env.NODE_ENV = 'production';
delete env.CI;
delete env.GITHUB_ACTIONS;
assert.equal(isAdminDatakilderIndeksE2eMode(), false);

env.CI = 'true';
assert.equal(isAdminDatakilderIndeksE2eMode(), true);

restore();

console.log('lib/admin/datakilder-indeks/e2e-mode.test.ts: ok');