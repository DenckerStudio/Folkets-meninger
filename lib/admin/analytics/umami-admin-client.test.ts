import assert from 'node:assert/strict';
import {
  fetchUmamiAdminDashboard,
  getUmamiAuthToken,
  loginUmami,
  resetUmamiAdminClientForTests,
  UMAMI_ADMIN_FETCH_TIMEOUT_MS,
  type UmamiAdminClientConfig,
  type UmamiFetchFn,
} from '@/lib/admin/analytics/umami-admin-client.shared';

const config: UmamiAdminClientConfig = {
  baseUrl: 'http://umami.internal:3000',
  username: 'reader',
  password: 'secret',
  websiteId: '11111111-1111-4111-8111-111111111111',
};

function fakeJwt(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds })).toString('base64url');
  return `${header}.${payload}.sig`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function main(): Promise<void> {
resetUmamiAdminClientForTests();

// Login
let loginCalls = 0;
const loginFetch: UmamiFetchFn = async (input, init) => {
  const url = String(input);
  if (url.endsWith('/api/auth/login') && init?.method === 'POST') {
    loginCalls += 1;
    return jsonResponse({ token: fakeJwt(Math.floor(Date.now() / 1000) + 7200) });
  }
  throw new Error(`unexpected ${url}`);
};

await loginUmami(config, loginFetch);
assert.equal(loginCalls, 1);

// Token cache
loginCalls = 0;
resetUmamiAdminClientForTests();
const tokenA = await getUmamiAuthToken(config, loginFetch, { now: 1_700_000_000_000 });
const tokenB = await getUmamiAuthToken(config, loginFetch, { now: 1_700_000_100_000 });
assert.equal(tokenA, tokenB);
assert.equal(loginCalls, 1);

// 401 refresh
resetUmamiAdminClientForTests();
let statsHits = 0;
const dashboardFetch: UmamiFetchFn = async (input, init) => {
  const url = String(input);
  if (url.endsWith('/api/auth/login')) {
    loginCalls += 1;
    return jsonResponse({ token: fakeJwt(Math.floor(Date.now() / 1000) + 7200) });
  }
  if (url.includes('/stats?')) {
    statsHits += 1;
    if (statsHits === 1) {
      return new Response(null, { status: 401 });
    }
    return jsonResponse({ pageviews: 40, visitors: 12, visits: 15 });
  }
  if (url.includes('/metrics?') && url.includes('type=path')) {
    return jsonResponse([{ x: '/blogg', y: 9 }]);
  }
  if (url.includes('/metrics?') && url.includes('type=referrer')) {
    return jsonResponse([{ x: 'google.com', y: 4 }]);
  }
  if (url.includes('/pageviews?')) {
    return jsonResponse({ pageviews: [{ x: '2026-01-01', y: 2 }] });
  }
  throw new Error(`unexpected ${url} ${init?.method ?? 'GET'}`);
};

loginCalls = 0;
const data = await fetchUmamiAdminDashboard(config, 7, dashboardFetch);
assert.equal(data.pageViews, 40);
assert.equal(data.uniqueVisitors, 12);
assert.equal(data.visits, 15);
assert.equal(data.topPages[0]?.path, '/blogg');
assert.equal(data.topSources[0]?.source, 'google.com');
assert.equal(loginCalls, 2);
assert.equal(statsHits, 2);

// Timeout via AbortSignal
resetUmamiAdminClientForTests();
const hangingFetch: UmamiFetchFn = async (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });

await assert.rejects(
  () => getUmamiAuthToken(config, hangingFetch, { forceRefresh: true }),
  (err: unknown) => err instanceof Error,
);
assert.ok(UMAMI_ADMIN_FETCH_TIMEOUT_MS > 0);

}

main()
  .then(() => console.log('lib/admin/analytics/umami-admin-client.test.ts: ok'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });