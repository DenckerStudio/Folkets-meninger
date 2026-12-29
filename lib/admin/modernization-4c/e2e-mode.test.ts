import assert from 'node:assert/strict';
import { isAdminModernization4cE2eMode } from '@/lib/admin/modernization-4c/e2e-mode';

const prev = { ...process.env };

try {
  process.env.FM_ADMIN_MODERNIZATION_4C_E2E = '1';
  process.env.CI = 'true';
  assert.equal(isAdminModernization4cE2eMode(), true);

  delete process.env.CI;
  delete process.env.GITHUB_ACTIONS;
  if (process.env.NODE_ENV === 'production') {
    assert.equal(isAdminModernization4cE2eMode(), false);
  } else {
    assert.equal(isAdminModernization4cE2eMode(), true);
  }
} finally {
  process.env = prev;
}

console.log('lib/admin/modernization-4c/e2e-mode.test.ts: ok');