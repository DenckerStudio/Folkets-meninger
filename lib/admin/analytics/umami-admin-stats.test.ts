import assert from 'node:assert/strict';
import { resetUmamiAdminClientForTests } from '@/lib/admin/analytics/umami-admin-client.shared';
import {
  getMissingUmamiStatsEnvKeys,
  isUmamiStatsEnvConfigured,
  loadUmamiAdminStatsDirect,
  UMAMI_STATS_ENV_KEYS,
} from '@/lib/admin/analytics/umami-admin-stats.shared';

async function main(): Promise<void> {
const saved: Record<string, string | undefined> = {};
for (const key of UMAMI_STATS_ENV_KEYS) {
  saved[key] = process.env[key];
  delete process.env[key];
}

resetUmamiAdminClientForTests();

assert.deepEqual(getMissingUmamiStatsEnvKeys(), [...UMAMI_STATS_ENV_KEYS]);
assert.equal(isUmamiStatsEnvConfigured(), false);

const missingEnv = await loadUmamiAdminStatsDirect(30, fetch);
assert.equal(missingEnv.status, 'not_configured');
if (missingEnv.status === 'not_configured') {
  assert.ok(missingEnv.missingEnvKeys.length > 0);
}

process.env.UMAMI_INTERNAL_URL = 'http://umami.internal:3000';
process.env.UMAMI_READONLY_USERNAME = 'reader';
process.env.UMAMI_READONLY_PASSWORD = 'pw';
process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'site-id';

assert.deepEqual(getMissingUmamiStatsEnvKeys(), []);
assert.equal(isUmamiStatsEnvConfigured(), true);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const okFetch: typeof fetch = async (input) => {
  const url = String(input);
  if (url.endsWith('/api/auth/login')) {
    const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString(
      'base64url',
    );
    return jsonResponse({ token: `h.${payload}.s` });
  }
  if (url.includes('/stats?')) {
    return jsonResponse({
      pageviews: 1,
      visitors: 1,
      visits: 1,
      bounces: 0,
      totaltime: 0,
      comparison: { pageviews: 0, visitors: 0, visits: 0, bounces: 0, totaltime: 0 },
    });
  }
  if (url.includes('/active')) {
    return jsonResponse({ visitors: 0 });
  }
  if (url.includes('type=path')) {
    return jsonResponse([]);
  }
  if (url.includes('type=referrer')) {
    return jsonResponse([]);
  }
  if (url.includes('type=entry') || url.includes('type=exit')) {
    return jsonResponse([]);
  }
  if (url.includes('type=device') || url.includes('type=browser') || url.includes('type=country')) {
    return jsonResponse([]);
  }
  if (url.includes('/pageviews?')) {
    return jsonResponse({ pageviews: [], sessions: [] });
  }
  return new Response(null, { status: 404 });
};

resetUmamiAdminClientForTests();
const ready = await loadUmamiAdminStatsDirect(30, okFetch);
assert.equal(ready.status, 'ready');
if (ready.status === 'ready') {
  assert.equal(ready.data.pageViews, 1);
  assert.equal(ready.periodDays, 30);
}

const failFetch: typeof fetch = async (input) => {
  if (String(input).endsWith('/api/auth/login')) {
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 500 });
};

resetUmamiAdminClientForTests();
const failed = await loadUmamiAdminStatsDirect(7, failFetch);
assert.equal(failed.status, 'error');

for (const key of UMAMI_STATS_ENV_KEYS) {
  if (saved[key] === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = saved[key];
  }
}

resetUmamiAdminClientForTests();

}

main()
  .then(() => console.log('lib/admin/analytics/umami-admin-stats.test.ts: ok'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });