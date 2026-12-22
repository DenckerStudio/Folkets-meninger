import assert from 'node:assert/strict';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

const key = 'NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID';
const previous = process.env[key];

try {
  delete process.env[key];
  assert.equal(isFormbricksEnabled(), false);

  process.env[key] = '   ';
  assert.equal(isFormbricksEnabled(), false);

  process.env[key] = 'env_test_123';
  assert.equal(isFormbricksEnabled(), true);
} finally {
  if (previous === undefined) delete process.env[key];
  else process.env[key] = previous;
}

console.log('lib/formbricks/flags.test.ts: ok');