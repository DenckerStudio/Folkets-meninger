import assert from 'node:assert/strict';
import {
  ADMIN_ANALYTICS_EMBED_DEFINITIONS,
  loadAdminAnalyticsEmbedTools,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';

const envVars = ADMIN_ANALYTICS_EMBED_DEFINITIONS.map((row) => row.envVar);
const saved: Record<string, string | undefined> = {};
for (const key of envVars) saved[key] = process.env[key];

try {
  process.env.RYBBIT_ADMIN_URL = 'https://rybbit.example.test';
  process.env.GLITCHTIP_ADMIN_URL = 'https://glitch.example.test';
  delete process.env.UNLIGHTHOUSE_ADMIN_URL;

  const tools = loadAdminAnalyticsEmbedTools();
  assert.equal(tools.length, 3);
  assert.equal(tools.find((t) => t.id === 'rybbit')?.url?.startsWith('https://'), true);
  assert.equal(tools.find((t) => t.id === 'seo-ytelse')?.url, null);
} finally {
  for (const key of envVars) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

console.log('lib/admin/analytics/admin-analytics-embed-tools.test.ts: ok');