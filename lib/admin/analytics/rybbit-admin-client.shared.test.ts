import assert from 'node:assert/strict';
import {
  getMissingRybbitInsightEnvKeys,
  readRybbitAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';

const envBackup = { ...process.env };
try {
  delete process.env.RYBBIT_LAN_URL;
  delete process.env.RYBBIT_SITE_ID;
  delete process.env.RYBBIT_API_KEY;
  delete process.env.RYBBIT_PRIVATE_LINK_KEY;
  assert.ok(getMissingRybbitInsightEnvKeys().includes('RYBBIT_LAN_URL'));
  assert.equal(readRybbitAdminClientConfigFromEnv(), null);

  process.env.RYBBIT_LAN_URL = 'http://rybbit.lan:3085';
  process.env.RYBBIT_SITE_ID = 'abc';
  process.env.RYBBIT_API_KEY = 'secret';
  const config = readRybbitAdminClientConfigFromEnv();
  assert.ok(config);
  assert.equal(config?.baseUrl, 'http://rybbit.lan:3085');
  assert.equal(config?.siteId, 'abc');
  assert.deepEqual(getMissingRybbitInsightEnvKeys(), []);

  delete process.env.RYBBIT_SITE_ID;
  process.env.NEXT_PUBLIC_RYBBIT_SITE_ID = 'from-public';
  assert.deepEqual(getMissingRybbitInsightEnvKeys(), []);
  assert.equal(readRybbitAdminClientConfigFromEnv()?.siteId, 'from-public');
} finally {
  process.env = envBackup;
}

console.log('lib/admin/analytics/rybbit-admin-client.shared.test.ts: ok');