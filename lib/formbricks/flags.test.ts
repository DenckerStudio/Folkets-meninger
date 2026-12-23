import assert from 'node:assert/strict';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

const envKey = 'NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID';
const workspaceKey = 'NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID';
const prevEnv = process.env[envKey];
const prevWorkspace = process.env[workspaceKey];

try {
  delete process.env[envKey];
  delete process.env[workspaceKey];
  assert.equal(isFormbricksEnabled(), false);

  process.env[envKey] = '   ';
  assert.equal(isFormbricksEnabled(), false);

  process.env[envKey] = 'env_test_123';
  assert.equal(isFormbricksEnabled(), true);

  delete process.env[envKey];
  process.env[workspaceKey] = 'ws_test_123';
  assert.equal(isFormbricksEnabled(), true);
} finally {
  if (prevEnv === undefined) delete process.env[envKey];
  else process.env[envKey] = prevEnv;
  if (prevWorkspace === undefined) delete process.env[workspaceKey];
  else process.env[workspaceKey] = prevWorkspace;
}

console.log('lib/formbricks/flags.test.ts: ok');